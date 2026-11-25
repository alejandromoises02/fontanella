import { buildApp, type AppOptions } from '../../src/app.js';
import { createDatabase } from '../../src/shared/database/connection.js';

export const UNUSED_DATABASE_URL = 'postgres://user:pass@127.0.0.1:1/unused';
export const TEST_JWT_SECRET = 'test-only-secret-with-at-least-32-characters';
export const TEST_NOW = new Date('2026-11-30T09:00:00-03:00');

const unusedDatabase = createDatabase(UNUSED_DATABASE_URL);

export function buildTestApp(overrides: Partial<AppOptions> = {}) {
  return buildApp({
    db: unusedDatabase,
    auth: { jwtSecret: TEST_JWT_SECRET, mode: 'demo' },
    clock: () => TEST_NOW,
    ...overrides,
  });
}
