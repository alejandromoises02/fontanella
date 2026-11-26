import { addDays } from '../../booking/time';

export type PeriodPreset = '7d' | '4w' | '3m';

export interface Period {
  from: string;
  to: string;
}

const PRESET_DAYS: Record<PeriodPreset, number> = { '7d': 7, '4w': 28, '3m': 90 };

const MONTHS = [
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

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / (24 * 60 * 60 * 1000)) + 1;
}

export function periodFor(preset: PeriodPreset, today: string): Period {
  const to = addDays(today, -1);
  return { from: addDays(to, -(PRESET_DAYS[preset] - 1)), to };
}

export function previousPeriod(period: Period): Period {
  const to = addDays(period.from, -1);
  return { from: addDays(to, -(daysBetween(period.from, period.to) - 1)), to };
}

function dayAndMonth(date: string): { day: number; month: string; year: string } {
  const [year = '', month = '1', day = '1'] = date.split('-');
  return { day: Number(day), month: MONTHS[Number(month) - 1] ?? '', year };
}

export function periodLabel({ from, to }: Period): string {
  const start = dayAndMonth(from);
  const end = dayAndMonth(to);
  const endText = `${end.day} de ${end.month}`;
  if (start.year !== end.year) {
    return `${start.day} de ${start.month} de ${start.year} al ${endText} de ${end.year}`;
  }
  if (start.month === end.month) {
    return `${start.day} al ${endText}`;
  }
  return `${start.day} de ${start.month} al ${endText}`;
}
