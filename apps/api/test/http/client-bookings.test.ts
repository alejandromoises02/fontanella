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

interface BookingBody {
  id: string;
  status: string;
  cancellation: { cancelledBy: string; reason: string | null } | null;
}

describe('client bookings', () => {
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
    const companyA = await insertCompany(getDb(), { name: 'A' });
    const companyB = await insertCompany(getDb(), { name: 'B' });
    const userA = await insertUser(getDb(), {
      role: 'client',
      company_id: companyA.id,
      email: 'a@example.com',
    });
    const userB = await insertUser(getDb(), {
      role: 'client',
      company_id: companyB.id,
      email: 'b@example.com',
    });
    const admin = await insertUser(getDb(), {
      role: 'admin',
      company_id: null,
      email: 'admin@example.com',
    });
    const book = (companyId: string, userId: string, date: string, start: string, end: string) =>
      insertBooking(getDb(), {
        room_id: room.id,
        company_id: companyId,
        created_by_user_id: userId,
        starts_at: at(date, start),
        ends_at: at(date, end),
      });
    const sessionA = await login(server, userA.id);
    return { server, room, facility, companyA, companyB, userA, userB, admin, book, sessionA };
  }

  function get(server: FastifyInstance, session: string, url: string) {
    return server.inject({ method: 'GET', url, cookies: { session } });
  }

  function cancel(server: FastifyInstance, session: string, id: string) {
    return server.inject({
      method: 'POST',
      url: `/api/v1/bookings/${id}/cancel`,
      cookies: { session },
    });
  }

  describe('GET /bookings', () => {
    it('lists only the session company bookings', async () => {
      const { server, companyA, companyB, userA, userB, book, sessionA } = await setup();
      await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');
      await book(companyA.id, userA.id, '2026-12-02', '10:00', '11:00');
      const foreign = await book(companyB.id, userB.id, '2026-12-01', '12:00', '13:00');

      const response = await get(server, sessionA, '/api/v1/bookings');
      const body = response.json<{
        items: BookingBody[];
        total: number;
        page: number;
        pageSize: number;
      }>();

      expect(response.statusCode).toBe(200);
      expect(body).toMatchObject({ total: 2, page: 1, pageSize: 20 });
      expect(body.items.map((item) => item.id)).not.toContain(foreign.id);
    });

    it('filters by status and dates', async () => {
      const { server, companyA, userA, book, sessionA } = await setup();
      const target = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');
      await book(companyA.id, userA.id, '2026-12-01', '12:00', '13:00');
      await book(companyA.id, userA.id, '2026-12-02', '10:00', '11:00');
      await cancel(server, sessionA, target.id);

      const body = (
        await get(
          server,
          sessionA,
          '/api/v1/bookings?status=cancelled&from=2026-12-01&to=2026-12-01',
        )
      ).json<{ items: BookingBody[]; total: number }>();

      expect(body.total).toBe(1);
      expect(body.items[0]?.id).toBe(target.id);
    });

    it('paginates', async () => {
      const { server, companyA, userA, book, sessionA } = await setup();
      await book(companyA.id, userA.id, '2026-12-01', '08:00', '09:00');
      await book(companyA.id, userA.id, '2026-12-01', '09:00', '10:00');
      await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');

      const body = (await get(server, sessionA, '/api/v1/bookings?page=2&pageSize=2')).json<{
        items: BookingBody[];
        page: number;
        pageSize: number;
        total: number;
      }>();

      expect(body).toMatchObject({ page: 2, pageSize: 2, total: 3 });
      expect(body.items).toHaveLength(1);
    });

    it('orders by start ascending by default and descending with order=desc', async () => {
      const { server, companyA, userA, book, sessionA } = await setup();
      const first = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');
      const third = await book(companyA.id, userA.id, '2026-12-03', '10:00', '11:00');
      const second = await book(companyA.id, userA.id, '2026-12-02', '10:00', '11:00');

      const ascending = (await get(server, sessionA, '/api/v1/bookings')).json<{
        items: BookingBody[];
      }>();
      const descending = (await get(server, sessionA, '/api/v1/bookings?order=desc')).json<{
        items: BookingBody[];
      }>();

      expect(ascending.items.map((item) => item.id)).toEqual([first.id, second.id, third.id]);
      expect(descending.items.map((item) => item.id)).toEqual([third.id, second.id, first.id]);
    });

    it.each([
      ['a page size over 100', 'pageSize=101'],
      ['from after to', 'from=2026-12-02&to=2026-12-01'],
      ['a range over 366 days', 'from=2026-01-01&to=2027-01-03'],
      ['an unknown order', 'order=random'],
      ['an unknown parameter', 'companyId=00000000-0000-4000-8000-000000000000'],
    ])('rejects %s', async (_label, query) => {
      const { server, sessionA } = await setup();

      const response = await get(server, sessionA, `/api/v1/bookings?${query}`);

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    });

    it('forbids the admin', async () => {
      const { server, admin } = await setup();
      const session = await login(server, admin.id);

      const response = await get(server, session, '/api/v1/bookings');

      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ error: { code: 'FORBIDDEN' } });
    });
  });

  describe('GET /bookings/:id', () => {
    it('returns a booking of the company with its room and facility', async () => {
      const { server, room, facility, companyA, userA, book, sessionA } = await setup();
      const booking = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');

      const response = await get(server, sessionA, `/api/v1/bookings/${booking.id}`);

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        id: booking.id,
        room: { id: room.id, name: 'Focus' },
        facility: { id: facility.id, name: 'Downtown' },
        startsAt: '2026-12-01T13:00:00.000Z',
        endsAt: '2026-12-01T14:00:00.000Z',
        status: 'confirmed',
        createdAt: expect.any(String),
        cancellation: null,
      });
    });

    it.each(['another company', 'a missing booking'])('answers not found for %s', async (label) => {
      const { server, companyB, userB, book, sessionA } = await setup();
      const foreign = await book(companyB.id, userB.id, '2026-12-01', '10:00', '11:00');
      const id = label === 'another company' ? foreign.id : MISSING_ID;

      const response = await get(server, sessionA, `/api/v1/bookings/${id}`);

      expect(response.statusCode).toBe(404);
      expect(response.json()).toMatchObject({ error: { code: 'BOOKING_NOT_FOUND' } });
    });

    it('shows a cancellation made by the admin with its reason', async () => {
      const { server, companyA, userA, admin, book, sessionA } = await setup();
      const booking = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');
      await getDb()
        .updateTable('bookings')
        .set({
          status: 'cancelled',
          cancelled_at: TEST_NOW,
          cancelled_by_user_id: admin.id,
          cancellation_reason: 'Mantenimiento de urgencia',
        })
        .where('id', '=', booking.id)
        .execute();

      const body = (
        await get(server, sessionA, `/api/v1/bookings/${booking.id}`)
      ).json<BookingBody>();

      expect(body.cancellation).toMatchObject({
        cancelledBy: 'admin',
        reason: 'Mantenimiento de urgencia',
      });
    });
  });

  describe('POST /bookings/:id/cancel', () => {
    it('cancels a future booking and frees the slot', async () => {
      const { server, room, companyA, userA, book, sessionA } = await setup();
      const booking = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');

      const response = await cancel(server, sessionA, booking.id);
      const rebook = await server.inject({
        method: 'POST',
        url: '/api/v1/bookings',
        cookies: { session: sessionA },
        payload: {
          roomId: room.id,
          startsAt: '2026-12-01T10:00:00-03:00',
          endsAt: '2026-12-01T11:00:00-03:00',
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json<BookingBody>()).toMatchObject({
        status: 'cancelled',
        cancellation: { cancelledBy: 'company', reason: null },
      });
      expect(rebook.statusCode).toBe(201);
    });

    it('answers not found for another company and keeps its booking', async () => {
      const { server, companyB, userB, book, sessionA } = await setup();
      const foreign = await book(companyB.id, userB.id, '2026-12-01', '10:00', '11:00');

      const response = await cancel(server, sessionA, foreign.id);
      const row = await getDb()
        .selectFrom('bookings')
        .select('status')
        .where('id', '=', foreign.id)
        .executeTakeFirstOrThrow();

      expect(response.statusCode).toBe(404);
      expect(response.json()).toMatchObject({ error: { code: 'BOOKING_NOT_FOUND' } });
      expect(row.status).toBe('confirmed');
    });

    it('rejects a booking that was already cancelled', async () => {
      const { server, companyA, userA, book, sessionA } = await setup();
      const booking = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');
      await cancel(server, sessionA, booking.id);

      const response = await cancel(server, sessionA, booking.id);

      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ error: { code: 'BOOKING_ALREADY_CANCELLED' } });
    });

    it('rejects a booking that already started', async () => {
      const { server, companyA, userA, book, sessionA } = await setup();
      const booking = await book(companyA.id, userA.id, '2026-11-30', '08:00', '09:00');

      const response = await cancel(server, sessionA, booking.id);

      expect(response.statusCode).toBe(422);
      expect(response.json()).toMatchObject({ error: { code: 'BOOKING_ALREADY_STARTED' } });
    });

    it('cancels only once under two simultaneous requests', async () => {
      const { server, companyA, userA, book, sessionA } = await setup();
      const booking = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');

      const responses = await Promise.all([
        cancel(server, sessionA, booking.id),
        cancel(server, sessionA, booking.id),
      ]);

      expect(responses.map((response) => response.statusCode).sort()).toEqual([200, 409]);
      expect(responses.find((response) => response.statusCode === 409)?.json()).toMatchObject({
        error: { code: 'BOOKING_ALREADY_CANCELLED' },
      });
    });
  });
});
