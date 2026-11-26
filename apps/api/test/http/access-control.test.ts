import type { FastifyInstance, RouteOptions } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { useTestDatabase } from '../database.js';
import { insertCompany, insertUser } from '../fixtures.js';
import { buildTestApp } from './app.js';

const MISSING_USER_ID = '00000000-0000-4000-8000-000000000000';

describe('access control', () => {
  const getDb = useTestDatabase();
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  function addTestRoutes(server: FastifyInstance) {
    server.get('/test/client', { config: { access: 'client' } }, async (request) => ({
      role: request.sessionUser.role,
    }));
    server.get('/test/admin', { config: { access: 'admin' } }, async (request) => ({
      role: request.sessionUser.role,
    }));
    server.get('/test/private', { config: { access: 'authenticated' } }, async (request) => ({
      userId: request.sessionUser.id,
    }));
    server.post(
      '/test/private-body',
      {
        config: { access: 'authenticated' },
        schema: { body: z.strictObject({ name: z.string() }) },
      },
      async () => ({ ok: true }),
    );
  }

  async function startApp() {
    const server = buildTestApp({ db: getDb() });
    addTestRoutes(server);
    await server.ready();
    app = server;
    return server;
  }

  async function login(server: FastifyInstance, userId: string) {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { userId },
    });
    return response.cookies.find((cookie) => cookie.name === 'session')?.value ?? '';
  }

  async function loginAsAdmin(server: FastifyInstance) {
    const admin = await insertUser(getDb(), {
      role: 'admin',
      company_id: null,
      name: 'Admin',
      email: 'admin@example.com',
    });
    return login(server, admin.id);
  }

  async function loginAsClient(server: FastifyInstance) {
    const company = await insertCompany(getDb(), { name: 'Acme' });
    const user = await insertUser(getDb(), { role: 'client', company_id: company.id });
    const login = await server.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { userId: user.id },
    });
    const session = login.cookies.find((cookie) => cookie.name === 'session')?.value ?? '';
    return { company, user, session };
  }

  describe('declared access levels', () => {
    it('declares an access level on every route', async () => {
      const routes: RouteOptions[] = [];
      const server = buildTestApp({ db: getDb() });
      server.addHook('onRoute', (route) => {
        routes.push(route);
      });
      await server.ready();
      app = server;

      const levels = new Map(
        routes.map((route) => [
          `${[route.method].flat().join(',')} ${route.url}`,
          route.config?.access,
        ]),
      );

      expect(routes.length).toBeGreaterThan(0);
      expect(
        [...levels.values()].every((access) =>
          ['public', 'authenticated', 'client', 'admin'].includes(access ?? ''),
        ),
      ).toBe(true);
      expect(levels.get('GET /api/v1/health')).toBe('public');
      expect(levels.get('GET /api/v1/auth/demo-users')).toBe('public');
      expect(levels.get('POST /api/v1/auth/login')).toBe('public');
      expect(levels.get('GET /api/v1/auth/me')).toBe('authenticated');
      expect(levels.get('POST /api/v1/auth/logout')).toBe('authenticated');
      expect(levels.get('POST /api/v1/bookings')).toBe('client');
      expect(levels.get('GET /api/v1/facilities')).toBe('authenticated');
      expect(levels.get('GET /api/v1/availability')).toBe('authenticated');
      expect(levels.get('GET /api/v1/booking-rules')).toBe('authenticated');
      expect(levels.get('GET /api/v1/bookings')).toBe('client');
      expect(levels.get('GET /api/v1/bookings/:id')).toBe('client');
      expect(levels.get('POST /api/v1/bookings/:id/cancel')).toBe('client');
      expect(levels.get('GET /api/v1/admin/bookings')).toBe('admin');
      expect(levels.get('POST /api/v1/admin/bookings/:id/cancel')).toBe('admin');
      expect(levels.get('POST /api/v1/admin/blocks')).toBe('admin');
      expect(levels.get('GET /api/v1/admin/companies')).toBe('admin');
      expect(levels.get('POST /api/v1/admin/companies')).toBe('admin');
      expect(levels.get('GET /api/v1/admin/companies/:id/deletion-preview')).toBe('admin');
      expect(levels.get('DELETE /api/v1/admin/companies/:id')).toBe('admin');
      expect(levels.get('GET /api/v1/admin/metrics/occupancy')).toBe('admin');
      expect(levels.get('GET /api/v1/admin/metrics/companies')).toBe('admin');
      expect(levels.get('GET /api/v1/admin/metrics/heatmap')).toBe('admin');
      expect(levels.get('GET /api/v1/admin/metrics/segments')).toBe('admin');
      expect(levels.get('GET /api/docs/json')).toBe('public');
    });

    it('refuses to start when a route does not declare its access level', async () => {
      const server = buildTestApp({ db: getDb() });
      app = server;

      await expect(async () => {
        server.get('/test/undeclared', async () => ({ ok: true }));
        await server.ready();
      }).rejects.toThrow(/GET \/test\/undeclared/);
    });
  });

  describe('session required by default', () => {
    it('rejects a protected route without a session', async () => {
      const server = await startApp();

      const response = await server.inject({ method: 'GET', url: '/test/private' });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });

    it('checks the session before validating the body', async () => {
      const server = await startApp();

      const response = await server.inject({
        method: 'POST',
        url: '/test/private-body',
        payload: { unexpected: true },
      });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });

    it('serves a public route without a session', async () => {
      const server = await startApp();

      const response = await server.inject({ method: 'GET', url: '/api/v1/health' });

      expect(response.statusCode).toBe(200);
    });

    it('exposes the session user to protected routes', async () => {
      const server = await startApp();
      const { user, session } = await loginAsClient(server);

      const response = await server.inject({
        method: 'GET',
        url: '/test/private',
        cookies: { session },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ userId: user.id });
    });
  });

  describe('active user and company on every request', () => {
    it('rejects a session whose company was deleted', async () => {
      const server = await startApp();
      const { company, session } = await loginAsClient(server);
      await getDb()
        .updateTable('companies')
        .set({ deleted_at: new Date() })
        .where('id', '=', company.id)
        .execute();

      const response = await server.inject({
        method: 'GET',
        url: '/test/private',
        cookies: { session },
      });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'COMPANY_INACTIVE' } });
    });

    it('rejects a valid token of a user that does not exist', async () => {
      const server = await startApp();
      const token = server.jwt.sign({ sub: MISSING_USER_ID, companyId: null, role: 'admin' });

      const response = await server.inject({
        method: 'GET',
        url: '/test/private',
        cookies: { session: token },
      });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });
  });

  describe('admin routes', () => {
    it('forbids a client', async () => {
      const server = await startApp();
      const { session } = await loginAsClient(server);

      const response = await server.inject({
        method: 'GET',
        url: '/test/admin',
        cookies: { session },
      });

      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ error: { code: 'FORBIDDEN' } });
    });

    it('serves the admin', async () => {
      const server = await startApp();
      const session = await loginAsAdmin(server);

      const response = await server.inject({
        method: 'GET',
        url: '/test/admin',
        cookies: { session },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ role: 'admin' });
    });

    it('requires a session', async () => {
      const server = await startApp();

      const response = await server.inject({ method: 'GET', url: '/test/admin' });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });
  });

  describe('client routes', () => {
    it('forbids the admin', async () => {
      const server = await startApp();
      const session = await loginAsAdmin(server);

      const response = await server.inject({
        method: 'GET',
        url: '/test/client',
        cookies: { session },
      });

      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ error: { code: 'FORBIDDEN' } });
    });

    it('serves a client', async () => {
      const server = await startApp();
      const { session } = await loginAsClient(server);

      const response = await server.inject({
        method: 'GET',
        url: '/test/client',
        cookies: { session },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ role: 'client' });
    });
  });
});
