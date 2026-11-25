import type { Generated, GeneratedAlways } from 'kysely';

export const USER_ROLES = ['client', 'admin'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export interface FacilitiesTable {
  id: Generated<string>;
  name: string;
  address: string | null;
  created_at: Generated<Date>;
}

export interface RoomsTable {
  id: Generated<string>;
  facility_id: string;
  name: string;
  capacity: number;
  buffer_minutes: Generated<number>;
  created_at: Generated<Date>;
}

export interface CompaniesTable {
  id: Generated<string>;
  name: string;
  created_at: Generated<Date>;
  deleted_at: Date | null;
}

export interface UsersTable {
  id: Generated<string>;
  company_id: string | null;
  role: UserRole;
  name: string;
  email: string;
  created_at: Generated<Date>;
}

export const BOOKING_TYPES = ['booking', 'block'] as const;

export type BookingType = (typeof BOOKING_TYPES)[number];

export const BLOCK_TYPES = ['internal_meeting', 'maintenance', 'repair', 'other'] as const;

export type BlockType = (typeof BLOCK_TYPES)[number];

export const BOOKING_STATUSES = ['confirmed', 'cancelled'] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export interface BookingsTable {
  id: Generated<string>;
  room_id: string;
  type: BookingType;
  company_id: string | null;
  block_type: BlockType | null;
  notes: string | null;
  starts_at: Date;
  ends_at: Date;
  blocked_until: Generated<Date>;
  period: GeneratedAlways<string>;
  blocked_period: GeneratedAlways<string>;
  status: Generated<BookingStatus>;
  created_by_user_id: string;
  cancelled_at: Date | null;
  cancelled_by_user_id: string | null;
  cancellation_reason: string | null;
  created_at: Generated<Date>;
}

export interface Database {
  facilities: FacilitiesTable;
  rooms: RoomsTable;
  companies: CompaniesTable;
  users: UsersTable;
  bookings: BookingsTable;
}
