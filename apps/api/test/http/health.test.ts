import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createDatabase } from '../../src/shared/database/connection.js';
import { useTestDatabase } from '../database.js';

const UNREACHABLE_DATABASE_URL = 'postgres://user:pass@127.0.0.1:1/unreachable';

describe('service health', () => {
  const getDb = useTestDatabase();
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('reports the service and database as healthy', async () => {
    app = buildApp({ db: getDb() });

    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', database: 'ok' });
  });

  it('reports an unavailable database without the connection error', async () => {
    const db = createDatabase(UNREACHABLE_DATABASE_URL);
    app = buildApp({ db });

    try {
      const response = await app.inject({ method: 'GET', url: '/api/v1/health' });

      expect(response.statusCode).toBe(503);
      expect(response.json()).toEqual({ status: 'error', database: 'unavailable' });
      expect(response.body).not.toMatch(/ECONNREFUSED|127\.0\.0\.1/);
    } finally {
      await db.destroy();
    }
  });
});
