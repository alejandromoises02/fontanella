import { describe, expect, it } from 'vitest';
import { readDatabaseUrl } from '../src/shared/database/connection.js';

describe('readDatabaseUrl', () => {
  it('returns the configured connection string', () => {
    expect(readDatabaseUrl({ DATABASE_URL: 'postgres://localhost/app' })).toBe(
      'postgres://localhost/app',
    );
  });

  it('fails with an actionable message when DATABASE_URL is missing', () => {
    expect(() => readDatabaseUrl({})).toThrow(/DATABASE_URL is not set/);
  });
});
