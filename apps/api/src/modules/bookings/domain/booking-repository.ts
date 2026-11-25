import type { Booking, NewBooking } from './booking.js';

export interface BookingRepository {
  create(newBooking: NewBooking): Promise<Booking>;
}
