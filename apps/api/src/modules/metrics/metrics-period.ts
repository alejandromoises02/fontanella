import { addLocalDays, localTimeToInstant, toLocalParts } from '../bookings/domain/local-time.js';

export type Weekday = 1 | 2 | 3 | 4 | 5;

export const BUSINESS_WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5];

export interface MetricsPeriod {
  from: string;
  to: string;
  startsAt: Date;
  endsBefore: Date;
  days: number;
  businessDays: number;
  weekdayCounts: Record<Weekday, number>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function buildPeriod(from: string, to: string): MetricsPeriod {
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
  const weekdayCounts: Record<Weekday, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (let offset = 0; offset < days; offset += 1) {
    const weekday = toLocalParts(
      localTimeToInstant(addLocalDays(from, offset), 12 * 60),
    ).isoWeekday;
    if (weekday <= 5) {
      weekdayCounts[weekday as Weekday] += 1;
    }
  }
  return {
    from,
    to,
    startsAt: localTimeToInstant(from, 0),
    endsBefore: localTimeToInstant(addLocalDays(to, 1), 0),
    days,
    businessDays: BUSINESS_WEEKDAYS.reduce((total, weekday) => total + weekdayCounts[weekday], 0),
    weekdayCounts,
  };
}

export function previousPeriod(period: MetricsPeriod): MetricsPeriod {
  return buildPeriod(addLocalDays(period.from, -period.days), addLocalDays(period.from, -1));
}
