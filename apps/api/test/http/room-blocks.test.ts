import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { useTestDatabase } from '../database.js';
import { insertCompany, insertFacility, insertRoom, insertUser } from '../fixtures.js';
import { buildTestApp } from './app.js';

const DATE = '2026-12-01';
const MISSING_ID = '00000000-0000-4000-8000-000000000000';

function at(time: string, date = DATE) {
  return new Date(`${date}T${time}:00-03:00`).toISOString();
}

interface Grid {
  rooms: { slots: { startsAt: string; status: string }[] }[];
}

describe('POST /api/v1/admin/blocks', () => {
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
    const company = await insertCompany(getDb(), { name: 'Acme' });
    const client = await insertUser(getDb(), {
      role: 'client',
      company_id: company.id,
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
      facility,
      room,
      admin,
      adminSession: await login(server, admin.id),
      clientSession: await login(server, client.id),
    };
  }

  function postBlock(server: FastifyInstance, session: string, payload: object) {
    return server.inject({
      method: 'POST',
      url: '/api/v1/admin/blocks',
      cookies: { session },
      payload,
    });
  }

  function postBooking(server: FastifyInstance, session: string, payload: object) {
    return server.inject({
      method: 'POST',
      url: '/api/v1/bookings',
      cookies: { session },
      payload,
    });
  }

  function blockPayload(roomId: string, overrides: object = {}) {
    return {
      roomId,
      startsAt: at('10:00'),
      endsAt: at('12:00'),
      blockType: 'maintenance',
      notes: 'Projector replacement',
      ...overrides,
    };
  }

  it('creates a maintenance block listed among admin blocks', async () => {
    const { server, facility, room, admin, adminSession } = await setup();

    const response = await postBlock(server, adminSession, blockPayload(room.id));
    const list = await server.inject({
      method: 'GET',
      url: '/api/v1/admin/bookings?type=block',
      cookies: { session: adminSession },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      type: 'block',
      company: null,
      room: { id: room.id, name: 'Focus' },
      facility: { id: facility.id, name: 'Downtown' },
      blockType: 'maintenance',
      notes: 'Projector replacement',
      startsAt: at('10:00'),
      endsAt: at('12:00'),
      status: 'confirmed',
      createdBy: { id: admin.id, name: 'Admin' },
      cancellation: null,
    });
    expect(list.json()).toMatchObject({ total: 1, items: [{ id: response.json().id }] });
  });

  it('stores blank notes as null', async () => {
    const { server, room, adminSession } = await setup();

    const response = await postBlock(server, adminSession, blockPayload(room.id, { notes: '   ' }));

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ notes: null });
  });

  it.each([
    ['an unknown block type', { blockType: 'vacation' }],
    ['notes longer than 500 characters', { notes: 'x'.repeat(501) }],
    ['a malformed room id', { roomId: 'room-1' }],
  ])('rejects %s', async (_label, overrides) => {
    const { server, room, adminSession } = await setup();

    const response = await postBlock(server, adminSession, blockPayload(room.id, overrides));

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('rejects a block without room', async () => {
    const { server, room, adminSession } = await setup();
    const { roomId: _roomId, ...withoutRoom } = blockPayload(room.id);

    const response = await postBlock(server, adminSession, withoutRoom);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('rejects an unknown room', async () => {
    const { server, adminSession } = await setup();

    const response = await postBlock(server, adminSession, blockPayload(MISSING_ID));

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'ROOM_NOT_FOUND' } });
  });

  it('is forbidden for clients', async () => {
    const { server, room, clientSession } = await setup();

    const response = await postBlock(server, clientSession, blockPayload(room.id));
    const stored = await getDb().selectFrom('bookings').select('id').execute();

    expect(response.statusCode).toBe(403);
    expect(stored).toEqual([]);
  });

  it('accepts a full business day', async () => {
    const { server, room, adminSession } = await setup();

    const response = await postBlock(
      server,
      adminSession,
      blockPayload(room.id, { startsAt: at('08:00'), endsAt: at('20:00') }),
    );

    expect(response.statusCode).toBe(201);
  });

  it.each([
    ['after closing', at('19:00'), at('21:00'), 'OUTSIDE_BUSINESS_HOURS'],
    ['on Saturday', at('10:00', '2026-12-05'), at('11:00', '2026-12-05'), 'OUTSIDE_BUSINESS_HOURS'],
    ['off the 30 minute slots', at('10:15'), at('11:00'), 'INVALID_TIME_SLOT'],
    [
      'that already started',
      at('08:00', '2026-11-30'),
      at('10:00', '2026-11-30'),
      'BOOKING_IN_PAST',
    ],
  ])('rejects a block %s', async (_label, startsAt, endsAt, code) => {
    const { server, room, adminSession } = await setup();

    const response = await postBlock(
      server,
      adminSession,
      blockPayload(room.id, { startsAt, endsAt }),
    );

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({ error: { code } });
  });

  it('rejects a block over a confirmed booking and keeps the booking', async () => {
    const { server, room, adminSession, clientSession } = await setup();
    const booking = await postBooking(server, clientSession, {
      roomId: room.id,
      startsAt: at('10:00'),
      endsAt: at('11:00'),
    });

    const response = await postBlock(
      server,
      adminSession,
      blockPayload(room.id, { startsAt: at('10:30'), endsAt: at('12:00') }),
    );
    const stored = await server.inject({
      method: 'GET',
      url: `/api/v1/bookings/${booking.json().id}`,
      cookies: { session: clientSession },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: 'ROOM_NOT_AVAILABLE' } });
    expect(stored.json()).toMatchObject({ status: 'confirmed' });
  });

  it('rejects a booking over a block and shows the slots as blocked without the reason', async () => {
    const { server, facility, room, adminSession, clientSession } = await setup();
    await postBlock(server, adminSession, blockPayload(room.id));

    const booking = await postBooking(server, clientSession, {
      roomId: room.id,
      startsAt: at('11:00'),
      endsAt: at('11:30'),
    });
    const grid = await server.inject({
      method: 'GET',
      url: `/api/v1/availability?date=${DATE}&facilityId=${facility.id}`,
      cookies: { session: clientSession },
    });
    const slots = grid.json<Grid>().rooms[0]?.slots ?? [];

    expect(booking.statusCode).toBe(409);
    expect(booking.json()).toMatchObject({ error: { code: 'ROOM_NOT_AVAILABLE' } });
    expect(
      slots.filter((slot) => slot.startsAt >= at('10:00') && slot.startsAt < at('12:00')),
    ).toEqual(
      ['10:00', '10:30', '11:00', '11:30'].map((time) => ({
        startsAt: at(time),
        status: 'blocked',
      })),
    );
    expect(grid.body).not.toContain('Projector replacement');
    expect(grid.body).not.toContain('maintenance');
  });

  it('frees the slot when the block is cancelled', async () => {
    const { server, room, adminSession, clientSession } = await setup();
    const block = await postBlock(server, adminSession, blockPayload(room.id));
    const cancel = await server.inject({
      method: 'POST',
      url: `/api/v1/admin/bookings/${block.json().id}/cancel`,
      cookies: { session: adminSession },
      payload: { reason: 'Repair finished' },
    });

    const booking = await postBooking(server, clientSession, {
      roomId: room.id,
      startsAt: at('10:00'),
      endsAt: at('11:00'),
    });

    expect(block.statusCode).toBe(201);
    expect(cancel.statusCode).toBe(200);
    expect(booking.statusCode).toBe(201);
  });
});
