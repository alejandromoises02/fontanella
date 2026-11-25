import type { ERROR_CODES } from '@fontanella/shared';

export type BookingRuleCode = (typeof ERROR_CODES)['INVALID_TIME_SLOT' | 'INVALID_DURATION'];

export class BookingRuleError extends Error {
  constructor(
    readonly code: BookingRuleCode,
    message: string,
  ) {
    super(message);
    this.name = 'BookingRuleError';
  }
}
