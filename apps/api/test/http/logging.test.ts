import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createDatabase } from '../../src/shared/database/connection.js';
import { createLoggerOptions } from '../../src/shared/http/logger.js';

describe('request logs', () => {
  let app: FastifyInstance | undefined;
  const db = createDatabase('postgres://user:pass@127.0.0.1:1/unused');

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
    app = buildApp({ db, logger: { ...createLoggerOptions('info'), stream } });
    app.get('/test/cookie', async (_request, reply) =>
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
