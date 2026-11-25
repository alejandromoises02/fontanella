import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { createLoggerOptions } from '../../src/shared/http/logger.js';
import { buildTestApp } from './app.js';

describe('request logs', () => {
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('redacts cookies and authorization headers', async () => {
    const output: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _encoding, callback) {
        output.push(chunk.toString());
        callback();
      },
    });
    app = buildTestApp({ logger: { ...createLoggerOptions('info'), stream } });
    app.get('/test/cookie', { config: { access: 'public' } }, async (_request, reply) =>
      reply.header('set-cookie', 'session=response-token').send({ ok: true }),
    );

    await app.inject({
      method: 'GET',
      url: '/test/cookie',
      headers: { cookie: 'session=secret-token', authorization: 'Bearer secret-bearer' },
    });

    const logs = output.join('');
    expect(logs).toContain('/test/cookie');
    expect(logs).not.toContain('secret-token');
    expect(logs).not.toContain('secret-bearer');
    expect(logs).not.toContain('response-token');
    expect(logs).toContain('[Redacted]');
  });
});
