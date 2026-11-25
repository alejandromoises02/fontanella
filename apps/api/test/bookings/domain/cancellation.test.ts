import { describe, expect, it } from 'vitest';
import {
  BookingAlreadyCancelledError,
  BookingAlreadyStartedError,
} from '../../../src/modules/bookings/domain/booking-errors.js';
import { assertCancellable } from '../../../src/modules/bookings/domain/cancellation.js';

const NOW = new Date('2026-12-01T10:00:00-03:00');

function booking(status: 'confirmed' | 'cancelled', startsAt: string) {
  return { status, startsAt: new Date(startsAt) };
}

describe('assertCancellable', () => {
  it('accepts a confirmed booking that has not started', () => {
    expect(() =>
      assertCancellable(booking('confirmed', '2026-12-01T10:30:00-03:00'), NOW),
    ).not.toThrow();
  });

  it('rejects a cancelled booking', () => {
    expect(() => assertCancellable(booking('cancelled', '2026-12-02T10:00:00-03:00'), NOW)).toThrow(
      BookingAlreadyCancelledError,
    );
  });

  it.each([
    ['already started', '2026-12-01T09:30:00-03:00'],
    ['starting now', '2026-12-01T10:00:00-03:00'],
  ])('rejects a booking %s', (_label, startsAt) => {
    expect(() => assertCancellable(booking('confirmed', startsAt), NOW)).toThrow(
      BookingAlreadyStartedError,
    );
  });

  it('reports a cancelled booking before a started one', () => {
    expect(() => assertCancellable(booking('cancelled', '2026-12-01T09:00:00-03:00'), NOW)).toThrow(
      BookingAlreadyCancelledError,
    );
  });
});
