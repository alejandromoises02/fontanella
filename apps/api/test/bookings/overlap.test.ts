import type { Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import type { Database } from '../../src/shared/database/schema.js';
import { useTestDatabase } from '../database.js';
import {
  insertBooking,
  insertCompany,
  insertFacility,
  insertRoom,
  insertUser,
  PG_ERROR,
} from '../fixtures.js';

const OVERLAP_ERROR = { code: PG_ERROR.exclusion, constraint: 'bookings_no_overlap' };

function at(time: string): Date {
  return new Date(`2026-12-01T${time}:00Z`);
}

async function seedContext(db: Kysely<Database>, bufferMinutes = 0) {
  const facility = await insertFacility(db);
  const room = await insertRoom(db, { facility_id: facility.id, buffer_minutes: bufferMinutes });
  const company = await insertCompany(db);
  const user = await insertUser(db, { role: 'client', company_id: company.id });
  const booking = (startsAt: string, endsAt: string, roomId = room.id) =>
    insertBooking(db, {
      room_id: roomId,
      company_id: company.id,
      created_by_user_id: user.id,
      starts_at: at(startsAt),
      ends_at: at(endsAt),
    });
  return { facility, room, user, booking };
}

describe('booking overlap', () => {
  const getDb = useTestDatabase();

  it('rejects an overlapping booking in the same room', async () => {
    const { booking } = await seedContext(getDb());
    await booking('10:00', '11:00');

    await expect(booking('10:30', '11:30')).rejects.toMatchObject(OVERLAP_ERROR);
  });

  it('rejects a booking over a block', async () => {
    const { room, user, booking } = await seedContext(getDb());
    await insertBooking(getDb(), {
      room_id: room.id,
      company_id: null,
      created_by_user_id: user.id,
      type: 'block',
      block_type: 'maintenance',
      starts_at: at('10:00'),
      ends_at: at('12:00'),
    });

    await expect(booking('11:00', '11:30')).rejects.toMatchObject(OVERLAP_ERROR);
  });

  it('accepts back-to-back bookings when the room has no buffer', async () => {
    const { booking } = await seedContext(getDb(), 0);
    await booking('10:00', '11:00');

    await expect(booking('11:00', '12:00')).resolves.toMatchObject({ status: 'confirmed' });
  });

  it('rejects a booking that starts within the room buffer', async () => {
    const { booking } = await seedContext(getDb(), 30);
    await booking('10:00', '11:00');

    await expect(booking('11:00', '12:00')).rejects.toMatchObject(OVERLAP_ERROR);
  });

  it('accepts a booking that starts after the room buffer', async () => {
    const { booking } = await seedContext(getDb(), 30);
    await booking('10:00', '11:00');

    await expect(booking('11:30', '12:30')).resolves.toMatchObject({ status: 'confirmed' });
  });

  it('accepts the same slot in another room', async () => {
    const { facility, booking } = await seedContext(getDb());
    const otherRoom = await insertRoom(getDb(), { facility_id: facility.id, name: 'Room B' });
    await booking('10:00', '11:00');

    await expect(booking('10:00', '11:00', otherRoom.id)).resolves.toMatchObject({
      room_id: otherRoom.id,
    });
  });

  it('accepts the slot of a cancelled booking', async () => {
    const { user, booking } = await seedContext(getDb());
    const cancelled = await booking('10:00', '11:00');
    await getDb()
      .updateTable('bookings')
      .set({ status: 'cancelled', cancelled_at: new Date(), cancelled_by_user_id: user.id })
      .where('id', '=', cancelled.id)
      .execute();

    await expect(booking('10:00', '11:00')).resolves.toMatchObject({ status: 'confirmed' });
  });
});
