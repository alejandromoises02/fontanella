import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import type { FastifyInstance, FastifyReply } from 'fastify';

export const SESSION_COOKIE = 'session';
export const SESSION_TTL_SECONDS = 8 * 60 * 60;

export interface SessionClaims {
  sub: string;
  companyId: string | null;
  role: 'client' | 'admin';
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: SessionClaims;
    user: SessionClaims;
  }
}

export function registerSession(app: FastifyInstance, jwtSecret: string): void {
  app.register(cookie);
  app.register(jwt, {
    secret: jwtSecret,
    sign: { algorithm: 'HS256', expiresIn: SESSION_TTL_SECONDS * 1000 },
    verify: {
      algorithms: ['HS256'],
      extractToken: (request) => request.cookies[SESSION_COOKIE],
    },
  });
}

export async function startSession(reply: FastifyReply, claims: SessionClaims): Promise<void> {
  const token = await reply.jwtSign(claims);
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function endSession(reply: FastifyReply): void {
  reply.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
  });
}
