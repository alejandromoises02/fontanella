import { createHmac } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { useTestDatabase } from '../database.js';
import { insertCompany, insertUser } from '../fixtures.js';
import { buildTestApp, TEST_JWT_SECRET } from './app.js';

const NOW_SECONDS = () => Math.floor(Date.now() / 1000);

function base64Url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function signToken(payload: object, secret: string, header: object = { alg: 'HS256', typ: 'JWT' }) {
  const unsigned = `${base64Url(header)}.${base64Url(payload)}`;
  const signature = createHmac('sha256', secret).update(unsigned).digest('base64url');
  return `${unsigned}.${signature}`;
}

describe('session', () => {
  const getDb = useTestDatabase();
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function loggedInClient() {
    const company = await insertCompany(getDb(), { name: 'Acme' });
    const user = await insertUser(getDb(), { role: 'client', company_id: company.id });
    const server = buildTestApp({ db: getDb() });
    app = server;
    const login = await server.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { userId: user.id },
    });
    const session = login.cookies.find((cookie) => cookie.name === 'session')?.value ?? '';
    const claims = { sub: user.id, companyId: company.id, role: 'client' };
    return { server, company, user, session, claims };
  }

  function me(server: FastifyInstance, cookies: Record<string, string> = {}, headers = {}) {
    return server.inject({ method: 'GET', url: '/api/v1/auth/me', cookies, headers });
  }

  describe('current user', () => {
    it('returns the session user', async () => {
      const { server, company, user, session } = await loggedInClient();

      const response = await me(server, { session });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        id: user.id,
        name: user.name,
        role: 'client',
        company: { id: company.id, name: company.name },
      });
    });

    it('requires a session', async () => {
      const { server } = await loggedInClient();

      const response = await me(server);

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });

    it('rejects a session whose company was deleted after login', async () => {
      const { server, company, session } = await loggedInClient();
      await getDb()
        .updateTable('companies')
        .set({ deleted_at: new Date() })
        .where('id', '=', company.id)
        .execute();

      const response = await me(server, { session });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'COMPANY_INACTIVE' } });
    });
  });

  describe('token verification', () => {
    it('rejects a token signed with another secret', async () => {
      const { server, claims } = await loggedInClient();
      const token = signToken(
        { ...claims, iat: NOW_SECONDS(), exp: NOW_SECONDS() + 3600 },
        'another-secret-with-at-least-32-characters',
      );

      const response = await me(server, { session: token });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });

    it('rejects an expired token', async () => {
      const { server, claims } = await loggedInClient();
      const token = signToken(
        { ...claims, iat: NOW_SECONDS() - 9 * 3600, exp: NOW_SECONDS() - 3600 },
        TEST_JWT_SECRET,
      );

      const response = await me(server, { session: token });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });

    it('rejects an unsigned token', async () => {
      const { server, claims } = await loggedInClient();
      const payload = { ...claims, iat: NOW_SECONDS(), exp: NOW_SECONDS() + 3600 };
      const token = `${base64Url({ alg: 'none', typ: 'JWT' })}.${base64Url(payload)}.`;

      const response = await me(server, { session: token });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });

    it('ignores a valid token sent in the authorization header', async () => {
      const { server, session } = await loggedInClient();

      const response = await me(server, {}, { authorization: `Bearer ${session}` });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });
  });

  describe('logout', () => {
    it('clears the session cookie', async () => {
      const { server, session } = await loggedInClient();

      const response = await server.inject({
        method: 'POST',
        url: '/api/v1/auth/logout',
        cookies: { session },
      });
      const cleared = response.cookies.find((cookie) => cookie.name === 'session');

      expect(response.statusCode).toBe(204);
      expect(response.body).toBe('');
      expect(cleared?.value).toBe('');
      expect(cleared?.expires?.getTime()).toBeLessThan(Date.now());
    });

    it('requires a session', async () => {
      const { server } = await loggedInClient();

      const response = await server.inject({ method: 'POST', url: '/api/v1/auth/logout' });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });
  });
});
