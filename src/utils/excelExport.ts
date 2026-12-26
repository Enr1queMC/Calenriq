import ExcelJS from 'exceljs';
import type { ApartmentBreakdown, WorkEntry } from '../types';
import {
  buildMonthGrid,
  formatDisplayDate,
  MONTH_NAMES_TITLE,
  WEEKDAY_NAMES_FULL,
} from './dateTime';
import { saveAndShareBinaryFile } from './fileShare';

export interface ExportExcelOptions {
  /** Lista de apartamentos a incluir; si se omite o está vacía, incluye todos */
  apartments?: string[];
  /** Nombre opcional del cliente/contratista para el título y nombre de archivo */
  clientName?: string;
  /** Fecha inicio YYYY-MM-DD (opcional, por defecto 1ro del mes) */
  startDate?: string;
  /** Fecha fin YYYY-MM-DD (opcional, por defecto último día del mes) */
  endDate?: string;
}

export interface ExportExcelResult {
  fileName: string;
  startDate: string;
  endDate: string;
  entryCount: number;
  totalAmount: number;
  apartments: string[];
  apartmentBreakdown: ApartmentBreakdown[];
}

function sanitizeFilePart(text: string): string {
  return text
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function getMonthRangeBounds(year: number, monthIndex: number): {
  firstDay: string;
  lastDay: string;
} {
  const mStr = String(monthIndex + 1).padStart(2, '0');
  const lastDayNum = new Date(year, monthIndex + 1, 0).getDate();
  return {
    firstDay: `${year}-${mStr}-01`,
    lastDay: `${year}-${mStr}-${String(lastDayNum).padStart(2, '0')}`,
  };
}

function getMonthsBetween(
  startDate: string,
  endDate: string
): Array<{ year: number; monthIndex: number }> {
  const [sy, sm] = startDate.split('-').map(Number);
  const [ey, em] = endDate.split('-').map(Number);
  const months: Array<{ year: number; monthIndex: number }> = [];
  let y = sy;
  let m = sm - 1;
  const endY = ey;
  const endM = em - 1;

  while (y < endY || (y === endY && m <= endM)) {
    months.push({ year: y, monthIndex: m });
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
    if (months.length > 24) break; // límite de seguridad
  }
  return months;
}

export async function exportMonthToExcel(
  year: number,
  monthIndex: number,
  allEntries: WorkEntry[],
  options?: ExportExcelOptions
): Promise<ExportExcelResult> {
  const { firstDay, lastDay } = getMonthRangeBounds(year, monthIndex);
  const startDate = options?.startDate || firstDay;
  const endDate = options?.endDate || lastDay;
  const isFullVisibleMonth = startDate === firstDay && endDate === lastDay;

  const filterSet =
    options?.apartments && options.apartments.length > 0
      ? new Set(options.apartments)
      : null;

  const filteredEntries = allEntries
    .filter((e) => {
      if (e.date < startDate || e.date > endDate) return false;
      if (filterSet && !filterSet.has(e.apartment)) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.startTime.localeCompare(b.startTime);
    });

  const monthTitle = MONTH_NAMES_TITLE[monthIndex];
  const cleanClient = options?.clientName ? sanitizeFilePart(options.clientName) : '';
  const rangePart = isFullVisibleMonth
    ? `${monthTitle}_${year}`
    : `${formatDisplayDate(startDate).replace(/\//g, '-')}_a_${formatDisplayDate(
        endDate
      ).replace(/\//g, '-')}`;

  const fileName = cleanClient
    ? `Trabajo_${cleanClient}_${rangePart}.xlsx`
    : filterSet
    ? `Trabajo_Filtrado_${rangePart}.xlsx`
    : `Trabajo_${rangePart}.xlsx`;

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
    { header: 'Descripción', key: 'descripcion', width: 28 },
    { header: 'Monto', key: 'monto', width: 14 },
  ];

  const headerRow = detailSheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1F2937' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 26;

  let totalAmount = 0;
  const breakdownMap = new Map<string, number>();

  for (const entry of filteredEntries) {
    totalAmount += entry.amount;
    breakdownMap.set(
      entry.apartment,
      (breakdownMap.get(entry.apartment) || 0) + entry.amount
    );

    const row = detailSheet.addRow({
      fecha: formatDisplayDate(entry.date),
      apartamento: entry.apartment,
      descripcion: entry.description || '',
      monto: entry.amount,
    });
    row.font = { size: 11 };
    row.alignment = { vertical: 'middle' };
    row.getCell('fecha').alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell('monto').alignment = { horizontal: 'right', vertical: 'middle' };
    row.getCell('monto').numFmt = '"$"#,##0.00';
  }

  // Fila TOTAL con fórmula
  const firstDataRow = 2;
  const lastDataRow = filteredEntries.length + 1;
  const totalRowIndex = lastDataRow + 1;

  const totalRow = detailSheet.getRow(totalRowIndex);
  totalRow.getCell(2).value = 'TOTAL';
  if (filteredEntries.length > 0) {
    totalRow.getCell(4).value = {
      formula: `SUM(D${firstDataRow}:D${lastDataRow})`,
    };
  } else {
    totalRow.getCell(4).value = 0;
  }

  totalRow.font = { bold: true, size: 12 };
  totalRow.height = 24;
  totalRow.getCell(4).numFmt = '"$"#,##0.00';
  totalRow.getCell(4).alignment = { horizontal: 'right', vertical: 'middle' };

  for (let r = 1; r <= totalRowIndex; r++) {
    const row = detailSheet.getRow(r);
    for (let c = 1; c <= 4; c++) {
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
  for (let col = 1; col <= 7; col++) {
    calSheet.getColumn(col).width = 18;
  }

  const aptsByDate = new Map<string, string[]>();
  for (const entry of filteredEntries) {
    const list = aptsByDate.get(entry.date) || [];
    list.push(entry.apartment);
    aptsByDate.set(entry.date, list);
  }

  const monthsToRender = getMonthsBetween(startDate, endDate);
  let currentRow = 1;

  for (const mItem of monthsToRender) {
    const mTitle = MONTH_NAMES_TITLE[mItem.monthIndex];
    calSheet.mergeCells(currentRow, 1, currentRow, 7);
    const titleCell = calSheet.getCell(currentRow, 1);
    titleCell.value = options?.clientName
      ? `${mTitle} ${mItem.year} — ${options.clientName}`
      : `${mTitle} ${mItem.year}`;
    titleCell.font = { bold: true, size: 15, color: { argb: 'FF111827' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    calSheet.getRow(currentRow).height = 30;
    currentRow += 1;

    const calHeaderRow = calSheet.getRow(currentRow);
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
    currentRow += 1;

    const cells = buildMonthGrid(mItem.year, mItem.monthIndex);
    const weekCount = cells.length / 7;

    for (let w = 0; w < weekCount; w++) {
      const row = calSheet.getRow(currentRow);
      row.height = 54;
      for (let d = 0; d < 7; d++) {
        const cellData = cells[w * 7 + d];
        const cell = row.getCell(d + 1);
        if (cellData.day && cellData.isoDate) {
          const inRange =
            cellData.isoDate >= startDate && cellData.isoDate <= endDate;
          const apts = inRange ? aptsByDate.get(cellData.isoDate) || [] : [];
          cell.value =
            apts.length > 0 ? `${cellData.day}\n${apts.join('\n')}` : `${cellData.day}`;
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: {
              argb: !inRange ? 'FFF9FAFB' : apts.length > 0 ? 'FFF3F4F6' : 'FFFFFFFF',
            },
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
      currentRow += 1;
    }

    currentRow += 1; // espacio entre meses si hay más de uno
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const bytes = new Uint8Array(buffer);

  const rangeLabel = isFullVisibleMonth
    ? `${monthTitle} ${year}`
    : `${formatDisplayDate(startDate)} al ${formatDisplayDate(endDate)}`;

  const shareLabel = options?.clientName
    ? `Registro de trabajo (${options.clientName}) - ${rangeLabel}`
    : `Registro de trabajo - ${rangeLabel}`;

  await saveAndShareBinaryFile(
    fileName,
    bytes,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    shareLabel
  );

  const apartmentBreakdown: ApartmentBreakdown[] = Array.from(
    breakdownMap.entries()
  ).map(([apartment, amount]) => ({ apartment, amount }));

  return {
    fileName,
    startDate,
    endDate,
    entryCount: filteredEntries.length,
    totalAmount,
    apartments: apartmentBreakdown.map((b) => b.apartment),
    apartmentBreakdown,
  };
}
