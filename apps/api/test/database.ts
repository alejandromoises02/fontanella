import { sql, type Kysely } from 'kysely';
import { afterAll, beforeAll, beforeEach, inject } from 'vitest';
import { createDatabase } from '../src/shared/database/connection.js';
import type { Database } from '../src/shared/database/schema.js';

async function truncateDataTables(db: Kysely<Database>): Promise<void> {
  const { rows } = await sql<{ tablename: string }>`
    select tablename from pg_tables
    where schemaname = 'public' and tablename not like 'kysely\_%'
  `.execute(db);

  if (rows.length === 0) {
    return;
  }

  const tables = sql.join(rows.map((row) => sql.table(row.tablename)));
  await sql`truncate table ${tables} restart identity cascade`.execute(db);
}

export function useTestDatabase(): () => Kysely<Database> {
  let db: Kysely<Database> | undefined;

  beforeAll(() => {
    db = createDatabase(inject('databaseUrl'));
  });

  beforeEach(async () => {
    await truncateDataTables(getDb());
  });

  afterAll(async () => {
    await db?.destroy();
  });

  function getDb(): Kysely<Database> {
    if (!db) {
      throw new Error('Test database is not initialized');
    }
    return db;
  }

  return getDb;
}
