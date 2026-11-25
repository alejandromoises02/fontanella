import { sql } from 'kysely';
import { describe, expect, inject, it, vi } from 'vitest';
import { createDatabase } from '../src/shared/database/connection.js';
import { useTestDatabase } from './database.js';

const APPLICATION_NAME = 'pool-error-test';

describe('database pool', () => {
  const getDb = useTestDatabase();

  it('reports a terminated idle connection and keeps serving queries', async () => {
    const url = new URL(inject('databaseUrl'));
    url.searchParams.set('application_name', APPLICATION_NAME);
    const onPoolError = vi.fn();
    const db = createDatabase(url.toString(), { onPoolError });

    try {
      await sql`select 1`.execute(db);
      await sql`
        select pg_terminate_backend(pid) from pg_stat_activity
        where application_name = ${APPLICATION_NAME}
      `.execute(getDb());

      await vi.waitFor(() => expect(onPoolError).toHaveBeenCalledOnce());
      await expect(sql`select 1 as ok`.execute(db)).resolves.toMatchObject({
        rows: [{ ok: 1 }],
      });
    } finally {
      await db.destroy();
    }
  });
});
