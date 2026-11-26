import type { AdminBookingDetail } from '../domain/booking.js';
import { BookingNotFoundError } from '../domain/booking-errors.js';
import type { AdminBookingRepository } from '../domain/booking-repository.js';
import { assertCancellable, normalizeCancellationReason } from '../domain/cancellation.js';
import type { Clock } from './create-booking.js';

export interface CancelBookingAsAdminDependencies {
  repository: Pick<AdminBookingRepository, 'findById' | 'cancelAsAdmin'>;
  clock: Clock;
}

export interface CancelBookingAsAdminCommand {
  bookingId: string;
  adminUserId: string;
  reason: string | undefined;
}

export function cancelBookingAsAdmin({ repository, clock }: CancelBookingAsAdminDependencies) {
  async function assertCancellableNow(bookingId: string, now: Date): Promise<void> {
    const booking = await repository.findById(bookingId);
    if (!booking) {
      throw new BookingNotFoundError();
    }
    assertCancellable(booking, now);
  }

  return async ({
    bookingId,
    adminUserId,
    reason,
  }: CancelBookingAsAdminCommand): Promise<AdminBookingDetail> => {
    const normalizedReason = normalizeCancellationReason(reason);
    const now = clock();
    await assertCancellableNow(bookingId, now);

    const cancelled = await repository.cancelAsAdmin(bookingId, adminUserId, normalizedReason, now);
    if (cancelled) {
      return cancelled;
    }

    await assertCancellableNow(bookingId, now);
    throw new Error('Booking could not be cancelled');
  };
}
