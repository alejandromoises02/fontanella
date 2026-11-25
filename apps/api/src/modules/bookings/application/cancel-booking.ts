import type { BookingDetail } from '../domain/booking.js';
import { BookingNotFoundError } from '../domain/booking-errors.js';
import type { CompanyBookingRepository } from '../domain/booking-repository.js';
import { assertCancellable } from '../domain/cancellation.js';
import type { Clock } from './create-booking.js';

export interface CancelBookingDependencies {
  repository: Pick<CompanyBookingRepository, 'findForCompany' | 'cancelForCompany'>;
  clock: Clock;
}

export interface CancelBookingCommand {
  companyId: string;
  bookingId: string;
  userId: string;
}

export function cancelBooking({ repository, clock }: CancelBookingDependencies) {
  async function findOrFail(companyId: string, bookingId: string): Promise<BookingDetail> {
    const booking = await repository.findForCompany(companyId, bookingId);
    if (!booking) {
      throw new BookingNotFoundError();
    }
    return booking;
  }

  return async ({ companyId, bookingId, userId }: CancelBookingCommand): Promise<BookingDetail> => {
    const now = clock();
    assertCancellable(await findOrFail(companyId, bookingId), now);

    const cancelled = await repository.cancelForCompany(companyId, bookingId, userId, now);
    if (cancelled) {
      return cancelled;
    }

    assertCancellable(await findOrFail(companyId, bookingId), now);
    throw new Error('Booking could not be cancelled');
  };
}
