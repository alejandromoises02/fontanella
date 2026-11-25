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

const DATE = '2026-12-01';
const MISSING_FACILITY_ID = '00000000-0000-4000-8000-000000000000';

function at(time: string) {
  return new Date(`${DATE}T${time}:00-03:00`);
}

interface Grid {
  date: string;
  facility: { id: string; name: string };
  rooms: { id: string; name: string; slots: { startsAt: string; status: string }[] }[];
}

describe('GET /api/v1/availability', () => {
  const getDb = useTestDatabase();
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function setup() {
    const server = buildTestApp({ db: getDb() });
    app = server;
    const facility = await insertFacility(getDb(), { name: 'Downtown' });
    const room = await insertRoom(getDb(), { facility_id: facility.id, name: 'Focus' });
    const own = await insertCompany(getDb(), { name: 'Own' });
    const other = await insertCompany(getDb(), { name: 'Other' });
    const viewer = await insertUser(getDb(), { role: 'client', company_id: own.id });
    const otherUser = await insertUser(getDb(), {
      role: 'client',
      company_id: other.id,
      email: 'other@example.com',
    });
    const login = await server.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { userId: viewer.id },
    });
    const session = login.cookies.find((cookie) => cookie.name === 'session')?.value ?? '';
    return { server, facility, room, own, other, viewer, otherUser, session };
  }

  function getGrid(server: FastifyInstance, session: string, query: string) {
    return server.inject({
      method: 'GET',
      url: `/api/v1/availability?${query}`,
      cookies: { session },
    });
  }

  function statusAt(grid: Grid, time: string) {
    return grid.rooms[0]?.slots.find((slot) => slot.startsAt === at(time).toISOString())?.status;
  }

  it('returns 24 free slots per room for a day without bookings', async () => {
    const { server, facility, room, session } = await setup();

    const response = await getGrid(server, session, `date=${DATE}&facilityId=${facility.id}`);
    const grid = response.json<Grid>();

    expect(response.statusCode).toBe(200);
    expect(grid.date).toBe(DATE);
    expect(grid.facility).toEqual({ id: facility.id, name: 'Downtown' });
    expect(grid.rooms).toHaveLength(1);
    expect(grid.rooms[0]).toMatchObject({ id: room.id, name: 'Focus' });
    expect(grid.rooms[0]?.slots).toHaveLength(24);
    expect(grid.rooms[0]?.slots.every((slot) => slot.status === 'free')).toBe(true);
  });

  it.each([
    ['without a facility', `date=${DATE}`],
    ['with a malformed date', 'date=2026-12-1&facilityId=00000000-0000-4000-8000-000000000000'],
  ])('rejects a query %s', async (_label, query) => {
    const { server, session } = await setup();

    const response = await getGrid(server, session, query);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('shows own, other company, blocked and cancelled entries', async () => {
    const { server, facility, room, own, other, viewer, otherUser, session } = await setup();
    await insertBooking(getDb(), {
      room_id: room.id,
      company_id: own.id,
      created_by_user_id: viewer.id,
      starts_at: at('10:00'),
      ends_at: at('11:00'),
    });
    await insertBooking(getDb(), {
      room_id: room.id,
      company_id: other.id,
      created_by_user_id: otherUser.id,
      starts_at: at('12:00'),
      ends_at: at('13:00'),
    });
    await insertBooking(getDb(), {
      room_id: room.id,
      company_id: null,
      created_by_user_id: viewer.id,
      type: 'block',
      block_type: 'maintenance',
      starts_at: at('14:00'),
      ends_at: at('15:00'),
    });
    await insertBooking(getDb(), {
      room_id: room.id,
      company_id: other.id,
      created_by_user_id: otherUser.id,
      starts_at: at('16:00'),
      ends_at: at('17:00'),
      status: 'cancelled',
      cancelled_at: new Date(),
      cancelled_by_user_id: otherUser.id,
    });

    const grid = (
      await getGrid(server, session, `date=${DATE}&facilityId=${facility.id}`)
    ).json<Grid>();

    expect(
      ['10:00', '10:30', '12:00', '14:00', '16:00'].map((time) => statusAt(grid, time)),
    ).toEqual(['own', 'own', 'occupied', 'blocked', 'free']);
  });

  it('does not expose data of other companies', async () => {
    const { server, facility, room, other, otherUser, session } = await setup();
    const foreign = await insertBooking(getDb(), {
      room_id: room.id,
      company_id: other.id,
      created_by_user_id: otherUser.id,
      starts_at: at('12:00'),
      ends_at: at('13:00'),
    });

    const response = await getGrid(server, session, `date=${DATE}&facilityId=${facility.id}`);

    expect(response.body).not.toContain(foreign.id);
    expect(response.body).not.toContain(other.id);
    expect(response.body).not.toContain(otherUser.id);
  });

  it.each([
    ['a weekend day', '2026-12-05', 'OUTSIDE_BUSINESS_HOURS'],
    ['a past day', '2026-11-27', 'BOOKING_IN_PAST'],
    ['day 91', '2027-03-01', 'BOOKING_TOO_FAR_AHEAD'],
  ])('rejects %s', async (_label, date, code) => {
    const { server, facility, session } = await setup();

    const response = await getGrid(server, session, `date=${date}&facilityId=${facility.id}`);

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({ error: { code } });
  });

  it('rejects a facility that does not exist', async () => {
    const { server, session } = await setup();

    const response = await getGrid(
      server,
      session,
      `date=${DATE}&facilityId=${MISSING_FACILITY_ID}`,
    );

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'FACILITY_NOT_FOUND' } });
  });
});
