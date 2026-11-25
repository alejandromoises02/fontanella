import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';
import { useTestDatabase } from '../database.js';
import { insertFacility, insertRoom, PG_ERROR } from '../fixtures.js';

const MISSING_FACILITY_ID = '00000000-0000-4000-8000-000000000000';

describe('facilities', () => {
  const getDb = useTestDatabase();

  it('stores a facility without an address', async () => {
    const facility = await insertFacility(getDb(), { name: 'Downtown' });

    expect(facility.address).toBeNull();
  });

  it('requires a facility name', async () => {
    await expect(
      sql`insert into facilities (name) values (null)`.execute(getDb()),
    ).rejects.toMatchObject({ code: PG_ERROR.notNull, column: 'name' });
  });

  it('rejects a facility with a repeated name', async () => {
    await insertFacility(getDb(), { name: 'Downtown' });

    await expect(insertFacility(getDb(), { name: 'Downtown' })).rejects.toMatchObject({
      code: PG_ERROR.unique,
      constraint: 'facilities_name_key',
    });
  });
});

describe('rooms', () => {
  const getDb = useTestDatabase();

  it('rejects a room whose facility does not exist', async () => {
    await expect(insertRoom(getDb(), { facility_id: MISSING_FACILITY_ID })).rejects.toMatchObject({
      code: PG_ERROR.foreignKey,
      constraint: 'rooms_facility_id_fkey',
    });
  });

  it('rejects a room with the name of another room in the same facility', async () => {
    const facility = await insertFacility(getDb());
    await insertRoom(getDb(), { facility_id: facility.id, name: 'Room A' });

    await expect(
      insertRoom(getDb(), { facility_id: facility.id, name: 'Room A' }),
    ).rejects.toMatchObject({ code: PG_ERROR.unique, constraint: 'rooms_facility_id_name_key' });
  });

  it('allows the same room name in different facilities', async () => {
    const downtown = await insertFacility(getDb(), { name: 'Downtown' });
    const north = await insertFacility(getDb(), { name: 'North' });
    await insertRoom(getDb(), { facility_id: downtown.id, name: 'Room A' });

    const room = await insertRoom(getDb(), { facility_id: north.id, name: 'Room A' });

    expect(room.facility_id).toBe(north.id);
  });

  it.each([0, -1])('rejects a room with capacity %i', async (capacity) => {
    const facility = await insertFacility(getDb());

    await expect(insertRoom(getDb(), { facility_id: facility.id, capacity })).rejects.toMatchObject(
      { code: PG_ERROR.check, constraint: 'rooms_capacity_check' },
    );
  });

  it('defaults the buffer to 0 minutes', async () => {
    const facility = await insertFacility(getDb());

    const room = await insertRoom(getDb(), { facility_id: facility.id });

    expect(room.buffer_minutes).toBe(0);
  });

  it.each([30, 60])('accepts a buffer of %i minutes', async (bufferMinutes) => {
    const facility = await insertFacility(getDb());

    const room = await insertRoom(getDb(), {
      facility_id: facility.id,
      buffer_minutes: bufferMinutes,
    });

    expect(room.buffer_minutes).toBe(bufferMinutes);
  });

  it.each([15, -30])('rejects a buffer of %i minutes', async (bufferMinutes) => {
    const facility = await insertFacility(getDb());

    await expect(
      insertRoom(getDb(), { facility_id: facility.id, buffer_minutes: bufferMinutes }),
    ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'rooms_buffer_minutes_check' });
  });
});
