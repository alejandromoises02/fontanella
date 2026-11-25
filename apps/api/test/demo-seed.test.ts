import type { Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import type { Database } from '../src/shared/database/schema.js';
import { seedDemoData } from '../src/seed/demo-seed.js';
import { useTestDatabase } from './database.js';

async function snapshot(db: Kysely<Database>) {
  const ids = async (table: keyof Database) =>
    (await db.selectFrom(table).select('id').orderBy('id').execute()).map((row) => row.id);

  return {
    facilities: await ids('facilities'),
    rooms: await ids('rooms'),
    companies: await ids('companies'),
    users: await ids('users'),
  };
}

describe('demo seed', () => {
  const getDb = useTestDatabase();

  it('creates at least two facilities with rooms of different capacities and no buffer', async () => {
    const db = getDb();
    await seedDemoData(db);

    const facilities = await db.selectFrom('facilities').select('id').execute();
    const rooms = await db
      .selectFrom('rooms')
      .select(['facility_id', 'capacity', 'buffer_minutes'])
      .execute();

    expect(facilities.length).toBeGreaterThanOrEqual(2);
    for (const facility of facilities) {
      const capacities = rooms
        .filter((room) => room.facility_id === facility.id)
        .map((room) => room.capacity);
      expect(capacities.length).toBeGreaterThanOrEqual(2);
      expect(new Set(capacities).size).toBe(capacities.length);
    }
    expect(rooms.every((room) => room.buffer_minutes === 0)).toBe(true);
  });

  it('creates at least four active companies with one client each and a single admin', async () => {
    const db = getDb();
    await seedDemoData(db);

    const companies = await db
      .selectFrom('companies')
      .select('id')
      .where('deleted_at', 'is', null)
      .execute();
    const users = await db.selectFrom('users').select(['role', 'company_id']).execute();

    expect(companies.length).toBeGreaterThanOrEqual(4);
    for (const company of companies) {
      const clients = users.filter(
        (user) => user.role === 'client' && user.company_id === company.id,
      );
      expect(clients).toHaveLength(1);
    }
    expect(users.filter((user) => user.role === 'admin')).toHaveLength(1);
  });

  it('can run twice without errors, duplicates or id changes', async () => {
    const db = getDb();
    await seedDemoData(db);
    const first = await snapshot(db);

    await expect(seedDemoData(db)).resolves.toBeUndefined();

    expect(await snapshot(db)).toEqual(first);
  });
});
