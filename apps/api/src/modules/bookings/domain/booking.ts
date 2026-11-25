export type BookingStatus = 'confirmed' | 'cancelled';

export interface NewBooking {
  roomId: string;
  companyId: string;
  createdByUserId: string;
  startsAt: Date;
  endsAt: Date;
}

export interface Booking extends NewBooking {
  id: string;
  status: BookingStatus;
  createdAt: Date;
}

export interface BookingCancellation {
  cancelledAt: Date;
  cancelledBy: 'company' | 'admin';
  reason: string | null;
}

export interface BookingDetail extends Booking {
  room: { id: string; name: string };
  facility: { id: string; name: string };
  cancellation: BookingCancellation | null;
}

export interface BookingFilters {
  status?: BookingStatus;
  startsFrom?: Date;
  startsBefore?: Date;
  page: number;
  pageSize: number;
}
