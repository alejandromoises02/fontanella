import { BookingRuleError } from './booking-rule-error.js';
import { toLocalParts } from './local-time.js';

const SLOT_MS = 30 * 60 * 1000;
const MIN_DURATION_MS = 30 * 60 * 1000;
const MAX_DURATION_MS = 8 * 60 * 60 * 1000;
const OPENING_MINUTES = 8 * 60;
const CLOSING_MINUTES = 20 * 60;
const MAX_DAYS_AHEAD = 90;

export interface BookingSchedule {
  startsAt: Date;
  endsAt: Date;
}

function isSlotAligned(instant: Date): boolean {
  return instant.getTime() % SLOT_MS === 0;
}

function addDays(localDate: string, days: number): string {
  const date = new Date(`${localDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function validateBookingSchedule(schedule: BookingSchedule, now: Date): void {
  const { startsAt, endsAt } = schedule;

  if (!isSlotAligned(startsAt) || !isSlotAligned(endsAt)) {
    throw new BookingRuleError('INVALID_TIME_SLOT', 'Times must be on 30 minute slots');
  }

  const start = toLocalParts(startsAt);
  const end = toLocalParts(endsAt);
  const duration = endsAt.getTime() - startsAt.getTime();
  const sameDay = start.date === end.date;
  if (duration < MIN_DURATION_MS || duration > MAX_DURATION_MS || !sameDay) {
    throw new BookingRuleError(
      'INVALID_DURATION',
      'A booking must last between 30 minutes and 8 hours within the same day',
    );
  }

  const isWeekday = start.isoWeekday >= 1 && start.isoWeekday <= 5;
  if (!isWeekday || start.minutesOfDay < OPENING_MINUTES || end.minutesOfDay > CLOSING_MINUTES) {
    throw new BookingRuleError(
      'OUTSIDE_BUSINESS_HOURS',
      'Bookings are available Monday to Friday from 08:00 to 20:00',
    );
  }

  if (startsAt.getTime() < now.getTime()) {
    throw new BookingRuleError('BOOKING_IN_PAST', 'A booking cannot start in the past');
  }

  if (start.date > addDays(toLocalParts(now).date, MAX_DAYS_AHEAD)) {
    throw new BookingRuleError(
      'BOOKING_TOO_FAR_AHEAD',
      'Bookings can be made up to 90 days in advance',
    );
  }
}
