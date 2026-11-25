import type { BookingStatus } from './booking.js';
import {
  BookingAlreadyCancelledError,
  BookingAlreadyStartedError,
  CancellationReasonRequiredError,
} from './booking-errors.js';

export function assertCancellable(
  booking: { status: BookingStatus; startsAt: Date },
  now: Date,
): void {
  if (booking.status === 'cancelled') {
    throw new BookingAlreadyCancelledError();
  }
  if (booking.startsAt.getTime() <= now.getTime()) {
    throw new BookingAlreadyStartedError();
  }
}

export function normalizeCancellationReason(reason: string | undefined): string {
  const trimmed = reason?.trim() ?? '';
  if (trimmed === '') {
    throw new CancellationReasonRequiredError();
  }
  return trimmed;
}
