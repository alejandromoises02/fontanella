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
import { buildTestApp } from './app.js';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

function at(date: string, time: string) {
  return new Date(`${date}T${time}:00-03:00`);
}

describe('admin bookings', () => {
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
    const downtown = await insertFacility(getDb(), { name: 'Downtown' });
    const riverside = await insertFacility(getDb(), { name: 'Riverside' });
    const focus = await insertRoom(getDb(), { facility_id: downtown.id, name: 'Focus' });
    const harbor = await insertRoom(getDb(), { facility_id: riverside.id, name: 'Harbor' });
    const companyA = await insertCompany(getDb(), { name: 'A' });
    const companyB = await insertCompany(getDb(), { name: 'B' });
    const userA = await insertUser(getDb(), {
      role: 'client',
      company_id: companyA.id,
      name: 'Ana',
      email: 'a@example.com',
    });
    const userB = await insertUser(getDb(), {
      role: 'client',
      company_id: companyB.id,
      name: 'Bruno',
      email: 'b@example.com',
    });
    const admin = await insertUser(getDb(), {
      role: 'admin',
      company_id: null,
      name: 'Admin',
      email: 'admin@example.com',
    });
    const bookingA = await insertBooking(getDb(), {
      room_id: focus.id,
      company_id: companyA.id,
      created_by_user_id: userA.id,
      starts_at: at('2026-12-01', '10:00'),
      ends_at: at('2026-12-01', '11:00'),
    });
    const bookingB = await insertBooking(getDb(), {
      room_id: harbor.id,
      company_id: companyB.id,
      created_by_user_id: userB.id,
      starts_at: at('2026-12-02', '10:00'),
      ends_at: at('2026-12-02', '11:00'),
    });
    const block = await insertBooking(getDb(), {
      room_id: harbor.id,
      company_id: null,
      created_by_user_id: admin.id,
      type: 'block',
      block_type: 'maintenance',
      starts_at: at('2026-12-03', '14:00'),
      ends_at: at('2026-12-03', '15:00'),
    });
    const adminSession = await login(server, admin.id);
    return {
      server,
      riverside,
      focus,
      companyA,
      userA,
      admin,
      bookingA,
      bookingB,
      block,
      adminSession,
    };
  }

  function list(server: FastifyInstance, session: string, query = '') {
    return server.inject({
      method: 'GET',
      url: `/api/v1/admin/bookings${query}`,
      cookies: { session },
    });
  }

  function cancel(server: FastifyInstance, session: string, id: string, payload: object = {}) {
    return server.inject({
      method: 'POST',
      url: `/api/v1/admin/bookings/${id}/cancel`,
      cookies: { session },
      payload,
    });
  }

  describe('GET /admin/bookings', () => {
    it('lists bookings and blocks of every company', async () => {
      const { server, adminSession } = await setup();

      const response = await list(server, adminSession);

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ total: 3, page: 1, pageSize: 20 });
    });

    it('combines company and status filters', async () => {
      const { server, companyA, bookingA, adminSession } = await setup();

      const body = (
        await list(server, adminSession, `?companyId=${companyA.id}&status=confirmed`)
      ).json<{
        items: { id: string }[];
      }>();

      expect(body.items.map((item) => item.id)).toEqual([bookingA.id]);
    });

    it('filters by type and facility', async () => {
      const { server, riverside, block, adminSession } = await setup();

      const body = (
        await list(server, adminSession, `?type=block&facilityId=${riverside.id}`)
      ).json<{
        items: { id: string }[];
      }>();

      expect(body.items.map((item) => item.id)).toEqual([block.id]);
    });

    it.each([
      ['an unknown type', '?type=meeting'],
      ['a company id that is not a uuid', '?companyId=acme'],
      ['a range over 366 days', '?from=2026-01-01&to=2027-01-03'],
    ])('rejects %s', async (_label, query) => {
      const { server, adminSession } = await setup();

      const response = await list(server, adminSession, query);

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    });

    it('returns the data of each record', async () => {
      const { server, companyA, userA, bookingA, block, adminSession } = await setup();

      const { items } = (await list(server, adminSession)).json<{
        items: Record<string, unknown>[];
      }>();

      expect(items.find((item) => item.id === bookingA.id)).toEqual({
        id: bookingA.id,
        type: 'booking',
        company: { id: companyA.id, name: 'A' },
        room: { id: expect.any(String), name: 'Focus' },
        facility: { id: expect.any(String), name: 'Downtown' },
        blockType: null,
        notes: null,
        startsAt: '2026-12-01T13:00:00.000Z',
        endsAt: '2026-12-01T14:00:00.000Z',
        status: 'confirmed',
        createdBy: { id: userA.id, name: 'Ana' },
        createdAt: expect.any(String),
        cancellation: null,
      });
      expect(items.find((item) => item.id === block.id)).toMatchObject({
        type: 'block',
        company: null,
        blockType: 'maintenance',
      });
    });

    it('forbids a client', async () => {
      const { server, userA } = await setup();
      const session = await login(server, userA.id);

      const response = await list(server, session);

      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ error: { code: 'FORBIDDEN' } });
    });
  });

  describe('POST /admin/bookings/:id/cancel', () => {
    it('cancels with a reason that the client can read', async () => {
      const { server, userA, bookingA, adminSession } = await setup();

      const response = await cancel(server, adminSession, bookingA.id, {
        reason: 'Mantenimiento de urgencia',
      });
      const clientView = await server.inject({
        method: 'GET',
        url: `/api/v1/bookings/${bookingA.id}`,
        cookies: { session: await login(server, userA.id) },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        status: 'cancelled',
        cancellation: {
          cancelledBy: { name: 'Admin', role: 'admin' },
          reason: 'Mantenimiento de urgencia',
        },
      });
      expect(clientView.json()).toMatchObject({
        cancellation: { cancelledBy: 'admin', reason: 'Mantenimiento de urgencia' },
      });
    });

    it('rejects a booking that already started and keeps it confirmed', async () => {
      const { server, focus, companyA, userA, adminSession } = await setup();
      const started = await insertBooking(getDb(), {
        room_id: focus.id,
        company_id: companyA.id,
        created_by_user_id: userA.id,
        starts_at: at('2026-11-30', '08:30'),
        ends_at: at('2026-11-30', '10:00'),
      });

      const response = await cancel(server, adminSession, started.id, { reason: 'Emergencia' });
      const stored = await getDb()
        .selectFrom('bookings')
        .select(['status', 'cancelled_at'])
        .where('id', '=', started.id)
        .executeTakeFirstOrThrow();

      expect(response.statusCode).toBe(422);
      expect(response.json()).toMatchObject({ error: { code: 'BOOKING_ALREADY_STARTED' } });
      expect(stored).toEqual({ status: 'confirmed', cancelled_at: null });
    });

    it('answers not found for a missing booking', async () => {
      const { server, adminSession } = await setup();

      const response = await cancel(server, adminSession, MISSING_ID, { reason: 'Motivo' });

      expect(response.statusCode).toBe(404);
      expect(response.json()).toMatchObject({ error: { code: 'BOOKING_NOT_FOUND' } });
    });

    it('rejects a booking that was already cancelled', async () => {
      const { server, bookingA, adminSession } = await setup();
      await cancel(server, adminSession, bookingA.id, { reason: 'Primera' });

      const response = await cancel(server, adminSession, bookingA.id, { reason: 'Segunda' });

      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ error: { code: 'BOOKING_ALREADY_CANCELLED' } });
    });

    it.each([
      ['without a reason', {}],
      ['with a blank reason', { reason: '   ' }],
    ])('requires a reason when called %s', async (_label, payload) => {
      const { server, bookingA, adminSession } = await setup();

      const response = await cancel(server, adminSession, bookingA.id, payload);
      const row = await getDb()
        .selectFrom('bookings')
        .select('status')
        .where('id', '=', bookingA.id)
        .executeTakeFirstOrThrow();

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ error: { code: 'CANCELLATION_REASON_REQUIRED' } });
      expect(row.status).toBe('confirmed');
    });

    it('rejects a reason longer than 500 characters', async () => {
      const { server, bookingA, adminSession } = await setup();

      const response = await cancel(server, adminSession, bookingA.id, { reason: 'x'.repeat(501) });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    });
  });
});
