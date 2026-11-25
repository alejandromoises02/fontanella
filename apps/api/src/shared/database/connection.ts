import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import type { Database } from './schema.js';

export function readDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Define it in the .env file at the repository root (see .env.example).',
    );
  }
  return url;
}

export interface DatabaseOptions {
  onPoolError?: (error: Error) => void;
}

export function createDatabase(
  connectionString: string,
  { onPoolError = () => {} }: DatabaseOptions = {},
): Kysely<Database> {
  const pool = new pg.Pool({ connectionString });
  pool.on('error', onPoolError);
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}
