import { describe, expect, it } from 'vitest';
import {
  RoomNotAvailableError,
  RoomNotFoundError,
} from '../../../src/modules/bookings/domain/booking-errors.js';
import { KyselyBookingRepository } from '../../../src/modules/bookings/infrastructure/kysely-booking-repository.js';
import { useTestDatabase } from '../../database.js';
import { insertCompany, insertFacility, insertRoom, insertUser } from '../../fixtures.js';

const MISSING_ROOM_ID = '00000000-0000-4000-8000-000000000000';

describe('KyselyBookingRepository', () => {
  const getDb = useTestDatabase();

  async function seed(bufferMinutes = 0) {
    const facility = await insertFacility(getDb());
    const room = await insertRoom(getDb(), {
      facility_id: facility.id,
      buffer_minutes: bufferMinutes,
    });
    const company = await insertCompany(getDb());
    const user = await insertUser(getDb(), { role: 'client', company_id: company.id });
    const repository = new KyselyBookingRepository(getDb());
    const newBooking = (start: string, end: string, roomId = room.id) => ({
      roomId,
      companyId: company.id,
      createdByUserId: user.id,
      startsAt: new Date(`2026-12-01T${start}:00-03:00`),
      endsAt: new Date(`2026-12-01T${end}:00-03:00`),
    });
    return { repository, newBooking, room };
  }

  it('creates a confirmed booking that blocks the room buffer', async () => {
    const { repository, newBooking } = await seed(30);

    const booking = await repository.create(newBooking('10:00', '11:00'));
    const row = await getDb()
      .selectFrom('bookings')
      .select(['type', 'status', 'blocked_until'])
      .where('id', '=', booking.id)
      .executeTakeFirstOrThrow();

    expect(booking).toMatchObject({
      status: 'confirmed',
      startsAt: new Date('2026-12-01T10:00:00-03:00'),
      endsAt: new Date('2026-12-01T11:00:00-03:00'),
    });
    expect(row).toEqual({
      type: 'booking',
      status: 'confirmed',
      blocked_until: new Date('2026-12-01T11:30:00-03:00'),
    });
  });

  it('translates an overlap into RoomNotAvailableError', async () => {
    const { repository, newBooking } = await seed();
    await repository.create(newBooking('10:00', '11:00'));

    await expect(repository.create(newBooking('10:30', '11:30'))).rejects.toBeInstanceOf(
      RoomNotAvailableError,
    );
  });

  it('translates a missing room into RoomNotFoundError', async () => {
    const { repository, newBooking } = await seed();

    await expect(
      repository.create(newBooking('10:00', '11:00', MISSING_ROOM_ID)),
    ).rejects.toBeInstanceOf(RoomNotFoundError);
  });

  it('accepts exactly one of ten concurrent bookings for the same slot', async () => {
    const { repository, newBooking, room } = await seed();

    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => repository.create(newBooking('10:00', '11:00'))),
    );
    const rejected = results.filter((result) => result.status === 'rejected');
    const stored = await getDb()
      .selectFrom('bookings')
      .select('id')
      .where('room_id', '=', room.id)
      .where('status', '=', 'confirmed')
      .execute();

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(rejected).toHaveLength(9);
    expect(
      rejected.every(
        (result) => result.status === 'rejected' && result.reason instanceof RoomNotAvailableError,
      ),
    ).toBe(true);
    expect(stored).toHaveLength(1);
  });

  it('makes a competing booking wait for an uncommitted one and then rejects it', async () => {
    const { repository, newBooking, room } = await seed();
    const first = newBooking('10:00', '11:00');
    let releaseFirst: () => void = () => {};
    let markInserted: () => void = () => {};
    const inserted = new Promise<void>((resolve) => {
      markInserted = resolve;
    });

    const firstTransaction = getDb()
      .transaction()
      .execute(async (trx) => {
        await new KyselyBookingRepository(trx).create(first);
        markInserted();
        await new Promise<void>((resolve) => {
          releaseFirst = resolve;
        });
      });
    await inserted;

    let secondSettled = false;
    const second = repository.create(newBooking('10:30', '11:30')).finally(() => {
      secondSettled = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    const waitedForFirst = !secondSettled;

    releaseFirst();
    await firstTransaction;

    await expect(second).rejects.toBeInstanceOf(RoomNotAvailableError);
    expect(waitedForFirst).toBe(true);
    expect(
      await getDb().selectFrom('bookings').select('id').where('room_id', '=', room.id).execute(),
    ).toHaveLength(1);
  });
});
