export const ARGENTINA_TIME_ZONE = 'America/Argentina/Buenos_Aires';
export const MAX_DAYS_AHEAD = 90;

const DAY_MS = 24 * 60 * 60 * 1000;

const timeFormatter = new Intl.DateTimeFormat('es-AR', {
  timeZone: ARGENTINA_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: ARGENTINA_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const longDateFormatter = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export function formatTime(iso: string): string {
  return timeFormatter.format(new Date(iso));
}

export function todayInArgentina(now: Date = new Date()): string {
  return dateFormatter.format(now);
}

function toUtcDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export function addDays(date: string, days: number): string {
  return new Date(toUtcDate(date).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

export function isBusinessDay(date: string): boolean {
  const weekday = toUtcDate(date).getUTCDay();
  return weekday !== 0 && weekday !== 6;
}

export function initialBookingDate(now: Date = new Date()): string {
  let date = todayInArgentina(now);
  while (!isBusinessDay(date)) {
    date = addDays(date, 1);
  }
  return date;
}

export function isSelectableDate(date: string, today: string): boolean {
  return isBusinessDay(date) && date >= today && date <= addDays(today, MAX_DAYS_AHEAD);
}

export function formatLongDate(date: string): string {
  return longDateFormatter.format(new Date(`${date}T12:00:00.000Z`));
}

export function minutesInArgentina(now: Date): number {
  const [hours = 0, minutes = 0] = formatTime(now.toISOString()).split(':').map(Number);
  return hours * 60 + minutes;
}

const shortDateParts = new Intl.DateTimeFormat('es-AR', {
  timeZone: ARGENTINA_TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
});

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function formatShortDate(iso: string): string {
  const parts = shortDateParts.formatToParts(new Date(iso));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? '';
  return `${part('weekday').replace('.', '')} ${part('day')}/${part('month')}`;
}

export function formatCalendarDate(iso: string): string {
  const [year = '', month = '1', day = '1'] = dateFormatter.format(new Date(iso)).split('-');
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
}

export function argentinaDateTime(date: string, time: string): string {
  return new Date(`${date}T${time}:00-03:00`).toISOString();
}
