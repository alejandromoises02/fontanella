export const BUSINESS_TIME_ZONE = 'America/Argentina/Buenos_Aires';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: BUSINESS_TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  weekday: 'short',
});

export interface LocalParts {
  date: string;
  isoWeekday: number;
  minutesOfDay: number;
}

export function toLocalParts(instant: Date): LocalParts {
  const parts = Object.fromEntries(
    formatter.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    isoWeekday: WEEKDAYS.indexOf(parts.weekday ?? '') + 1,
    minutesOfDay: Number(parts.hour) * 60 + Number(parts.minute),
  };
}
