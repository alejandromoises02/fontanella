import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { COMPANY } from '../../src/seed/demo-catalog.js';
import { seedDemoHistory } from '../../src/seed/demo-history.js';
import { seedDemoData } from '../../src/seed/demo-seed.js';
import { useTestDatabase } from '../database.js';
import {
  insertBooking,
  insertCompany,
  insertFacility,
  insertRoom,
  insertUser,
} from '../fixtures.js';
import { buildTestApp, TEST_NOW } from './app.js';

const WEEK = 'from=2026-11-30&to=2026-12-06';
const MISSING_ID = '00000000-0000-4000-8000-000000000000';

function at(date: string, time: string) {
  return new Date(`${date}T${time}:00-03:00`);
}

describe('admin metrics', () => {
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
    const db = getDb();
    const downtown = await insertFacility(db, { name: 'Downtown' });
    const focus = await insertRoom(db, { facility_id: downtown.id, name: 'Focus' });
    const studio = await insertRoom(db, { facility_id: downtown.id, name: 'Studio' });
    const acme = await insertCompany(db, { name: 'Acme' });
    const client = await insertUser(db, { role: 'client', company_id: acme.id });
    const admin = await insertUser(db, {
      role: 'admin',
      company_id: null,
      email: 'admin@example.com',
    });
    const book = (date: string, start: string, end: string, extra = {}) =>
      insertBooking(db, {
        room_id: focus.id,
        company_id: acme.id,
        created_by_user_id: client.id,
        starts_at: at(date, start),
        ends_at: at(date, end),
        ...extra,
      });
    return {
      server,
      downtown,
      focus,
      studio,
      acme,
      client,
      admin,
      book,
      adminSession: await login(server, admin.id),
      clientSession: await login(server, client.id),
    };
  }

  function get(server: FastifyInstance, session: string, path: string) {
    return server.inject({
      method: 'GET',
      url: `/api/v1/admin/metrics/${path}`,
      cookies: { session },
    });
  }

  const ROUTES = ['occupancy', 'companies', 'heatmap', 'segments'];

  it.each(
    ROUTES.flatMap((route) => [
      [route, 'to=2026-12-06'],
      [route, 'from=2026-12-07&to=2026-12-06'],
      [route, 'from=2026-01-01&to=2027-01-02'],
    ]),
  )('rejects %s with %s', async (route, query) => {
    const { server, adminSession } = await setup();

    const response = await get(server, adminSession, `${route}?${query}`);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it.each(ROUTES)('forbids %s to clients', async (route) => {
    const { server, clientSession } = await setup();

    const response = await get(server, clientSession, `${route}?${WEEK}`);

    expect(response.statusCode).toBe(403);
  });

  describe('occupancy', () => {
    it('discounts blocked hours and rounds the rate', async () => {
      const { server, focus, admin, book, adminSession } = await setup();
      await book('2026-11-30', '10:00', '14:00');
      await book('2026-12-01', '10:00', '18:00');
      await book('2026-12-03', '10:00', '12:00', {
        status: 'cancelled',
        cancelled_at: at('2026-12-02', '10:00'),
        cancelled_by_user_id: admin.id,
      });
      await insertBooking(getDb(), {
        room_id: focus.id,
        company_id: null,
        created_by_user_id: admin.id,
        type: 'block',
        block_type: 'maintenance',
        starts_at: at('2026-12-02', '09:00'),
        ends_at: at('2026-12-02', '13:00'),
      });

      const response = await get(server, adminSession, `occupancy?${WEEK}`);

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        groupBy: 'room',
        period: { from: '2026-11-30', to: '2026-12-06' },
        items: [
          {
            id: focus.id,
            name: 'Focus',
            availableHours: 56,
            bookedHours: 12,
            blockedHours: 4,
            occupancyRate: 0.2143,
          },
          { name: 'Studio', availableHours: 60, bookedHours: 0, occupancyRate: 0 },
        ],
      });
    });

    it('groups by facility', async () => {
      const { server, downtown, book, adminSession } = await setup();
      await book('2026-11-30', '10:00', '13:00');

      const response = await get(server, adminSession, `occupancy?${WEEK}&groupBy=facility`);

      expect(response.json()).toEqual({
        groupBy: 'facility',
        period: { from: '2026-11-30', to: '2026-12-06' },
        items: [
          {
            id: downtown.id,
            name: 'Downtown',
            availableHours: 120,
            bookedHours: 3,
            blockedHours: 0,
            occupancyRate: 0.025,
          },
        ],
      });
    });

    it('rejects an unknown grouping', async () => {
      const { server, adminSession } = await setup();

      const response = await get(server, adminSession, `occupancy?${WEEK}&groupBy=company`);

      expect(response.statusCode).toBe(400);
    });
  });

  describe('companies', () => {
    it('reports hours, bookings and cancellations including deleted companies', async () => {
      const { server, acme, client, book, adminSession } = await setup();
      await book('2026-11-30', '10:00', '11:00');
      await book('2026-11-30', '11:00', '12:00');
      await book('2026-11-30', '12:00', '13:00');
      await book('2026-12-01', '10:00', '11:00', {
        status: 'cancelled',
        cancelled_at: at('2026-11-30', '08:00'),
        cancelled_by_user_id: client.id,
      });
      const gone = await insertCompany(getDb(), { name: 'Gone', deleted_at: TEST_NOW });
      const goneUser = await insertUser(getDb(), {
        role: 'client',
        company_id: gone.id,
        email: 'gone@example.com',
      });
      await book('2026-12-02', '10:00', '11:00', {
        company_id: gone.id,
        created_by_user_id: goneUser.id,
      });

      const response = await get(server, adminSession, `companies?${WEEK}`);

      expect(response.json()).toEqual({
        period: { from: '2026-11-30', to: '2026-12-06' },
        items: [
          {
            id: acme.id,
            name: 'Acme',
            active: true,
            bookedHours: 3,
            bookings: 4,
            cancelledBookings: 1,
            cancellationRate: 0.25,
          },
          {
            id: gone.id,
            name: 'Gone',
            active: false,
            bookedHours: 1,
            bookings: 1,
            cancelledBookings: 0,
            cancellationRate: 0,
          },
        ],
      });
    });
  });

  describe('heatmap', () => {
    it('reports the share of room slots booked per weekday and slot', async () => {
      const { server, downtown, book, adminSession } = await setup();
      await book('2026-12-01', '10:00', '11:00');

      const response = await get(
        server,
        adminSession,
        `heatmap?from=2026-11-30&to=2026-12-13&facilityId=${downtown.id}`,
      );
      const cells = response.json<{
        cells: { weekday: number; startTime: string; occupancyRate: number }[];
      }>().cells;

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ facility: { id: downtown.id, name: 'Downtown' } });
      expect(cells).toHaveLength(120);
      expect(cells.filter((cell) => cell.occupancyRate > 0)).toEqual([
        { weekday: 2, startTime: '10:00', occupancyRate: 0.25 },
        { weekday: 2, startTime: '10:30', occupancyRate: 0.25 },
      ]);
    });

    it('answers 404 to an unknown facility', async () => {
      const { server, adminSession } = await setup();

      const response = await get(server, adminSession, `heatmap?${WEEK}&facilityId=${MISSING_ID}`);

      expect(response.statusCode).toBe(404);
      expect(response.json()).toMatchObject({ error: { code: 'FACILITY_NOT_FOUND' } });
    });
  });

  describe('segments', () => {
    it('classifies companies and suggests the least occupied slots', async () => {
      const { server, acme, book, adminSession } = await setup();
      await book('2026-11-30', '10:00', '18:00');
      await book('2026-11-23', '10:00', '18:00');

      const response = await get(server, adminSession, `segments?${WEEK}`);
      const body = response.json();

      expect(response.statusCode).toBe(200);
      expect(body.period).toEqual({ from: '2026-11-30', to: '2026-12-06' });
      expect(body.previousPeriod).toEqual({ from: '2026-11-23', to: '2026-11-29' });
      expect(body.segments[0]).toEqual({
        segment: 'top',
        suggestedAction: 'loyalty_discount',
        companies: [
          {
            id: acme.id,
            name: 'Acme',
            bookedHours: 8,
            previousBookedHours: 8,
            cancellationRate: 0,
          },
        ],
      });
      expect(body.lowOccupancySlots).toEqual([
        { weekday: 1, startTime: '08:00', occupancyRate: 0 },
        { weekday: 1, startTime: '08:30', occupancyRate: 0 },
        { weekday: 1, startTime: '09:00', occupancyRate: 0 },
      ]);
    });

    it('recognizes the demo history companies in the last 28 days', async () => {
      const server = buildTestApp({ db: getDb() });
      app = server;
      await seedDemoData(getDb());
      await seedDemoHistory(getDb(), TEST_NOW);
      const session = await login(server, '40000000-0000-4000-8000-000000000005');

      const response = await get(server, session, 'segments?from=2026-11-02&to=2026-11-29');
      const members = (segment: string) =>
        response
          .json<{ segments: { segment: string; companies: { id: string }[] }[] }>()
          .segments.find((entry) => entry.segment === segment)
          ?.companies.map((company) => company.id);

      expect(members('top')).toEqual([COMPANY.atlas]);
      expect(members('declining')).toContain(COMPANY.brightline);
      expect(members('low_usage')).toContain(COMPANY.cedar);
      expect(members('high_cancellation')).toContain(COMPANY.driftwood);
      expect(response.json().lowOccupancySlots[0]).toEqual({
        weekday: 1,
        startTime: '08:00',
        occupancyRate: 0,
      });
    });
  });
});
