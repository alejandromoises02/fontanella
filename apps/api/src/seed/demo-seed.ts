import type { Kysely } from 'kysely';
import { pathToFileURL } from 'node:url';
import { createDatabase, readDatabaseUrl } from '../shared/database/connection.js';
import type { Database } from '../shared/database/schema.js';
import { companies, facilities, rooms, users } from './demo-catalog.js';
import { seedDemoHistory } from './demo-history.js';

export async function seedDemoData(db: Kysely<Database>): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto('facilities')
      .values(facilities)
      .onConflict((oc) => oc.doNothing())
      .execute();
    await trx
      .insertInto('rooms')
      .values(rooms)
      .onConflict((oc) => oc.doNothing())
      .execute();
    await trx
      .insertInto('companies')
      .values(companies)
      .onConflict((oc) => oc.doNothing())
      .execute();
    await trx
      .insertInto('users')
      .values(users)
      .onConflict((oc) => oc.doNothing())
      .execute();
  });
}

async function main(): Promise<void> {
  const db = createDatabase(readDatabaseUrl());
  try {
    await seedDemoData(db);
    await seedDemoHistory(db, new Date());
    process.stdout.write('Demo data seeded\n');
  } finally {
    await db.destroy();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
  });
}
