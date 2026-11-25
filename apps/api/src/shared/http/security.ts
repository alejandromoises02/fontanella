import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';

export interface RateLimitOptions {
  max: number;
  timeWindow: number;
}

export const DEFAULT_RATE_LIMIT: RateLimitOptions = { max: 100, timeWindow: 60_000 };

export function registerSecurity(app: FastifyInstance, rateLimitOptions: RateLimitOptions): void {
  app.register(helmet, {
    contentSecurityPolicy: { directives: { styleSrc: ["'self'"] } },
  });
  app.register(rateLimit, { global: true, ...rateLimitOptions });
}
