export const MONTH_NAMES_LOWER = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export const MONTH_NAMES_TITLE = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const WEEKDAY_LETTERS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

export const WEEKDAY_NAMES_FULL = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

/** Devuelve YYYY-MM-DD en hora local */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

/** Convierte YYYY-MM-DD a DD/MM/AAAA */
export function formatDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

/** Convierte YYYY-MM-DD a texto legible en español, ej: "Lunes 14 de diciembre de 2026" */
export function formatLongSpanishDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayName = WEEKDAY_NAMES_FULL[dt.getDay()];
  const monthName = MONTH_NAMES_LOWER[m - 1];
  return `${dayName} ${d} de ${monthName} de ${y}`;
}

/** Convierte HH:mm (24h) a minutos totales desde medianoche */
export function timeToMinutes(time24: string): number {
  const [h, m] = time24.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Calcula horas trabajadas entre HH:mm inicio y fin */
export function calculateHours(startTime: string, endTime: string): number {
  const diff = timeToMinutes(endTime) - timeToMinutes(startTime);
  if (diff <= 0) return 0;
  return Math.round((diff / 60) * 100) / 100;
}

/** Formatea horas trabajadas de forma amigable, ej: "4 h" o "3 h 30 min" */
export function formatHoursLabel(startTime: string, endTime: string): string {
  const diff = timeToMinutes(endTime) - timeToMinutes(startTime);
  if (diff <= 0) return '0 h';
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  if (mins === 0) return `${hrs} h`;
  if (hrs === 0) return `${mins} min`;
  return `${hrs} h ${mins} min`;
}

/** Convierte HH:mm (24h) a formato 12h con a.m./p.m. */
export function formatTime12h(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h24 = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h24) || Number.isNaN(m)) return time24;
  const period = h24 >= 12 ? 'p.m.' : 'a.m.';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

/** Descompone HH:mm (24h) en partes de 12h para el selector */
export function splitTime12h(time24: string): {
  hour12: number;
  minute: number;
  period: 'AM' | 'PM';
} {
  const [hStr, mStr] = time24.split(':');
  const h24 = Number(hStr) || 0;
  const minute = Number(mStr) || 0;
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, period };
}

/** Une partes de 12h a HH:mm (24h) */
export function joinTime12h(hour12: number, minute: number, period: 'AM' | 'PM'): string {
  let h24 = hour12 % 12;
  if (period === 'PM') h24 += 12;
  return `${String(h24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function formatCurrency(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface CalendarCell {
  day: number | null;
  isoDate: string | null;
}

/** Genera las celdas (de Domingo a Sábado) para un mes */
export function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay(); // 0 = Domingo
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: CalendarCell[] = [];
  for (let i = 0; i < startWeekday; i++) {
    cells.push({ day: null, isoDate: null });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const m = String(monthIndex + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    cells.push({
      day,
      isoDate: `${year}-${m}-${d}`,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: null, isoDate: null });
  }
  return cells;
}
