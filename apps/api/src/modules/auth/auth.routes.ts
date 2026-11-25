import {
  ERROR_CODES,
  errorResponseSchema,
  loginRequestSchema,
  sessionUserSchema,
  type SessionUser,
} from '@fontanella/shared';
import type { FastifyPluginAsyncZod } from '@fastify/type-provider-zod';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { AuthMode } from '../../shared/config.js';
import type { Database } from '../../shared/database/schema.js';
import { AppError } from '../../shared/http/api-error.js';
import type { RateLimitOptions } from '../../shared/http/security.js';
import { authenticate } from '../../shared/http/authenticate.js';
import { endSession, startSession } from '../../shared/http/session.js';
import { findDemoUsers, findUserWithCompany } from './auth.queries.js';

export const DEFAULT_LOGIN_RATE_LIMIT: RateLimitOptions = { max: 10, timeWindow: 60_000 };

export interface AuthRoutesOptions {
  db: Kysely<Database>;
  mode: AuthMode;
  loginRateLimit: RateLimitOptions;
}

export async function resolveActiveUser(
  db: Kysely<Database>,
  userId: string,
): Promise<SessionUser> {
  const user = await findUserWithCompany(db, userId);
  if (!user) {
    throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Authentication required');
  }
  if (!user.companyActive) {
    throw new AppError(401, ERROR_CODES.COMPANY_INACTIVE, 'The company is no longer active');
  }
  const { companyActive: _companyActive, ...sessionUser } = user;
  return sessionUser;
}

export const authRoutes: FastifyPluginAsyncZod<AuthRoutesOptions> = async (
  app,
  { db, mode, loginRateLimit },
) => {
  app.get(
    '/auth/me',
    {
      preHandler: authenticate,
      schema: {
        summary: 'Current session user',
        response: { 200: sessionUserSchema, 401: errorResponseSchema },
      },
    },
    async (request) => resolveActiveUser(db, request.user.sub),
  );

  app.post(
    '/auth/logout',
    {
      preHandler: authenticate,
      schema: {
        summary: 'End the current session',
        response: { 204: z.null(), 401: errorResponseSchema },
      },
    },
    async (_request, reply) => {
      endSession(reply);
      return reply.status(204).send(null);
    },
  );

  if (mode !== 'demo') {
    return;
  }

  app.get(
    '/auth/demo-users',
    {
      schema: {
        summary: 'Users available for the demo login',
        response: { 200: z.array(sessionUserSchema) },
      },
    },
    async () => findDemoUsers(db),
  );

  app.post(
    '/auth/login',
    {
      config: { rateLimit: loginRateLimit },
      schema: {
        summary: 'Start a demo session as the given user',
        body: loginRequestSchema,
        response: { 200: sessionUserSchema, 401: errorResponseSchema },
      },
    },
    async (request, reply) => {
      const user = await resolveActiveUser(db, request.body.userId);
      await startSession(reply, {
        sub: user.id,
        companyId: user.company?.id ?? null,
        role: user.role,
      });
      return user;
    },
  );
};
