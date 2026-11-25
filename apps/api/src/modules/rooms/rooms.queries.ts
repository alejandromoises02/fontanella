import type { Facility } from '@fontanella/shared';
import { sql, type Kysely } from 'kysely';
import type { Database } from '../../shared/database/schema.js';
import type { OccupancyEntry } from './availability-grid.js';

export async function findFacilitiesWithRooms(db: Kysely<Database>): Promise<Facility[]> {
  const rows = await db
    .selectFrom('facilities')
    .leftJoin('rooms', 'rooms.facility_id', 'facilities.id')
    .select([
      'facilities.id as facilityId',
      'facilities.name as facilityName',
      'facilities.address',
      'rooms.id as roomId',
      'rooms.name as roomName',
      'rooms.capacity',
    ])
    .orderBy('facilities.name')
    .orderBy('rooms.name')
    .execute();

  const facilities = new Map<string, Facility>();
  for (const row of rows) {
    const facility = facilities.get(row.facilityId) ?? {
      id: row.facilityId,
      name: row.facilityName,
      address: row.address,
      rooms: [],
    };
    if (row.roomId && row.roomName && row.capacity !== null) {
      facility.rooms.push({ id: row.roomId, name: row.roomName, capacity: row.capacity });
    }
    facilities.set(row.facilityId, facility);
  }
  return [...facilities.values()];
}

export async function findFacility(db: Kysely<Database>, facilityId: string) {
  return db
    .selectFrom('facilities')
    .select(['id', 'name'])
    .where('id', '=', facilityId)
    .executeTakeFirst();
}

export async function findFacilityRooms(db: Kysely<Database>, facilityId: string) {
  return db
    .selectFrom('rooms')
    .select(['id', 'name', 'capacity'])
    .where('facility_id', '=', facilityId)
    .orderBy('name')
    .execute();
}

export async function findDayOccupancy(
  db: Kysely<Database>,
  facilityId: string,
  from: Date,
  to: Date,
): Promise<OccupancyEntry[]> {
  const rows = await db
    .selectFrom('bookings')
    .innerJoin('rooms', 'rooms.id', 'bookings.room_id')
    .select([
      'bookings.room_id',
      'bookings.type',
      'bookings.company_id',
      'bookings.starts_at',
      'bookings.ends_at',
      'bookings.blocked_until',
    ])
    .where('rooms.facility_id', '=', facilityId)
    .where('bookings.status', '=', 'confirmed')
    .where(sql<boolean>`bookings.blocked_period && tstzrange(${from}, ${to}, '[)')`)
    .execute();
  return rows.map((row) => ({
    roomId: row.room_id,
    type: row.type,
    companyId: row.company_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    blockedUntil: row.blocked_until,
  }));
}
