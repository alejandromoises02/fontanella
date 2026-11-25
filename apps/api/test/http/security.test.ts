import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { useTestDatabase } from '../database.js';

describe('api protection', () => {
  const getDb = useTestDatabase();
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('sends security headers', async () => {
    app = buildApp({ db: getDb() });

    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });

    expect(response.headers['content-security-policy']).toEqual(expect.any(String));
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toEqual(expect.any(String));
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('serves requests within the rate limit', async () => {
    app = buildApp({ db: getDb(), rateLimit: { max: 2, timeWindow: 60_000 } });

    const responses = [
      await app.inject({ method: 'GET', url: '/api/v1/health' }),
      await app.inject({ method: 'GET', url: '/api/v1/health' }),
    ];

    expect(responses.map((response) => response.statusCode)).toEqual([200, 200]);
  });

  it('rejects requests over the rate limit with the unified error', async () => {
    app = buildApp({ db: getDb(), rateLimit: { max: 2, timeWindow: 60_000 } });
    await app.inject({ method: 'GET', url: '/api/v1/health' });
    await app.inject({ method: 'GET', url: '/api/v1/health' });

    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });

    expect(response.statusCode).toBe(429);
    expect(response.headers['retry-after']).toEqual(expect.any(String));
    expect(response.json()).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: expect.any(String),
        details: {},
        requestId: response.headers['x-request-id'],
      },
    });
  });
});
