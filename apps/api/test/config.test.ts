import { describe, expect, it } from 'vitest';
import { readConfig } from '../src/shared/config.js';

const DATABASE_URL = 'postgres://user:pass@localhost:5432/fontanella';
const JWT_SECRET = 'a-test-secret-that-is-at-least-32-chars';
const REQUIRED = { DATABASE_URL, JWT_SECRET };

describe('readConfig', () => {
  it('applies defaults for optional variables', () => {
    expect(readConfig(REQUIRED)).toEqual({
      databaseUrl: DATABASE_URL,
      host: '127.0.0.1',
      port: 3000,
      logLevel: 'info',
      rateLimit: { max: 100, timeWindow: 60_000 },
      auth: { jwtSecret: JWT_SECRET, mode: 'disabled' },
      bookingRules: { maxDurationMinutes: null },
    });
  });

  it('reads the provided variables', () => {
    expect(
      readConfig({
        ...REQUIRED,
        HOST: '0.0.0.0',
        PORT: '8080',
        LOG_LEVEL: 'debug',
        AUTH_MODE: 'demo',
      }),
    ).toMatchObject({ host: '0.0.0.0', port: 8080, logLevel: 'debug', auth: { mode: 'demo' } });
  });

  it('requires DATABASE_URL', () => {
    expect(() => readConfig({ JWT_SECRET })).toThrow(/DATABASE_URL is not set/);
  });

  it('rejects an invalid PORT', () => {
    expect(() => readConfig({ ...REQUIRED, PORT: 'abc' })).toThrow(/PORT/);
  });

  it('requires JWT_SECRET', () => {
    expect(() => readConfig({ DATABASE_URL })).toThrow(/JWT_SECRET/);
  });

  it('rejects a JWT_SECRET shorter than 32 characters', () => {
    expect(() => readConfig({ DATABASE_URL, JWT_SECRET: 'short-secret' })).toThrow(/JWT_SECRET/);
  });

  it('rejects an unknown AUTH_MODE', () => {
    expect(() => readConfig({ ...REQUIRED, AUTH_MODE: 'open' })).toThrow(/AUTH_MODE/);
  });

  it('treats BOOKING_MAX_DURATION_MINUTES=0 as no maximum', () => {
    expect(readConfig({ ...REQUIRED, BOOKING_MAX_DURATION_MINUTES: '0' }).bookingRules).toEqual({
      maxDurationMinutes: null,
    });
  });

  it('reads a booking maximum in minutes', () => {
    expect(readConfig({ ...REQUIRED, BOOKING_MAX_DURATION_MINUTES: '240' }).bookingRules).toEqual({
      maxDurationMinutes: 240,
    });
  });

  it.each(['45', '-30', 'eight'])('rejects BOOKING_MAX_DURATION_MINUTES=%s', (value) => {
    expect(() => readConfig({ ...REQUIRED, BOOKING_MAX_DURATION_MINUTES: value })).toThrow(
      /BOOKING_MAX_DURATION_MINUTES/,
    );
  });
});
