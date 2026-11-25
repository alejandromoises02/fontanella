import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';
import { useTestDatabase } from './database.js';

describe('integration test harness', () => {
  const getDb = useTestDatabase();

  it('connects to a migrated database', async () => {
    const { rows } = await sql<{ exists: boolean }>`
      select to_regclass('public.kysely_migration') is not null as exists
    `.execute(getDb());

    expect(rows[0]?.exists).toBe(true);
  });
});
