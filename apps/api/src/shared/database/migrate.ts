import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sql, type Kysely } from 'kysely';
import { Migrator, type Migration, type MigrationProvider } from 'kysely/migration';
import { createDatabase, readDatabaseUrl } from './connection.js';

const MIGRATIONS_DIRECTORY = fileURLToPath(new URL('../../../migrations/', import.meta.url));

export class SqlFileMigrationProvider implements MigrationProvider {
  readonly #directory: string;

  constructor(directory: string) {
    this.#directory = directory;
  }

  async getMigrations(): Promise<Record<string, Migration>> {
    const files = (await readdir(this.#directory)).filter((file) => file.endsWith('.sql')).sort();
    const migrations: Record<string, Migration> = {};

    for (const file of files) {
      const statements = await readFile(join(this.#directory, file), 'utf8');
      migrations[file.slice(0, -'.sql'.length)] = {
        up: async (db) => {
          await sql.raw(statements).execute(db);
        },
      };
    }

    return migrations;
  }
}

export async function migrateToLatest<DB>(db: Kysely<DB>): Promise<string[]> {
  const migrator = new Migrator({
    db,
    provider: new SqlFileMigrationProvider(MIGRATIONS_DIRECTORY),
  });
  const { error, results = [] } = await migrator.migrateToLatest();

  if (error) {
    const failed = results.find((result) => result.status === 'Error');
    throw new Error(`Migration ${failed?.migrationName ?? '(unknown)'} failed`, { cause: error });
  }

  return results.map((result) => result.migrationName);
}

async function main(): Promise<void> {
  const db = createDatabase(readDatabaseUrl());
  try {
    const applied = await migrateToLatest(db);
    process.stdout.write(
      applied.length > 0
        ? `Applied migrations: ${applied.join(', ')}\n`
        : 'Database is up to date\n',
    );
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
