import { randomUUID } from 'node:crypto';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from '@fastify/type-provider-zod';
import Fastify, { type FastifyServerOptions } from 'fastify';
import type { Kysely } from 'kysely';
import {
  authRoutes,
  DEFAULT_LOGIN_RATE_LIMIT,
  resolveActiveUser,
} from './modules/auth/auth.routes.js';
import { cancelBookingAsAdmin } from './modules/bookings/application/cancel-booking-as-admin.js';
import { cancelBooking } from './modules/bookings/application/cancel-booking.js';
import { createBooking } from './modules/bookings/application/create-booking.js';
import { createRoomBlock } from './modules/bookings/application/create-room-block.js';
import {
  bookingRoutes,
  DEFAULT_BOOKING_RATE_LIMIT,
} from './modules/bookings/http/booking.routes.js';
import { adminBookingRoutes } from './modules/bookings/http/admin-booking.routes.js';
import { bookingRulesRoutes } from './modules/bookings/http/booking-rules.routes.js';
import { KyselyBookingRepository } from './modules/bookings/infrastructure/kysely-booking-repository.js';
import { companiesRoutes } from './modules/companies/companies.routes.js';
import { KyselyCompanyRepository } from './modules/companies/kysely-company-repository.js';
import { metricsRoutes } from './modules/metrics/metrics.routes.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { roomsRoutes } from './modules/rooms/rooms.routes.js';
import type { AuthMode, BookingRulesConfig } from './shared/config.js';
import type { Database } from './shared/database/schema.js';
import { registerAccessControl } from './shared/http/access-control.js';
import { registerDocs } from './shared/http/docs.js';
import { registerErrorHandling } from './shared/http/error-handler.js';
import {
  DEFAULT_RATE_LIMIT,
  registerSecurity,
  type RateLimitOptions,
} from './shared/http/security.js';
import { registerSession } from './shared/http/session.js';

export const BODY_LIMIT_BYTES = 100 * 1024;

export interface AuthOptions {
  jwtSecret: string;
  mode: AuthMode;
  loginRateLimit?: RateLimitOptions;
}

export interface AppOptions {
  auth: AuthOptions;
  clock?: () => Date;
  bookingRateLimit?: RateLimitOptions;
  bookingRules?: BookingRulesConfig;
  db: Kysely<Database>;
  logger?: FastifyServerOptions['logger'];
  rateLimit?: RateLimitOptions;
}

export function buildApp(options: AppOptions) {
  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: BODY_LIMIT_BYTES,
    genReqId: () => randomUUID(),
    requestIdHeader: false,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  registerErrorHandling(app);

  registerSecurity(app, options.rateLimit ?? DEFAULT_RATE_LIMIT);
  registerSession(app, options.auth.jwtSecret);
  registerAccessControl(app, {
    resolveSessionUser: (userId) => resolveActiveUser(options.db, userId),
  });
  registerDocs(app);
  app.register(healthRoutes, { prefix: '/api/v1', db: options.db });
  app.register(authRoutes, {
    prefix: '/api/v1',
    db: options.db,
    mode: options.auth.mode,
    loginRateLimit: options.auth.loginRateLimit ?? DEFAULT_LOGIN_RATE_LIMIT,
  });
  const clock = options.clock ?? (() => new Date());
  app.register(roomsRoutes, { prefix: '/api/v1', db: options.db, clock });
  const bookingRepository = new KyselyBookingRepository(options.db);
  const bookingRules = options.bookingRules ?? { maxDurationMinutes: null };
  app.register(bookingRoutes, {
    prefix: '/api/v1',
    createBooking: createBooking({
      repository: bookingRepository,
      clock,
      maxDurationMinutes: bookingRules.maxDurationMinutes,
    }),
    cancelBooking: cancelBooking({ repository: bookingRepository, clock }),
    companyBookings: bookingRepository,
    createRateLimit: options.bookingRateLimit ?? DEFAULT_BOOKING_RATE_LIMIT,
  });
  app.register(bookingRulesRoutes, { prefix: '/api/v1', bookingRules });
  app.register(adminBookingRoutes, {
    prefix: '/api/v1/admin',
    adminBookings: bookingRepository,
    cancelBookingAsAdmin: cancelBookingAsAdmin({ repository: bookingRepository, clock }),
    createRoomBlock: createRoomBlock({ repository: bookingRepository, clock }),
  });
  app.register(companiesRoutes, {
    prefix: '/api/v1/admin',
    companies: new KyselyCompanyRepository(options.db),
    clock,
  });
  app.register(metricsRoutes, { prefix: '/api/v1/admin', db: options.db });

  return app;
}
