import type { BookingStatus } from './booking.js';
import { BookingAlreadyCancelledError, BookingAlreadyStartedError } from './booking-errors.js';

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
