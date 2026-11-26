import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import type { AppOptions } from '../../src/app.js';
import { useTestDatabase } from '../database.js';
import { insertCompany, insertFacility, insertRoom, insertUser } from '../fixtures.js';
import { buildTestApp } from './app.js';

const MISSING_ROOM_ID = '00000000-0000-4000-8000-000000000000';

function slot(start: string, end: string, date = '2026-12-01') {
  return { startsAt: `${date}T${start}:00-03:00`, endsAt: `${date}T${end}:00-03:00` };
}

describe('POST /api/v1/bookings', () => {
  const getDb = useTestDatabase();
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  function start(overrides: Partial<AppOptions> = {}) {
    app = buildTestApp({ db: getDb(), ...overrides });
    return app;
  }

  async function insertRoomForTest() {
    const facility = await insertFacility(getDb());
    return insertRoom(getDb(), { facility_id: facility.id });
  }

  async function loginAsNewClient(server: FastifyInstance, name: string) {
    const company = await insertCompany(getDb(), { name });
    const user = await insertUser(getDb(), {
      role: 'client',
      company_id: company.id,
      email: `${name.toLowerCase().replaceAll(' ', '-')}@example.com`,
    });
    const login = await server.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { userId: user.id },
    });
    const session = login.cookies.find((cookie) => cookie.name === 'session')?.value ?? '';
    return { company, user, session };
  }

  function postBooking(server: FastifyInstance, session: string, payload: object) {
    return server.inject({
      method: 'POST',
      url: '/api/v1/bookings',
      cookies: { session },
      payload,
    });
  }

  it('creates a confirmed booking', async () => {
    const server = start();
    const room = await insertRoomForTest();
    const { session } = await loginAsNewClient(server, 'Acme');

    const response = await postBooking(server, session, {
      roomId: room.id,
      ...slot('10:00', '11:00'),
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      id: expect.any(String),
      roomId: room.id,
      startsAt: '2026-12-01T13:00:00.000Z',
      endsAt: '2026-12-01T14:00:00.000Z',
      status: 'confirmed',
      createdAt: expect.any(String),
    });
  });

  it('accepts a full business day without a configured maximum', async () => {
    const server = start();
    const room = await insertRoomForTest();
    const { session } = await loginAsNewClient(server, 'Acme');

    const response = await postBooking(server, session, {
      roomId: room.id,
      ...slot('08:00', '20:00'),
    });

    expect(response.statusCode).toBe(201);
  });

  it('rejects a booking longer than the configured maximum', async () => {
    const server = start({ bookingRules: { maxDurationMinutes: 240 } });
    const room = await insertRoomForTest();
    const { session } = await loginAsNewClient(server, 'Acme');

    const response = await postBooking(server, session, {
      roomId: room.id,
      ...slot('10:00', '14:30'),
    });

    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe('INVALID_DURATION');
  });

  it('requires a time zone in the dates', async () => {
    const server = start();
    const room = await insertRoomForTest();
    const { session } = await loginAsNewClient(server, 'Acme');

    const response = await postBooking(server, session, {
      roomId: room.id,
      startsAt: '2026-12-01T10:00:00',
      endsAt: '2026-12-01T11:00:00',
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('stores the session company and creator', async () => {
    const server = start();
    const room = await insertRoomForTest();
    const { company, user, session } = await loginAsNewClient(server, 'Acme');

    const response = await postBooking(server, session, {
      roomId: room.id,
      ...slot('10:00', '11:00'),
    });
    const row = await getDb()
      .selectFrom('bookings')
      .select(['company_id', 'created_by_user_id'])
      .where('id', '=', response.json<{ id: string }>().id)
      .executeTakeFirstOrThrow();

    expect(row).toEqual({ company_id: company.id, created_by_user_id: user.id });
  });

  it('rejects a company id in the body', async () => {
    const server = start();
    const room = await insertRoomForTest();
    const { session } = await loginAsNewClient(server, 'Acme');
    const other = await insertCompany(getDb(), { name: 'Other' });

    const response = await postBooking(server, session, {
      roomId: room.id,
      companyId: other.id,
      ...slot('10:00', '11:00'),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    expect(await getDb().selectFrom('bookings').select('id').execute()).toHaveLength(0);
  });

  it.each([
    ['a time outside a slot', slot('10:15', '11:00'), 'INVALID_TIME_SLOT'],
    ['a booking in the past', slot('08:00', '08:30', '2026-11-30'), 'BOOKING_IN_PAST'],
  ])('rejects %s', async (_label, schedule, code) => {
    const server = start();
    const room = await insertRoomForTest();
    const { session } = await loginAsNewClient(server, 'Acme');

    const response = await postBooking(server, session, { roomId: room.id, ...schedule });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({ error: { code } });
  });

  it('rejects an occupied slot without revealing the existing booking', async () => {
    const server = start();
    const room = await insertRoomForTest();
    const first = await loginAsNewClient(server, 'First');
    const second = await loginAsNewClient(server, 'Second');
    const existing = await postBooking(server, first.session, {
      roomId: room.id,
      ...slot('10:00', '11:00'),
    });

    const response = await postBooking(server, second.session, {
      roomId: room.id,
      ...slot('10:30', '11:30'),
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: 'ROOM_NOT_AVAILABLE' } });
    expect(response.body).not.toContain(existing.json<{ id: string }>().id);
    expect(response.body).not.toContain(first.company.id);
  });

  it('rejects a room that does not exist', async () => {
    const server = start();
    const { session } = await loginAsNewClient(server, 'Acme');

    const response = await postBooking(server, session, {
      roomId: MISSING_ROOM_ID,
      ...slot('10:00', '11:00'),
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'ROOM_NOT_FOUND' } });
  });

  it('accepts exactly one of ten simultaneous requests for the same slot', async () => {
    const server = start({
      auth: {
        jwtSecret: 'test-only-secret-with-at-least-32-characters',
        mode: 'demo',
        loginRateLimit: { max: 100, timeWindow: 60_000 },
      },
    });
    const room = await insertRoomForTest();
    const sessions = [];
    for (let index = 1; index <= 10; index += 1) {
      sessions.push((await loginAsNewClient(server, `Company ${index}`)).session);
    }

    const responses = await Promise.all(
      sessions.map((session) =>
        postBooking(server, session, { roomId: room.id, ...slot('10:00', '11:00') }),
      ),
    );
    const statuses = responses.map((response) => response.statusCode);
    const stored = await getDb()
      .selectFrom('bookings')
      .select('id')
      .where('room_id', '=', room.id)
      .where('status', '=', 'confirmed')
      .execute();

    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(9);
    expect(
      responses
        .filter((response) => response.statusCode === 409)
        .every(
          (response) =>
            response.json<{ error: { code: string } }>().error.code === 'ROOM_NOT_AVAILABLE',
        ),
    ).toBe(true);
    expect(stored).toHaveLength(1);
  });

  it('limits booking creation', async () => {
    const server = start({ bookingRateLimit: { max: 2, timeWindow: 60_000 } });
    const room = await insertRoomForTest();
    const { session } = await loginAsNewClient(server, 'Acme');
    await postBooking(server, session, { roomId: room.id, ...slot('10:00', '11:00') });
    await postBooking(server, session, { roomId: room.id, ...slot('11:00', '12:00') });

    const response = await postBooking(server, session, {
      roomId: room.id,
      ...slot('12:00', '13:00'),
    });

    expect(response.statusCode).toBe(429);
    expect(response.json()).toMatchObject({ error: { code: 'RATE_LIMITED' } });
  });
});
