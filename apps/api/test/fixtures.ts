import type { Insertable, Kysely } from 'kysely';
import type {
  BookingsTable,
  CompaniesTable,
  Database,
  FacilitiesTable,
  RoomsTable,
  UsersTable,
} from '../src/shared/database/schema.js';

export function insertFacility(
  db: Kysely<Database>,
  values: Partial<Insertable<FacilitiesTable>> = {},
) {
  return db
    .insertInto('facilities')
    .values({ name: 'Downtown', ...values })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function insertRoom(
  db: Kysely<Database>,
  values: Pick<Insertable<RoomsTable>, 'facility_id'> & Partial<Insertable<RoomsTable>>,
) {
  return db
    .insertInto('rooms')
    .values({ name: 'Room A', capacity: 6, ...values })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function insertCompany(
  db: Kysely<Database>,
  values: Partial<Insertable<CompaniesTable>> = {},
) {
  return db
    .insertInto('companies')
    .values({ name: 'Acme', ...values })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function insertUser(
  db: Kysely<Database>,
  values: Pick<Insertable<UsersTable>, 'role' | 'company_id'> & Partial<Insertable<UsersTable>>,
) {
  return db
    .insertInto('users')
    .values({ name: 'Ana', email: 'ana@acme.com', ...values })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function insertBooking(
  db: Kysely<Database>,
  values: Pick<Insertable<BookingsTable>, 'room_id' | 'company_id' | 'created_by_user_id'> &
    Partial<Insertable<BookingsTable>>,
) {
  return db
    .insertInto('bookings')
    .values({
      type: 'booking',
      starts_at: new Date('2026-12-01T10:00:00Z'),
      ends_at: new Date('2026-12-01T11:00:00Z'),
      ...values,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export const PG_ERROR = {
  notNull: '23502',
  foreignKey: '23503',
  unique: '23505',
  check: '23514',
  exclusion: '23P01',
  generatedAlways: '428C9',
  dataException: '22000',
} as const;
