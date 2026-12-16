import ExcelJS from 'exceljs';
import type { WorkEntry } from '../types';
import {
  buildMonthGrid,
  calculateHours,
  formatDisplayDate,
  formatTime12h,
  MONTH_NAMES_TITLE,
  WEEKDAY_NAMES_FULL,
} from './dateTime';
import { saveAndShareBinaryFile } from './fileShare';

export interface ExportExcelOptions {
  /** Lista de apartamentos a incluir; si se omite o está vacía, incluye todos */
  apartments?: string[];
  /** Nombre opcional del cliente/contratista para el título y nombre de archivo */
  clientName?: string;
}

function sanitizeFilePart(text: string): string {
  return text
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export async function exportMonthToExcel(
  year: number,
  monthIndex: number,
  allEntries: WorkEntry[],
  options?: ExportExcelOptions
): Promise<string> {
  const monthStr = String(monthIndex + 1).padStart(2, '0');
  const prefix = `${year}-${monthStr}-`;
  const filterSet =
    options?.apartments && options.apartments.length > 0
      ? new Set(options.apartments)
      : null;

  const monthEntries = allEntries
    .filter((e) => {
      if (!e.date.startsWith(prefix)) return false;
      if (filterSet && !filterSet.has(e.apartment)) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.startTime.localeCompare(b.startTime);
    });

  const monthTitle = MONTH_NAMES_TITLE[monthIndex];
  const cleanClient = options?.clientName ? sanitizeFilePart(options.clientName) : '';
  const fileName = cleanClient
    ? `Trabajo_${cleanClient}_${monthTitle}_${year}.xlsx`
    : filterSet
    ? `Trabajo_Filtrado_${monthTitle}_${year}.xlsx`
    : `Trabajo_${monthTitle}_${year}.xlsx`;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Calenriq';
  workbook.created = new Date();

  // ==========================================
  // HOJA 1: Detalle
  // ==========================================
  const detailSheet = workbook.addWorksheet('Detalle');

  detailSheet.columns = [
    { header: 'Fecha', key: 'fecha', width: 14 },
    { header: 'Apartamento', key: 'apartamento', width: 16 },
    { header: 'Hora inicio', key: 'inicio', width: 14 },
    { header: 'Hora fin', key: 'fin', width: 14 },
    { header: 'Horas', key: 'horas', width: 10 },
    { header: 'Descripción', key: 'descripcion', width: 28 },
    { header: 'Monto', key: 'monto', width: 14 },
  ];

  // Estilo de encabezado
  const headerRow = detailSheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1F2937' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 26;

  // Filas de registros
  for (const entry of monthEntries) {
    const hours = calculateHours(entry.startTime, entry.endTime);
    const row = detailSheet.addRow({
      fecha: formatDisplayDate(entry.date),
      apartamento: entry.apartment,
      inicio: formatTime12h(entry.startTime),
      fin: formatTime12h(entry.endTime),
      horas: hours,
      descripcion: entry.description || '',
      monto: entry.amount,
    });
    row.font = { size: 11 };
    row.alignment = { vertical: 'middle' };
    row.getCell('fecha').alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell('inicio').alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell('fin').alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell('horas').alignment = { horizontal: 'right', vertical: 'middle' };
    row.getCell('horas').numFmt = '0.##';
    row.getCell('monto').alignment = { horizontal: 'right', vertical: 'middle' };
    row.getCell('monto').numFmt = '"$"#,##0.00';
  }

  // Fila TOTAL con fórmula
  const firstDataRow = 2;
  const lastDataRow = monthEntries.length + 1;
  const totalRowIndex = lastDataRow + 1;

  const totalRow = detailSheet.getRow(totalRowIndex);
  totalRow.getCell(2).value = 'TOTAL';
  if (monthEntries.length > 0) {
    totalRow.getCell(5).value = {
      formula: `SUM(E${firstDataRow}:E${lastDataRow})`,
    };
    totalRow.getCell(7).value = {
      formula: `SUM(G${firstDataRow}:G${lastDataRow})`,
    };
  } else {
    totalRow.getCell(5).value = 0;
    totalRow.getCell(7).value = 0;
  }

  totalRow.font = { bold: true, size: 12 };
  totalRow.height = 24;
  totalRow.getCell(5).numFmt = '0.##';
  totalRow.getCell(5).alignment = { horizontal: 'right', vertical: 'middle' };
  totalRow.getCell(7).numFmt = '"$"#,##0.00';
  totalRow.getCell(7).alignment = { horizontal: 'right', vertical: 'middle' };

  // Bordes en toda la tabla
  for (let r = 1; r <= totalRowIndex; r++) {
    const row = detailSheet.getRow(r);
    for (let c = 1; c <= 7; c++) {
      row.getCell(c).border = {
        top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      };
    }
  }

  // ==========================================
  // HOJA 2: Calendario
  // ==========================================
  const calSheet = workbook.addWorksheet('Calendario');
  calSheet.mergeCells('A1:G1');
  const titleCell = calSheet.getCell('A1');
  titleCell.value = options?.clientName
    ? `${monthTitle} ${year} — ${options.clientName}`
    : `${monthTitle} ${year}`;
  titleCell.font = { bold: true, size: 15, color: { argb: 'FF111827' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  calSheet.getRow(1).height = 30;

  // Encabezados de días de la semana
  const calHeaderRow = calSheet.getRow(2);
  WEEKDAY_NAMES_FULL.forEach((dayName, idx) => {
    const cell = calHeaderRow.getCell(idx + 1);
    cell.value = dayName;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1F2937' },
    };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });
  calHeaderRow.height = 24;

  for (let col = 1; col <= 7; col++) {
    calSheet.getColumn(col).width = 18;
  }

  // Mapa de día -> lista de apartamentos
  const aptsByDate = new Map<string, string[]>();
  for (const entry of monthEntries) {
    const list = aptsByDate.get(entry.date) || [];
    list.push(entry.apartment);
    aptsByDate.set(entry.date, list);
  }

  const cells = buildMonthGrid(year, monthIndex);
  const weekCount = cells.length / 7;

  for (let w = 0; w < weekCount; w++) {
    const row = calSheet.getRow(3 + w);
    row.height = 54;
    for (let d = 0; d < 7; d++) {
      const cellData = cells[w * 7 + d];
      const cell = row.getCell(d + 1);
      if (cellData.day && cellData.isoDate) {
        const apts = aptsByDate.get(cellData.isoDate) || [];
        cell.value = apts.length > 0 ? `${cellData.day}\n${apts.join('\n')}` : `${cellData.day}`;
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: apts.length > 0 ? 'FFF3F4F6' : 'FFFFFFFF' },
        };
      } else {
        cell.value = '';
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFAFAFA' },
        };
      }
      cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
      cell.font = { size: 11, bold: false };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      };
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const bytes = new Uint8Array(buffer);

  const shareLabel = options?.clientName
    ? `Registro de trabajo (${options.clientName}) - ${monthTitle} ${year}`
    : `Registro de trabajo - ${monthTitle} ${year}`;

  await saveAndShareBinaryFile(
    fileName,
    bytes,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    shareLabel
  );

  return fileName;
}
