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
