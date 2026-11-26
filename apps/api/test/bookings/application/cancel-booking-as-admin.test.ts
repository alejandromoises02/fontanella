import { describe, expect, it } from 'vitest';
import { cancelBookingAsAdmin } from '../../../src/modules/bookings/application/cancel-booking-as-admin.js';
import type { AdminBookingDetail } from '../../../src/modules/bookings/domain/booking.js';
import {
  BookingAlreadyCancelledError,
  BookingAlreadyStartedError,
  BookingNotFoundError,
  CancellationReasonRequiredError,
} from '../../../src/modules/bookings/domain/booking-errors.js';
import type { AdminBookingRepository } from '../../../src/modules/bookings/domain/booking-repository.js';

const NOW = new Date('2026-12-01T10:30:00-03:00');
const ADMIN = { id: 'admin-1', name: 'Admin', role: 'admin' as const };

function detail(overrides: Partial<AdminBookingDetail> = {}): AdminBookingDetail {
  return {
    id: 'booking-1',
    type: 'booking',
    company: { id: 'company-a', name: 'A' },
    room: { id: 'room-1', name: 'Focus' },
    facility: { id: 'facility-1', name: 'Downtown' },
    blockType: null,
    notes: null,
    startsAt: new Date('2026-12-01T11:00:00-03:00'),
    endsAt: new Date('2026-12-01T12:00:00-03:00'),
    status: 'confirmed',
    createdBy: { id: 'user-a', name: 'Ana' },
    createdAt: NOW,
    cancellation: null,
    ...overrides,
  };
}

class InMemoryAdminRepository implements Pick<
  AdminBookingRepository,
  'findById' | 'cancelAsAdmin'
> {
  bookings: AdminBookingDetail[] = [detail()];
  lookups = 0;
  loseRaceTo: AdminBookingDetail | undefined;

  async findById(bookingId: string) {
    this.lookups += 1;
    return this.bookings.find((item) => item.id === bookingId);
  }

  async cancelAsAdmin(bookingId: string, _adminUserId: string, reason: string, now: Date) {
    if (this.loseRaceTo) {
      this.bookings = [this.loseRaceTo];
      return undefined;
    }
    const booking = this.bookings.find((item) => item.id === bookingId);
    if (!booking || booking.status !== 'confirmed' || booking.startsAt <= now) {
      return undefined;
    }
    const cancelled: AdminBookingDetail = {
      ...booking,
      status: 'cancelled',
      cancellation: { cancelledAt: now, cancelledBy: ADMIN, reason },
    };
    this.bookings = [cancelled];
    return cancelled;
  }
}

function setup() {
  const repository = new InMemoryAdminRepository();
  const cancel = cancelBookingAsAdmin({ repository, clock: () => NOW });
  return { repository, cancel };
}

describe('cancelBookingAsAdmin', () => {
  it('cancels a booking that has not started, with the trimmed reason', async () => {
    const { cancel } = setup();

    const booking = await cancel({
      bookingId: 'booking-1',
      adminUserId: ADMIN.id,
      reason: '  Mantenimiento de urgencia ',
    });

    expect(booking).toMatchObject({
      status: 'cancelled',
      cancellation: { cancelledBy: ADMIN, reason: 'Mantenimiento de urgencia' },
    });
  });

  it('rejects a booking that already started and keeps it confirmed', async () => {
    const { repository, cancel } = setup();
    repository.bookings = [
      detail({
        startsAt: new Date('2026-12-01T10:00:00-03:00'),
        endsAt: new Date('2026-12-01T11:00:00-03:00'),
      }),
    ];

    await expect(
      cancel({ bookingId: 'booking-1', adminUserId: ADMIN.id, reason: 'Emergencia' }),
    ).rejects.toBeInstanceOf(BookingAlreadyStartedError);
    expect(repository.bookings[0]?.status).toBe('confirmed');
  });

  it('rejects a booking that starts exactly now', async () => {
    const { repository, cancel } = setup();
    repository.bookings = [detail({ startsAt: NOW })];

    await expect(
      cancel({ bookingId: 'booking-1', adminUserId: ADMIN.id, reason: 'Emergencia' }),
    ).rejects.toBeInstanceOf(BookingAlreadyStartedError);
  });

  it('requires a reason before looking the booking up', async () => {
    const { repository, cancel } = setup();

    await expect(
      cancel({ bookingId: 'booking-1', adminUserId: ADMIN.id, reason: ' ' }),
    ).rejects.toBeInstanceOf(CancellationReasonRequiredError);
    expect(repository.lookups).toBe(0);
  });

  it('reports a missing booking', async () => {
    const { cancel } = setup();

    await expect(
      cancel({ bookingId: 'missing', adminUserId: ADMIN.id, reason: 'Motivo' }),
    ).rejects.toBeInstanceOf(BookingNotFoundError);
  });

  it('rejects a booking that was already cancelled', async () => {
    const { repository, cancel } = setup();
    repository.bookings = [
      detail({
        status: 'cancelled',
        cancellation: { cancelledAt: NOW, cancelledBy: ADMIN, reason: 'Antes' },
      }),
    ];

    await expect(
      cancel({ bookingId: 'booking-1', adminUserId: ADMIN.id, reason: 'Motivo' }),
    ).rejects.toBeInstanceOf(BookingAlreadyCancelledError);
  });

  it('reports the real reason when a concurrent request cancels first', async () => {
    const { repository, cancel } = setup();
    repository.loseRaceTo = detail({
      status: 'cancelled',
      cancellation: { cancelledAt: NOW, cancelledBy: ADMIN, reason: 'Otro' },
    });

    await expect(
      cancel({ bookingId: 'booking-1', adminUserId: ADMIN.id, reason: 'Motivo' }),
    ).rejects.toBeInstanceOf(BookingAlreadyCancelledError);
  });
});
