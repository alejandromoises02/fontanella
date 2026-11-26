import type {
  AdminBookingDetail,
  AdminBookingFilters,
  Booking,
  BookingDetail,
  CompanyBookingFilters,
  NewBooking,
  NewRoomBlock,
} from './booking.js';

export interface BookingRepository {
  create(newBooking: NewBooking): Promise<Booking>;
}

export interface CompanyBookingRepository {
  findForCompany(companyId: string, bookingId: string): Promise<BookingDetail | undefined>;
  listForCompany(
    companyId: string,
    filters: CompanyBookingFilters,
  ): Promise<{ items: BookingDetail[]; total: number }>;
  cancelForCompany(
    companyId: string,
    bookingId: string,
    cancelledByUserId: string,
    now: Date,
  ): Promise<BookingDetail | undefined>;
}

export interface RoomBlockRepository {
  createBlock(block: NewRoomBlock): Promise<AdminBookingDetail>;
}

export interface AdminBookingRepository {
  findById(bookingId: string): Promise<AdminBookingDetail | undefined>;
  listAll(filters: AdminBookingFilters): Promise<{ items: AdminBookingDetail[]; total: number }>;
  cancelAsAdmin(
    bookingId: string,
    adminUserId: string,
    reason: string,
    now: Date,
  ): Promise<AdminBookingDetail | undefined>;
}
