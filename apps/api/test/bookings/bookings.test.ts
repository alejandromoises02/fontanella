import { sql, type Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import type { Database } from '../../src/shared/database/schema.js';
import { useTestDatabase } from '../database.js';
import {
  insertBooking,
  insertCompany,
  insertFacility,
  insertRoom,
  insertUser,
  PG_ERROR,
} from '../fixtures.js';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function seedContext(db: Kysely<Database>, bufferMinutes = 0) {
  const facility = await insertFacility(db);
  const room = await insertRoom(db, { facility_id: facility.id, buffer_minutes: bufferMinutes });
  const company = await insertCompany(db);
  const user = await insertUser(db, { role: 'client', company_id: company.id });
  return { room, company, user };
}

function bookingFor(context: Awaited<ReturnType<typeof seedContext>>) {
  return {
    room_id: context.room.id,
    company_id: context.company.id,
    created_by_user_id: context.user.id,
  };
}

function blockFor(context: Awaited<ReturnType<typeof seedContext>>) {
  return {
    room_id: context.room.id,
    company_id: null,
    created_by_user_id: context.user.id,
    type: 'block' as const,
    block_type: 'maintenance' as const,
  };
}

describe('bookings identity and references', () => {
  const getDb = useTestDatabase();

  it('generates an id and a creation date', async () => {
    const context = await seedContext(getDb());

    const booking = await insertBooking(getDb(), bookingFor(context));

    expect(booking.id).toMatch(UUID_PATTERN);
    expect(booking.created_at).toBeInstanceOf(Date);
  });

  it('rejects a booking for a missing room', async () => {
    const context = await seedContext(getDb());

    await expect(
      insertBooking(getDb(), { ...bookingFor(context), room_id: MISSING_ID }),
    ).rejects.toMatchObject({ code: PG_ERROR.foreignKey, constraint: 'bookings_room_id_fkey' });
  });

  it('rejects a booking created by a missing user', async () => {
    const context = await seedContext(getDb());

    await expect(
      insertBooking(getDb(), { ...bookingFor(context), created_by_user_id: MISSING_ID }),
    ).rejects.toMatchObject({
      code: PG_ERROR.foreignKey,
      constraint: 'bookings_created_by_user_id_fkey',
    });
  });
});

describe('bookings and blocks', () => {
  const getDb = useTestDatabase();

  it('stores a booking with a company and no block type', async () => {
    const context = await seedContext(getDb());

    const booking = await insertBooking(getDb(), bookingFor(context));

    expect(booking).toMatchObject({ type: 'booking', block_type: null });
  });

  it('stores a block without a company', async () => {
    const context = await seedContext(getDb());

    const block = await insertBooking(getDb(), blockFor(context));

    expect(block).toMatchObject({ type: 'block', company_id: null, block_type: 'maintenance' });
  });

  it('rejects an unknown type', async () => {
    const context = await seedContext(getDb());

    await expect(
      sql`insert into bookings (room_id, type, company_id, created_by_user_id, starts_at, ends_at)
          values (${context.room.id}, 'event', ${context.company.id}, ${context.user.id},
                  '2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z')`.execute(getDb()),
    ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'bookings_type_check' });
  });

  it('rejects a booking without a company', async () => {
    const context = await seedContext(getDb());

    await expect(
      insertBooking(getDb(), { ...bookingFor(context), company_id: null }),
    ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'bookings_type_company_check' });
  });

  it('rejects a booking with a block type', async () => {
    const context = await seedContext(getDb());

    await expect(
      insertBooking(getDb(), { ...bookingFor(context), block_type: 'repair' }),
    ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'bookings_type_company_check' });
  });

  it('rejects a block that belongs to a company', async () => {
    const context = await seedContext(getDb());

    await expect(
      insertBooking(getDb(), { ...blockFor(context), company_id: context.company.id }),
    ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'bookings_type_company_check' });
  });

  it('rejects an unknown block type', async () => {
    const context = await seedContext(getDb());

    await expect(
      sql`insert into bookings (room_id, type, block_type, created_by_user_id, starts_at, ends_at)
          values (${context.room.id}, 'block', 'party', ${context.user.id},
                  '2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z')`.execute(getDb()),
    ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'bookings_block_type_check' });
  });

  it('rejects a booking for a missing company', async () => {
    const context = await seedContext(getDb());

    await expect(
      insertBooking(getDb(), { ...bookingFor(context), company_id: MISSING_ID }),
    ).rejects.toMatchObject({ code: PG_ERROR.foreignKey, constraint: 'bookings_company_id_fkey' });
  });
});

