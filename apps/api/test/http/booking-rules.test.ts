import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import type { AppOptions } from '../../src/app.js';
import { useTestDatabase } from '../database.js';
import { insertCompany, insertUser } from '../fixtures.js';
import { buildTestApp } from './app.js';

describe('GET /api/v1/booking-rules', () => {
  const getDb = useTestDatabase();
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  function start(overrides: Partial<AppOptions> = {}) {
    app = buildTestApp({ db: getDb(), ...overrides });
    return app;
  }

  async function loginAsClient(server: FastifyInstance) {
    const company = await insertCompany(getDb(), { name: 'Acme' });
    const user = await insertUser(getDb(), { role: 'client', company_id: company.id });
    const login = await server.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { userId: user.id },
    });
    return login.cookies.find((cookie) => cookie.name === 'session')?.value ?? '';
  }

  it('returns no maximum when none is configured', async () => {
    const server = start();
    const session = await loginAsClient(server);

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/booking-rules',
      cookies: { session },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ maxDurationMinutes: null });
  });

  it('returns the configured maximum', async () => {
    const server = start({ bookingRules: { maxDurationMinutes: 240 } });
    const session = await loginAsClient(server);

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/booking-rules',
      cookies: { session },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ maxDurationMinutes: 240 });
  });

  it('requires a session', async () => {
    const server = start();

    const response = await server.inject({ method: 'GET', url: '/api/v1/booking-rules' });

    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('UNAUTHENTICATED');
  });
});
