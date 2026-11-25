import { describe, expect, it } from 'vitest';
import { cancelBooking } from '../../../src/modules/bookings/application/cancel-booking.js';
import type { BookingDetail } from '../../../src/modules/bookings/domain/booking.js';
import {
  BookingAlreadyCancelledError,
  BookingNotFoundError,
} from '../../../src/modules/bookings/domain/booking-errors.js';
import type { CompanyBookingRepository } from '../../../src/modules/bookings/domain/booking-repository.js';

const NOW = new Date('2026-11-30T09:00:00-03:00');
const COMPANY_A = 'company-a';
const COMPANY_B = 'company-b';
const USER_ID = 'user-a';

function detail(overrides: Partial<BookingDetail> = {}): BookingDetail {
  return {
    id: 'booking-1',
    roomId: 'room-1',
    companyId: COMPANY_A,
    createdByUserId: USER_ID,
    startsAt: new Date('2026-12-01T10:00:00-03:00'),
    endsAt: new Date('2026-12-01T11:00:00-03:00'),
    status: 'confirmed',
    createdAt: NOW,
    room: { id: 'room-1', name: 'Focus' },
    facility: { id: 'facility-1', name: 'Downtown' },
    cancellation: null,
    ...overrides,
  };
}

class InMemoryBookingRepository implements Pick<
  CompanyBookingRepository,
  'findForCompany' | 'cancelForCompany'
> {
  bookings: BookingDetail[] = [detail()];
  loseRaceTo: BookingDetail | undefined;

  async findForCompany(companyId: string, bookingId: string) {
    return this.bookings.find((item) => item.id === bookingId && item.companyId === companyId);
  }

  async cancelForCompany(companyId: string, bookingId: string, _userId: string, now: Date) {
    if (this.loseRaceTo) {
      this.bookings = [this.loseRaceTo];
      return undefined;
    }
    const booking = await this.findForCompany(companyId, bookingId);
    if (!booking || booking.status !== 'confirmed' || booking.startsAt <= now) {
      return undefined;
    }
    const cancelled: BookingDetail = {
      ...booking,
      status: 'cancelled',
      cancellation: { cancelledAt: now, cancelledBy: 'company', reason: null },
    };
    this.bookings = this.bookings.map((item) => (item.id === bookingId ? cancelled : item));
    return cancelled;
  }
}

function setup() {
  const repository = new InMemoryBookingRepository();
  const cancel = cancelBooking({ repository, clock: () => NOW });
  return { repository, cancel };
}

describe('cancelBooking', () => {
  it('cancels a future booking of the company', async () => {
    const { cancel } = setup();

    const booking = await cancel({ companyId: COMPANY_A, bookingId: 'booking-1', userId: USER_ID });

    expect(booking).toMatchObject({
      status: 'cancelled',
      cancellation: { cancelledBy: 'company', reason: null },
    });
  });

  it.each([
    ['a missing booking', COMPANY_A, 'missing'],
    ['a booking of another company', COMPANY_B, 'booking-1'],
  ])('reports %s as not found', async (_label, companyId, bookingId) => {
    const { cancel } = setup();

    await expect(cancel({ companyId, bookingId, userId: USER_ID })).rejects.toBeInstanceOf(
      BookingNotFoundError,
    );
  });

  it('reports the real reason when a concurrent request cancels first', async () => {
    const { repository, cancel } = setup();
    repository.loseRaceTo = detail({
      status: 'cancelled',
      cancellation: { cancelledAt: NOW, cancelledBy: 'company', reason: null },
    });

    await expect(
      cancel({ companyId: COMPANY_A, bookingId: 'booking-1', userId: USER_ID }),
    ).rejects.toBeInstanceOf(BookingAlreadyCancelledError);
  });
});
