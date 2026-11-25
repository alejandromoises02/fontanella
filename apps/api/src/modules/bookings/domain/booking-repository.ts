import type { Booking, BookingDetail, BookingFilters, NewBooking } from './booking.js';

export interface BookingRepository {
  create(newBooking: NewBooking): Promise<Booking>;
}

export interface CompanyBookingRepository {
  findForCompany(companyId: string, bookingId: string): Promise<BookingDetail | undefined>;
  listForCompany(
    companyId: string,
    filters: BookingFilters,
  ): Promise<{ items: BookingDetail[]; total: number }>;
  cancelForCompany(
    companyId: string,
    bookingId: string,
    cancelledByUserId: string,
    now: Date,
  ): Promise<BookingDetail | undefined>;
}
