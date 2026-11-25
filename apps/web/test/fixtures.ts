import type { SessionUser } from '@fontanella/shared';
import { http, HttpResponse } from 'msw';

export const adminUser: SessionUser = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Laura Fontanella',
  role: 'admin',
  company: null,
};

export const clientUser: SessionUser = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Ana Gómez',
  role: 'client',
  company: { id: '33333333-3333-4333-8333-333333333333', name: 'Acme' },
};

export const otherClientUser: SessionUser = {
  id: '44444444-4444-4444-8444-444444444444',
  name: 'Bruno Díaz',
  role: 'client',
  company: { id: '55555555-5555-4555-8555-555555555555', name: 'Globex' },
};

export function apiErrorBody(code: string, requestId = 'req-1') {
  return { error: { code, message: 'API message', details: {}, requestId } };
}

export function sessionHandler(user: SessionUser | null) {
  return http.get('/api/v1/auth/me', () =>
    user
      ? HttpResponse.json(user)
      : HttpResponse.json(apiErrorBody('UNAUTHENTICATED'), { status: 401 }),
  );
}

export function demoUsersHandler(users: SessionUser[] = [adminUser, clientUser, otherClientUser]) {
  return http.get('/api/v1/auth/demo-users', () => HttpResponse.json(users));
}
