import type { AdminBookingDetail } from '../domain/booking.js';
import { BookingAlreadyCancelledError, BookingNotFoundError } from '../domain/booking-errors.js';
import type { AdminBookingRepository } from '../domain/booking-repository.js';
import { normalizeCancellationReason } from '../domain/cancellation.js';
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
  async function assertConfirmed(bookingId: string): Promise<void> {
    const booking = await repository.findById(bookingId);
    if (!booking) {
      throw new BookingNotFoundError();
    }
    if (booking.status === 'cancelled') {
      throw new BookingAlreadyCancelledError();
    }
  }

  return async ({
    bookingId,
    adminUserId,
    reason,
  }: CancelBookingAsAdminCommand): Promise<AdminBookingDetail> => {
    const normalizedReason = normalizeCancellationReason(reason);
    await assertConfirmed(bookingId);

    const cancelled = await repository.cancelAsAdmin(
      bookingId,
      adminUserId,
      normalizedReason,
      clock(),
    );
    if (cancelled) {
      return cancelled;
    }

    await assertConfirmed(bookingId);
    throw new Error('Booking could not be cancelled');
  };
}
