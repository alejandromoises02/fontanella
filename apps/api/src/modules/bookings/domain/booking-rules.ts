import { BookingRuleError } from './booking-rule-error.js';
import { toLocalParts } from './local-time.js';

const SLOT_MS = 30 * 60 * 1000;
const MIN_DURATION_MS = 30 * 60 * 1000;
const MAX_DURATION_MS = 8 * 60 * 60 * 1000;

export interface BookingSchedule {
  startsAt: Date;
  endsAt: Date;
}

function isSlotAligned(instant: Date): boolean {
  return instant.getTime() % SLOT_MS === 0;
}

export function validateBookingSchedule(schedule: BookingSchedule, _now: Date): void {
  const { startsAt, endsAt } = schedule;

  if (!isSlotAligned(startsAt) || !isSlotAligned(endsAt)) {
    throw new BookingRuleError('INVALID_TIME_SLOT', 'Times must be on 30 minute slots');
  }

  const duration = endsAt.getTime() - startsAt.getTime();
  const sameDay = toLocalParts(startsAt).date === toLocalParts(endsAt).date;
  if (duration < MIN_DURATION_MS || duration > MAX_DURATION_MS || !sameDay) {
    throw new BookingRuleError(
      'INVALID_DURATION',
      'A booking must last between 30 minutes and 8 hours within the same day',
    );
  }
}
