import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { buildApp, type AppOptions } from '../../src/app.js';
import { createDatabase } from '../../src/shared/database/connection.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function captureLogs() {
  const lines: Record<string, unknown>[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      lines.push(JSON.parse(chunk.toString()) as Record<string, unknown>);
      callback();
    },
  });
  return { lines, logger: { level: 'info', stream } };
}

function addTestRoutes(app: FastifyInstance) {
  app.post(
    '/test/echo',
    {
      schema: {
        body: z.strictObject({ name: z.string(), seats: z.number().int().positive() }),
      },
    },
    async (request) => request.body,
  );
  app.get('/test/fail', async () => {
    throw new Error('secret detail');
  });
}

describe('api errors', () => {
  const db = createDatabase('postgres://user:pass@127.0.0.1:1/unused');
  let app: FastifyInstance | undefined;

  async function start(options: Omit<AppOptions, 'db'> = {}) {
    app = buildApp({ db, ...options });
    addTestRoutes(app);
    await app.ready();
    return app;
  }

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('returns the unified error body with the request id', async () => {
    const server = await start();

    const response = await server.inject({ method: 'GET', url: '/api/v1/unknown' });
    const body = response.json<{ error: Record<string, unknown> }>();

    expect(response.headers['content-type']).toMatch(/^application\/json/);
    expect(body.error).toEqual({
      code: 'NOT_FOUND',
      message: expect.any(String),
      details: {},
      requestId: response.headers['x-request-id'],
    });
  });

  it('sends a server generated request id on every response', async () => {
    const server = await start();

    const response = await server.inject({
      method: 'POST',
      url: '/test/echo',
      payload: { name: 'Ana', seats: 2 },
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['x-request-id']).toMatch(UUID_PATTERN);
  });

  it('ignores a client provided request id', async () => {
    const server = await start();

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/unknown',
      headers: { 'x-request-id': 'abc' },
    });

    expect(response.headers['x-request-id']).toMatch(UUID_PATTERN);
  });

  it('rejects an invalid body with the issue location and path', async () => {
    const server = await start();

    const response = await server.inject({
      method: 'POST',
      url: '/test/echo',
      payload: { name: 'Ana' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
        details: { issues: [{ location: 'body', path: 'seats', message: expect.any(String) }] },
      },
    });
  });

  it('rejects an unknown field in a strict schema', async () => {
    const server = await start();

    const response = await server.inject({
      method: 'POST',
      url: '/test/echo',
      payload: { name: 'Ana', seats: 2, companyId: 'other' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
        details: { issues: [{ location: 'body', path: 'companyId' }] },
      },
    });
  });

  it('rejects malformed json', async () => {
    const server = await start();

    const response = await server.inject({
      method: 'POST',
      url: '/test/echo',
      headers: { 'content-type': 'application/json' },
      payload: '{"name":',
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('returns not found for an unknown route', async () => {
    const server = await start();

    const response = await server.inject({ method: 'GET', url: '/api/v1/unknown' });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('rejects a body larger than 100 KB', async () => {
    const server = await start();

    const response = await server.inject({
      method: 'POST',
      url: '/test/echo',
      payload: { name: 'x'.repeat(101 * 1024), seats: 2 },
    });

    expect(response.statusCode).toBe(413);
    expect(response.json()).toMatchObject({ error: { code: 'PAYLOAD_TOO_LARGE' } });
  });

  it('hides unexpected errors and logs them with the request id', async () => {
    const { lines, logger } = captureLogs();
    const server = await start({ logger });

    const response = await server.inject({ method: 'GET', url: '/test/fail' });
    const requestId = response.headers['x-request-id'];

    expect(response.statusCode).toBe(500);
    expect(response.json()).toMatchObject({ error: { code: 'INTERNAL_ERROR', requestId } });
    expect(response.body).not.toContain('secret detail');
    expect(response.body).not.toMatch(/at .+\.ts:\d+/);
    expect(lines).toContainEqual(
      expect.objectContaining({
        reqId: requestId,
        err: expect.objectContaining({ message: 'secret detail' }),
      }),
    );
  });
});
