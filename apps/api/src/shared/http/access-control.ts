import { ERROR_CODES, type SessionUser } from '@fontanella/shared';
import type { FastifyInstance } from 'fastify';
import { AppError } from './api-error.js';
import { DOCS_PREFIX } from './docs.js';

export const ACCESS_LEVELS = ['public', 'authenticated', 'client', 'admin'] as const;

export type AccessLevel = (typeof ACCESS_LEVELS)[number];

declare module 'fastify' {
  interface FastifyContextConfig {
    access?: AccessLevel;
  }
  interface FastifyRequest {
    sessionUser: SessionUser;
  }
}

export interface AccessControlOptions {
  resolveSessionUser: (userId: string) => Promise<SessionUser>;
}

function isAccessLevel(value: unknown): value is AccessLevel {
  return ACCESS_LEVELS.includes(value as AccessLevel);
}

export function registerAccessControl(
  app: FastifyInstance,
  { resolveSessionUser }: AccessControlOptions,
): void {
  app.decorateRequest('sessionUser', null as unknown as SessionUser);

  app.addHook('onRoute', (route) => {
    if (isAccessLevel(route.config?.access)) {
      return;
    }
    if (route.url.startsWith(DOCS_PREFIX)) {
      route.config = { ...route.config, access: 'public' };
      return;
    }
    const methods = [route.method].flat().join(',');
    throw new Error(`Route ${methods} ${route.url} must declare config.access`);
  });

  app.addHook('onRequest', async (request) => {
    const access = request.routeOptions.config.access;
    if (access === undefined || access === 'public') {
      return;
    }
    await request.jwtVerify();
    request.sessionUser = await resolveSessionUser(request.user.sub);
    if (access === 'admin' && request.sessionUser.role !== 'admin') {
      throw new AppError(403, ERROR_CODES.FORBIDDEN, 'Administrator access required');
    }
    if (access === 'client' && request.sessionUser.role !== 'client') {
      throw new AppError(403, ERROR_CODES.FORBIDDEN, 'Client access required');
    }
  });
}