describe('booking interval', () => {
  const getDb = useTestDatabase();

  it('rejects an end equal to the start', async () => {
    const context = await seedContext(getDb());

    await expect(
      insertBooking(getDb(), { ...bookingFor(context), ends_at: new Date('2026-12-01T10:00:00Z') }),
    ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'bookings_period_check' });
  });

  it('rejects an end before the start', async () => {
    const context = await seedContext(getDb());

    await expect(
      insertBooking(getDb(), { ...bookingFor(context), ends_at: new Date('2026-12-01T09:30:00Z') }),
    ).rejects.toMatchObject({ code: PG_ERROR.dataException });
  });

  it('derives a half-open occupied period from start and end', async () => {
    const context = await seedContext(getDb());
    const booking = await insertBooking(getDb(), bookingFor(context));

    const { rows } = await sql<{
      lower: Date;
      upper: Date;
      lower_inc: boolean;
      upper_inc: boolean;
    }>`select lower(period), upper(period), lower_inc(period), upper_inc(period)
       from bookings where id = ${booking.id}`.execute(getDb());

    expect(rows[0]).toEqual({
      lower: new Date('2026-12-01T10:00:00Z'),
      upper: new Date('2026-12-01T11:00:00Z'),
      lower_inc: true,
      upper_inc: false,
    });
  });

  it('rejects an explicit occupied period', async () => {
    const context = await seedContext(getDb());

    await expect(
      sql`insert into bookings (room_id, type, company_id, created_by_user_id, starts_at, ends_at, period)
          values (${context.room.id}, 'booking', ${context.company.id}, ${context.user.id},
                  '2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z',
                  tstzrange('2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z'))`.execute(getDb()),
    ).rejects.toMatchObject({ code: PG_ERROR.generatedAlways });
  });
});

describe('booking buffer', () => {
  const getDb = useTestDatabase();

  it('blocks the room until the end when the buffer is 0', async () => {
    const context = await seedContext(getDb(), 0);

    const booking = await insertBooking(getDb(), bookingFor(context));

    expect(booking.blocked_until).toEqual(new Date('2026-12-01T11:00:00Z'));
  });

  it('blocks the room for the buffer after the end', async () => {
    const context = await seedContext(getDb(), 30);
    const booking = await insertBooking(getDb(), bookingFor(context));

    const { rows } = await sql<{ upper: Date }>`
      select upper(period) from bookings where id = ${booking.id}
    `.execute(getDb());

    expect(booking.blocked_until).toEqual(new Date('2026-12-01T11:30:00Z'));
    expect(rows[0]?.upper).toEqual(new Date('2026-12-01T11:00:00Z'));
  });

  it('ignores a provided blocked until value', async () => {
    const context = await seedContext(getDb(), 0);

    const { rows } = await sql<{ blocked_until: Date }>`
      insert into bookings (room_id, type, company_id, created_by_user_id, starts_at, ends_at, blocked_until)
      values (${context.room.id}, 'booking', ${context.company.id}, ${context.user.id},
              '2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z', '2026-12-01T15:00:00Z')
      returning blocked_until
    `.execute(getDb());

    expect(rows[0]?.blocked_until).toEqual(new Date('2026-12-01T11:00:00Z'));
  });
});

describe('booking status and cancellation', () => {
  const getDb = useTestDatabase();

  it('is confirmed by default with no cancellation data', async () => {
    const context = await seedContext(getDb());

    const booking = await insertBooking(getDb(), bookingFor(context));

    expect(booking).toMatchObject({
      status: 'confirmed',
      cancelled_at: null,
      cancelled_by_user_id: null,
      cancellation_reason: null,
    });
  });

  it('rejects an unknown status', async () => {
    const context = await seedContext(getDb());

    await expect(
      sql`insert into bookings (room_id, type, company_id, created_by_user_id, starts_at, ends_at, status)
          values (${context.room.id}, 'booking', ${context.company.id}, ${context.user.id},
                  '2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z', 'pending')`.execute(getDb()),
    ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'bookings_status_check' });
  });

  it('cancels a booking that records when and by whom', async () => {
    const context = await seedContext(getDb());
    const booking = await insertBooking(getDb(), bookingFor(context));

    const cancelled = await getDb()
      .updateTable('bookings')
      .set({ status: 'cancelled', cancelled_at: new Date(), cancelled_by_user_id: context.user.id })
      .where('id', '=', booking.id)
      .returningAll()
      .executeTakeFirstOrThrow();

    expect(cancelled.status).toBe('cancelled');
  });

  it.each(['cancelled_at', 'cancelled_by_user_id'] as const)(
    'rejects a cancellation without %s',
    async (missingColumn) => {
      const context = await seedContext(getDb());
      const booking = await insertBooking(getDb(), bookingFor(context));
      const cancellation = { cancelled_at: new Date(), cancelled_by_user_id: context.user.id };

      await expect(
        getDb()
          .updateTable('bookings')
          .set({ ...cancellation, status: 'cancelled', [missingColumn]: null })
          .where('id', '=', booking.id)
          .execute(),
      ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'bookings_cancellation_check' });
    },
  );

  it.each(['cancelled_at', 'cancelled_by_user_id'] as const)(
    'rejects %s on a confirmed booking',
    async (column) => {
      const context = await seedContext(getDb());
      const booking = await insertBooking(getDb(), bookingFor(context));
      const cancellation = { cancelled_at: new Date(), cancelled_by_user_id: context.user.id };

      await expect(
        getDb()
          .updateTable('bookings')
          .set({ [column]: cancellation[column] })
          .where('id', '=', booking.id)
          .execute(),
      ).rejects.toMatchObject({ code: PG_ERROR.check, constraint: 'bookings_cancellation_check' });
    },
  );

  it('rejects a cancellation by a missing user', async () => {
    const context = await seedContext(getDb());
    const booking = await insertBooking(getDb(), bookingFor(context));

    await expect(
      getDb()
        .updateTable('bookings')
        .set({ status: 'cancelled', cancelled_at: new Date(), cancelled_by_user_id: MISSING_ID })
        .where('id', '=', booking.id)
        .execute(),
    ).rejects.toMatchObject({
      code: PG_ERROR.foreignKey,
      constraint: 'bookings_cancelled_by_user_id_fkey',
    });
  });
});
