export type BookingStatus = 'confirmed' | 'cancelled';

export type BlockType = 'internal_meeting' | 'maintenance' | 'repair' | 'other';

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

export interface CompanyBookingFilters extends BookingFilters {
  order?: 'asc' | 'desc';
}

export interface AdminBookingDetail {
  id: string;
  type: 'booking' | 'block';
  company: { id: string; name: string } | null;
  room: { id: string; name: string };
  facility: { id: string; name: string };
  blockType: BlockType | null;
  notes: string | null;
  startsAt: Date;
  endsAt: Date;
  status: BookingStatus;
  createdBy: { id: string; name: string };
  createdAt: Date;
  cancellation: {
    cancelledAt: Date;
    cancelledBy: { id: string; name: string; role: 'client' | 'admin' };
    reason: string | null;
  } | null;
}

export interface AdminBookingFilters extends BookingFilters {
  companyId?: string;
  roomId?: string;
  facilityId?: string;
  type?: 'booking' | 'block';
}

export interface NewRoomBlock {
  roomId: string;
  createdByUserId: string;
  startsAt: Date;
  endsAt: Date;
  blockType: BlockType;
  notes: string | null;
}
