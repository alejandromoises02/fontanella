import type { Facility } from '@fontanella/shared';
import type { Kysely } from 'kysely';
import type { Database } from '../../shared/database/schema.js';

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
