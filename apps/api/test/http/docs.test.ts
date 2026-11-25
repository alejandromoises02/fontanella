import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createDatabase } from '../../src/shared/database/connection.js';

describe('api documentation', () => {
  const db = createDatabase('postgres://user:pass@127.0.0.1:1/unused');
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('publishes an openapi document with the health route', async () => {
    app = buildApp({ db });

    const response = await app.inject({ method: 'GET', url: '/api/docs/json' });
    const spec = response.json<{
      openapi: string;
      paths: Record<string, { get?: { responses?: Record<string, unknown> } }>;
    }>();

    expect(response.statusCode).toBe(200);
    expect(spec.openapi).toMatch(/^3\./);
    expect(Object.keys(spec.paths['/api/v1/health']?.get?.responses ?? {})).toEqual(
      expect.arrayContaining(['200', '503']),
    );
  });

  it('serves the documentation page', async () => {
    app = buildApp({ db });

    const response = await app.inject({ method: 'GET', url: '/api/docs' });
    const page =
      response.statusCode === 302
        ? await app.inject({ method: 'GET', url: response.headers.location ?? '' })
        : response;

    expect(page.statusCode).toBe(200);
    expect(page.headers['content-type']).toMatch(/^text\/html/);
  });

  it('allows inline styles only on the documentation page', async () => {
    app = buildApp({ db });

    const docs = await app.inject({ method: 'GET', url: '/api/docs' });
    const api = await app.inject({ method: 'GET', url: '/api/v1/unknown' });

    expect(docs.headers['content-security-policy']).toMatch(/style-src [^;]*'unsafe-inline'/);
    expect(api.headers['content-security-policy']).not.toContain('unsafe-inline');
  });
});
