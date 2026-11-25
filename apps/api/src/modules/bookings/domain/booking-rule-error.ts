import type { ERROR_CODES } from '@fontanella/shared';

export type BookingRuleCode = (typeof ERROR_CODES)[
  | 'INVALID_TIME_SLOT'
  | 'INVALID_DURATION'
  | 'OUTSIDE_BUSINESS_HOURS'
  | 'BOOKING_IN_PAST'
  | 'BOOKING_TOO_FAR_AHEAD'];

export class BookingRuleError extends Error {
  constructor(
    readonly code: BookingRuleCode,
    message: string,
  ) {
    super(message);
    this.name = 'BookingRuleError';
  }
}
