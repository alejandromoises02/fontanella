import { describe, expect, it } from 'vitest';
import { readConfig } from '../src/shared/config.js';

const DATABASE_URL = 'postgres://user:pass@localhost:5432/fontanella';

describe('readConfig', () => {
  it('applies defaults for optional variables', () => {
    expect(readConfig({ DATABASE_URL })).toEqual({
      databaseUrl: DATABASE_URL,
      host: '127.0.0.1',
      port: 3000,
      logLevel: 'info',
      rateLimit: { max: 100, timeWindow: 60_000 },
    });
  });

  it('reads the provided variables', () => {
    expect(
      readConfig({ DATABASE_URL, HOST: '0.0.0.0', PORT: '8080', LOG_LEVEL: 'debug' }),
    ).toMatchObject({ host: '0.0.0.0', port: 8080, logLevel: 'debug' });
  });

  it('requires DATABASE_URL', () => {
    expect(() => readConfig({})).toThrow(/DATABASE_URL is not set/);
  });

  it('rejects an invalid PORT', () => {
    expect(() => readConfig({ DATABASE_URL, PORT: 'abc' })).toThrow(/PORT/);
  });
});
