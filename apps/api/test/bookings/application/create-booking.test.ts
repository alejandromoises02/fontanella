import { describe, expect, it } from 'vitest';
import { createBooking } from '../../../src/modules/bookings/application/create-booking.js';
import type { Booking, NewBooking } from '../../../src/modules/bookings/domain/booking.js';
import { RoomNotAvailableError } from '../../../src/modules/bookings/domain/booking-errors.js';
import type { BookingRepository } from '../../../src/modules/bookings/domain/booking-repository.js';
import { BookingRuleError } from '../../../src/modules/bookings/domain/booking-rule-error.js';

const NOW = new Date('2026-11-30T09:00:00-03:00');
const ROOM_ID = '20000000-0000-4000-8000-000000000001';
const COMPANY_ID = '30000000-0000-4000-8000-000000000001';
const USER_ID = '40000000-0000-4000-8000-000000000001';

class InMemoryBookingRepository implements BookingRepository {
  readonly bookings: Booking[] = [];
  failure: Error | undefined;

  async create(newBooking: NewBooking): Promise<Booking> {
    if (this.failure) {
      throw this.failure;
    }
    const booking: Booking = {
      ...newBooking,
      id: `booking-${this.bookings.length + 1}`,
      status: 'confirmed',
      createdAt: NOW,
    };
    this.bookings.push(booking);
    return booking;
  }
}

function setup(maxDurationMinutes: number | null = null) {
  const repository = new InMemoryBookingRepository();
  const create = createBooking({ repository, clock: () => NOW, maxDurationMinutes });
  return { repository, create };
}

const command = {
  roomId: ROOM_ID,
  companyId: COMPANY_ID,
  userId: USER_ID,
  startsAt: new Date('2026-12-01T10:00:00-03:00'),
  endsAt: new Date('2026-12-01T11:00:00-03:00'),
};

describe('createBooking', () => {
  it('stores a confirmed booking for the given company and creator', async () => {
    const { repository, create } = setup();

    const booking = await create(command);

    expect(booking).toMatchObject({
      roomId: ROOM_ID,
      companyId: COMPANY_ID,
      createdByUserId: USER_ID,
      startsAt: command.startsAt,
      endsAt: command.endsAt,
      status: 'confirmed',
    });
    expect(repository.bookings).toHaveLength(1);
  });

  it('rejects a schedule that breaks a rule without storing it', async () => {
    const { repository, create } = setup();

    await expect(
      create({ ...command, startsAt: new Date('2026-12-01T10:15:00-03:00') }),
    ).rejects.toMatchObject({ code: 'INVALID_TIME_SLOT' });
    expect(repository.bookings).toHaveLength(0);
  });

  it('validates against the injected clock', async () => {
    const repository = new InMemoryBookingRepository();
    const create = createBooking({
      repository,
      clock: () => new Date('2026-12-01T10:10:00-03:00'),
      maxDurationMinutes: null,
    });

    await expect(create(command)).rejects.toBeInstanceOf(BookingRuleError);
    await expect(create(command)).rejects.toMatchObject({ code: 'BOOKING_IN_PAST' });
  });

  it('propagates domain errors from the repository', async () => {
    const { repository, create } = setup();
    repository.failure = new RoomNotAvailableError();

    await expect(create(command)).rejects.toBeInstanceOf(RoomNotAvailableError);
  });

  it('accepts a full business day without a configured maximum', async () => {
    const { repository, create } = setup();

    await create({
      ...command,
      startsAt: new Date('2026-12-01T08:00:00-03:00'),
      endsAt: new Date('2026-12-01T20:00:00-03:00'),
    });

    expect(repository.bookings).toHaveLength(1);
  });

  it('rejects a booking longer than the configured maximum without storing it', async () => {
    const { repository, create } = setup(240);

    await expect(
      create({
        ...command,
        startsAt: new Date('2026-12-01T10:00:00-03:00'),
        endsAt: new Date('2026-12-01T14:30:00-03:00'),
      }),
    ).rejects.toMatchObject({ code: 'INVALID_DURATION' });
    expect(repository.bookings).toHaveLength(0);
  });
});
