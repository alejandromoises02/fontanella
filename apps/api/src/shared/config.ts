import { z } from 'zod';
import { readDatabaseUrl } from './database/connection.js';

export const AUTH_MODES = ['demo', 'disabled'] as const;

export type AuthMode = (typeof AUTH_MODES)[number];

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

const envSchema = z.object({
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  JWT_SECRET: z
    .string({ error: 'is required' })
    .min(32, { error: 'must have at least 32 characters' }),
  AUTH_MODE: z.enum(AUTH_MODES).default('disabled'),
  BOOKING_MAX_DURATION_MINUTES: z.coerce
    .number()
    .int()
    .min(0)
    .refine((minutes) => minutes % 30 === 0, { error: 'must be 0 or a multiple of 30' })
    .default(0),
});

export type LogLevel = (typeof LOG_LEVELS)[number];

export interface BookingRulesConfig {
  maxDurationMinutes: number | null;
}

export interface Config {
  databaseUrl: string;
  host: string;
  port: number;
  logLevel: LogLevel;
  rateLimit: { max: number; timeWindow: number };
  auth: { jwtSecret: string; mode: AuthMode };
  bookingRules: BookingRulesConfig;
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databaseUrl = readDatabaseUrl(env);
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration (${problems})`);
  }
  const {
    HOST,
    PORT,
    LOG_LEVEL,
    RATE_LIMIT_MAX,
    JWT_SECRET,
    AUTH_MODE,
    BOOKING_MAX_DURATION_MINUTES,
  } = result.data;
  return {
    databaseUrl,
    host: HOST,
    port: PORT,
    logLevel: LOG_LEVEL,
    rateLimit: { max: RATE_LIMIT_MAX, timeWindow: 60_000 },
    auth: { jwtSecret: JWT_SECRET, mode: AUTH_MODE },
    bookingRules: {
      maxDurationMinutes: BOOKING_MAX_DURATION_MINUTES === 0 ? null : BOOKING_MAX_DURATION_MINUTES,
    },
  };
}
