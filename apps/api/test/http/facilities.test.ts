import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { seedDemoData } from '../../src/seed/demo-seed.js';
import { useTestDatabase } from '../database.js';
import { buildTestApp } from './app.js';

const ANA_ID = '40000000-0000-4000-8000-000000000001';

describe('GET /api/v1/facilities', () => {
  const getDb = useTestDatabase();
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('lists facilities with their rooms ordered by name', async () => {
    await seedDemoData(getDb());
    const server = buildTestApp({ db: getDb() });
    app = server;
    const login = await server.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { userId: ANA_ID },
    });
    const session = login.cookies.find((cookie) => cookie.name === 'session')?.value ?? '';

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/facilities',
      cookies: { session },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        id: expect.any(String),
        name: 'Downtown',
        address: '1200 Main Street',
        rooms: [
          { id: expect.any(String), name: 'Boardroom', capacity: 16 },
          { id: expect.any(String), name: 'Focus', capacity: 4 },
          { id: expect.any(String), name: 'Studio', capacity: 8 },
        ],
      },
      {
        id: expect.any(String),
        name: 'Riverside',
        address: '45 River Road',
        rooms: [
          { id: expect.any(String), name: 'Harbor', capacity: 6 },
          { id: expect.any(String), name: 'Lighthouse', capacity: 12 },
        ],
      },
    ]);
  });

  it('requires a session', async () => {
    app = buildTestApp({ db: getDb() });

    const response = await app.inject({ method: 'GET', url: '/api/v1/facilities' });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
  });
});
