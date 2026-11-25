import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { seedDemoData } from '../../src/seed/demo-seed.js';
import { useTestDatabase } from '../database.js';
import { insertCompany, insertUser } from '../fixtures.js';
import { buildTestApp, TEST_JWT_SECRET } from './app.js';

const MISSING_USER_ID = '00000000-0000-4000-8000-000000000000';

describe('demo login', () => {
  const getDb = useTestDatabase();
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function insertClient(companyName = 'Acme', deletedAt: Date | null = null) {
    const company = await insertCompany(getDb(), { name: companyName, deleted_at: deletedAt });
    const user = await insertUser(getDb(), {
      role: 'client',
      company_id: company.id,
      email: `${companyName.toLowerCase()}@example.com`,
    });
    return { company, user };
  }

  describe('demo users', () => {
    it('lists one user per active company and the admin', async () => {
      await seedDemoData(getDb());
      app = buildTestApp({ db: getDb() });

      const response = await app.inject({ method: 'GET', url: '/api/v1/auth/demo-users' });
      const users = response.json<{ role: string; company: { name: string } | null }[]>();

      expect(response.statusCode).toBe(200);
      expect(users).toHaveLength(5);
      expect(users.filter((user) => user.role === 'admin')).toEqual([
        { id: expect.any(String), name: 'Admin', role: 'admin', company: null },
      ]);
      expect(users.filter((user) => user.role === 'client')).toContainEqual({
        id: expect.any(String),
        name: 'Ana Torres',
        role: 'client',
        company: { id: expect.any(String), name: 'Atlas Consulting' },
      });
      expect(response.body).not.toContain('@');
    });

    it('excludes users of deleted companies', async () => {
      await insertClient('Active');
      await insertClient('Gone', new Date());
      app = buildTestApp({ db: getDb() });

      const response = await app.inject({ method: 'GET', url: '/api/v1/auth/demo-users' });

      expect(
        response.json<{ company: { name: string } }[]>().map((user) => user.company.name),
      ).toEqual(['Active']);
    });
  });

  describe('login', () => {
    it('logs in a client and sets a secure session cookie', async () => {
      const { company, user } = await insertClient();
      app = buildTestApp({ db: getDb() });

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { userId: user.id },
      });
      const cookie = response.cookies.find((item) => item.name === 'session');

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        id: user.id,
        name: user.name,
        role: 'client',
        company: { id: company.id, name: company.name },
      });
      expect(cookie).toMatchObject({
        httpOnly: true,
        secure: true,
        sameSite: 'Strict',
        path: '/',
        maxAge: 28_800,
      });
      expect(app.jwt.verify(cookie?.value ?? '')).toMatchObject({
        sub: user.id,
        companyId: company.id,
        role: 'client',
      });
    });

    it('rejects an unknown user without a cookie', async () => {
      app = buildTestApp({ db: getDb() });

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { userId: MISSING_USER_ID },
      });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
      expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('rejects a user of a deleted company', async () => {
      const { user } = await insertClient('Gone', new Date());
      app = buildTestApp({ db: getDb() });

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { userId: user.id },
      });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'COMPANY_INACTIVE' } });
      expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('rejects extra fields in the body', async () => {
      const { user } = await insertClient();
      app = buildTestApp({ db: getDb() });

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { userId: user.id, role: 'admin' },
      });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    });

    it('limits login attempts', async () => {
      const server = buildTestApp({
        db: getDb(),
        auth: {
          jwtSecret: TEST_JWT_SECRET,
          mode: 'demo',
          loginRateLimit: { max: 2, timeWindow: 60_000 },
        },
      });
      app = server;
      const attempt = () =>
        server.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          payload: { userId: MISSING_USER_ID },
        });
      await attempt();
      await attempt();

      const response = await attempt();

      expect(response.statusCode).toBe(429);
      expect(response.json()).toMatchObject({ error: { code: 'RATE_LIMITED' } });
    });
  });

  describe('when demo login is disabled', () => {
    it.each([
      ['GET', '/api/v1/auth/demo-users'],
      ['POST', '/api/v1/auth/login'],
    ] as const)('returns not found for %s %s', async (method, url) => {
      app = buildTestApp({ db: getDb(), auth: { jwtSecret: TEST_JWT_SECRET, mode: 'disabled' } });

      const response = await app.inject({
        method,
        url,
        payload: method === 'POST' ? {} : undefined,
      });

      expect(response.statusCode).toBe(404);
      expect(response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
    });
  });
});
