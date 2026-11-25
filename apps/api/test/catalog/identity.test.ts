import { describe, expect, it } from 'vitest';
import { useTestDatabase } from '../database.js';
import { insertCompany, insertFacility, insertRoom, insertUser } from '../fixtures.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('catalog identity', () => {
  const getDb = useTestDatabase();

  async function insertOneOfEach() {
    const db = getDb();
    const facility = await insertFacility(db);
    const room = await insertRoom(db, { facility_id: facility.id });
    const company = await insertCompany(db);
    const user = await insertUser(db, { role: 'client', company_id: company.id });
    return { facility, room, company, user };
  }

  it('generates a UUID for every catalog record inserted without an id', async () => {
    const records = await insertOneOfEach();

    for (const record of Object.values(records)) {
      expect(record.id).toMatch(UUID);
    }
  });

  it('records the creation time of every catalog record', async () => {
    const before = Date.now();
    const records = await insertOneOfEach();
    const after = Date.now();

    for (const record of Object.values(records)) {
      expect(record.created_at).toBeInstanceOf(Date);
      expect(record.created_at.getTime()).toBeGreaterThanOrEqual(before - 1000);
      expect(record.created_at.getTime()).toBeLessThanOrEqual(after + 1000);
    }
  });
});
