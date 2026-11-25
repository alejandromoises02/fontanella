import type { Generated } from 'kysely';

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

export interface Database {
  facilities: FacilitiesTable;
  rooms: RoomsTable;
  companies: CompaniesTable;
  users: UsersTable;
}
