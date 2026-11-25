import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { useTestDatabase } from '../database.js';
import {
  insertBooking,
  insertCompany,
  insertFacility,
  insertRoom,
  insertUser,
} from '../fixtures.js';
import { buildTestApp, TEST_NOW } from './app.js';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

function at(date: string, time: string) {
  return new Date(`${date}T${time}:00-03:00`);
}

describe('admin companies', () => {
  const getDb = useTestDatabase();
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function login(server: FastifyInstance, userId: string) {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { userId },
    });
    return response.cookies.find((cookie) => cookie.name === 'session')?.value ?? '';
  }

  async function setup() {
    const server = buildTestApp({ db: getDb() });
    app = server;
    const facility = await insertFacility(getDb(), { name: 'Downtown' });
    const room = await insertRoom(getDb(), { facility_id: facility.id, name: 'Focus' });
    const atlas = await insertCompany(getDb(), { name: 'Atlas Consulting' });
    const client = await insertUser(getDb(), {
      role: 'client',
      company_id: atlas.id,
      name: 'Ana',
      email: 'ana@example.com',
    });
    const admin = await insertUser(getDb(), {
      role: 'admin',
      company_id: null,
      name: 'Admin',
      email: 'admin@example.com',
    });
    return {
      server,
      room,
      atlas,
      client,
      adminSession: await login(server, admin.id),
      clientSession: await login(server, client.id),
    };
  }

  function call(
    server: FastifyInstance,
    session: string,
    method: 'GET' | 'POST' | 'DELETE',
    url: string,
    payload?: object,
  ) {
    return server.inject({
      method,
      url: `/api/v1/admin/companies${url}`,
      cookies: { session },
      ...(payload ? { payload } : {}),
    });
  }

  function bookAs(server: FastifyInstance, session: string, roomId: string, date: string) {
    return server.inject({
      method: 'POST',
      url: '/api/v1/bookings',
      cookies: { session },
      payload: {
        roomId,
        startsAt: at(date, '10:00').toISOString(),
        endsAt: at(date, '11:00').toISOString(),
      },
    });
  }

  it('lists active companies ordered by name', async () => {
    const { server, atlas, adminSession } = await setup();
    const beta = await insertCompany(getDb(), { name: 'Beta' });
    await insertCompany(getDb(), { name: 'Gone', deleted_at: TEST_NOW });

    const response = await call(server, adminSession, 'GET', '');

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      items: [
        { id: atlas.id, name: 'Atlas Consulting', createdAt: atlas.created_at.toISOString() },
        { id: beta.id, name: 'Beta', createdAt: beta.created_at.toISOString() },
      ],
    });
  });

  it.each([
    ['GET', ''],
    ['POST', ''],
    ['GET', `/${MISSING_ID}/deletion-preview`],
    ['DELETE', `/${MISSING_ID}`],
  ] as const)('forbids %s %s to clients', async (method, url) => {
    const { server, clientSession } = await setup();

    const response = await call(
      server,
      clientSession,
      method,
      url,
      method === 'POST' ? { name: 'X' } : undefined,
    );

    expect(response.statusCode).toBe(403);
  });

  it('creates a company with a trimmed name', async () => {
    const { server, adminSession } = await setup();

    const response = await call(server, adminSession, 'POST', '', { name: '  Nimbus Labs  ' });
    const list = await call(server, adminSession, 'GET', '');

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      id: expect.any(String),
      name: 'Nimbus Labs',
      createdAt: expect.any(String),
    });
    expect(list.json().items.map((item: { name: string }) => item.name)).toContain('Nimbus Labs');
  });

  it('rejects a name used by an active company', async () => {
    const { server, adminSession } = await setup();

    const response = await call(server, adminSession, 'POST', '', { name: 'atlas consulting' });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: 'COMPANY_NAME_TAKEN' } });
  });

  it('accepts the name of a deleted company', async () => {
    const { server, adminSession } = await setup();
    await insertCompany(getDb(), { name: 'Acme', deleted_at: TEST_NOW });

    const response = await call(server, adminSession, 'POST', '', { name: 'Acme' });

    expect(response.statusCode).toBe(201);
  });

  it.each([
    ['a blank name', '   '],
    ['a name longer than 100 characters', 'x'.repeat(101)],
  ])('rejects %s', async (_label, name) => {
    const { server, adminSession } = await setup();

    const response = await call(server, adminSession, 'POST', '', { name });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('lets the new company log in and book', async () => {
    const { server, room, adminSession } = await setup();
    const created = await call(server, adminSession, 'POST', '', { name: 'Nimbus Labs' });

    const demoUsers = await server.inject({ method: 'GET', url: '/api/v1/auth/demo-users' });
    const nimbusUser = demoUsers
      .json<{ id: string; role: string; company: { name: string } | null }[]>()
      .find((user) => user.company?.name === 'Nimbus Labs');
    const session = await login(server, nimbusUser?.id ?? '');
    const booking = await bookAs(server, session, room.id, '2026-12-01');

    expect(created.statusCode).toBe(201);
    expect(nimbusUser).toMatchObject({ role: 'client', company: { id: created.json().id } });
    expect(booking.statusCode).toBe(201);
  });

  it('previews the future bookings that would be cancelled', async () => {
    const { server, room, atlas, client, adminSession, clientSession } = await setup();
    const first = await bookAs(server, clientSession, room.id, '2026-12-01');
    const second = await bookAs(server, clientSession, room.id, '2026-12-02');
    await insertBooking(getDb(), {
      room_id: room.id,
      company_id: atlas.id,
      created_by_user_id: client.id,
      starts_at: at('2026-11-27', '10:00'),
      ends_at: at('2026-11-27', '11:00'),
    });

    const response = await call(server, adminSession, 'GET', `/${atlas.id}/deletion-preview`);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      company: { id: atlas.id, name: 'Atlas Consulting' },
      count: 2,
      bookings: [first, second].map((booking) => ({
        id: booking.json().id,
        room: { id: room.id, name: 'Focus' },
        startsAt: booking.json().startsAt,
        endsAt: booking.json().endsAt,
      })),
    });
  });

  it.each([
    ['a missing company', 'missing'],
    ['a deleted company', 'deleted'],
  ])('answers 404 to the preview of %s', async (_label, kind) => {
    const { server, adminSession } = await setup();
    const gone = await insertCompany(getDb(), { name: 'Gone', deleted_at: TEST_NOW });

    const response = await call(
      server,
      adminSession,
      'GET',
      `/${kind === 'missing' ? MISSING_ID : gone.id}/deletion-preview`,
    );

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'COMPANY_NOT_FOUND' } });
  });

  it('deletes a company, cancels its future bookings and frees the slots', async () => {
    const { server, room, atlas, client, adminSession } = await setup();
    const future = await insertBooking(getDb(), {
      room_id: room.id,
      company_id: atlas.id,
      created_by_user_id: client.id,
      starts_at: at('2026-12-01', '10:00'),
      ends_at: at('2026-12-01', '11:00'),
    });
    const past = await insertBooking(getDb(), {
      room_id: room.id,
      company_id: atlas.id,
      created_by_user_id: client.id,
      starts_at: at('2026-11-27', '10:00'),
      ends_at: at('2026-11-27', '11:00'),
    });

    const response = await call(server, adminSession, 'DELETE', `/${atlas.id}`);
    const records = await server.inject({
      method: 'GET',
      url: `/api/v1/admin/bookings?companyId=${atlas.id}&from=2026-11-27&to=2026-12-01`,
      cookies: { session: adminSession },
    });
    const other = await insertCompany(getDb(), { name: 'Other' });
    const otherUser = await insertUser(getDb(), {
      role: 'client',
      company_id: other.id,
      email: 'other@example.com',
    });
    const rebooking = await bookAs(
      server,
      await login(server, otherUser.id),
      room.id,
      '2026-12-01',
    );
    const items = records.json<{
      items: { id: string; status: string; company: object; cancellation: object | null }[];
    }>().items;

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      id: atlas.id,
      name: 'Atlas Consulting',
      deletedAt: TEST_NOW.toISOString(),
      cancelledBookings: 1,
    });
    expect(items.find((item) => item.id === future.id)).toMatchObject({
      status: 'cancelled',
      company: { id: atlas.id, name: 'Atlas Consulting' },
      cancellation: { cancelledBy: { name: 'Admin', role: 'admin' }, reason: 'Baja del cliente' },
    });
    expect(items.find((item) => item.id === past.id)).toMatchObject({ status: 'confirmed' });
    expect(rebooking.statusCode).toBe(201);
  });

  it('cancels a booking created after the preview', async () => {
    const { server, room, atlas, adminSession, clientSession } = await setup();
    await bookAs(server, clientSession, room.id, '2026-12-01');
    const preview = await call(server, adminSession, 'GET', `/${atlas.id}/deletion-preview`);
    await bookAs(server, clientSession, room.id, '2026-12-02');

    const response = await call(server, adminSession, 'DELETE', `/${atlas.id}`);
    const confirmed = await getDb()
      .selectFrom('bookings')
      .select('id')
      .where('company_id', '=', atlas.id)
      .where('status', '=', 'confirmed')
      .execute();

    expect(preview.json()).toMatchObject({ count: 1 });
    expect(response.json()).toMatchObject({ cancelledBookings: 2 });
    expect(confirmed).toEqual([]);
  });

  it('logs out the company users and hides them from the login', async () => {
    const { server, atlas, client, adminSession, clientSession } = await setup();

    await call(server, adminSession, 'DELETE', `/${atlas.id}`);
    const me = await server.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      cookies: { session: clientSession },
    });
    const demoUsers = await server.inject({ method: 'GET', url: '/api/v1/auth/demo-users' });

    expect(me.statusCode).toBe(401);
    expect(me.json()).toMatchObject({ error: { code: 'COMPANY_INACTIVE' } });
    expect(demoUsers.json<{ id: string }[]>().map((user) => user.id)).not.toContain(client.id);
  });

  it.each([
    ['a missing company', 'missing'],
    ['an already deleted company', 'deleted'],
  ])('answers 404 to the deletion of %s', async (_label, kind) => {
    const { server, atlas, adminSession } = await setup();
    if (kind === 'deleted') {
      await call(server, adminSession, 'DELETE', `/${atlas.id}`);
    }

    const response = await call(
      server,
      adminSession,
      'DELETE',
      `/${kind === 'missing' ? MISSING_ID : atlas.id}`,
    );

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'COMPANY_NOT_FOUND' } });
  });
});
