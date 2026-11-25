import { describe, expect, it } from 'vitest';
import { BookingRuleError } from '../../../src/modules/bookings/domain/booking-rule-error.js';
import { validateBookingSchedule } from '../../../src/modules/bookings/domain/booking-rules.js';

const NOW = local('2026-11-30', '09:00');
const TUESDAY = '2026-12-01';

function local(date: string, time: string): Date {
  const withSeconds = time.length === 5 ? `${time}:00` : time;
  return new Date(`${date}T${withSeconds}-03:00`);
}

function violation(startsAt: Date, endsAt: Date, now = NOW): string | undefined {
  try {
    validateBookingSchedule({ startsAt, endsAt }, now);
    return undefined;
  } catch (error) {
    if (error instanceof BookingRuleError) {
      return error.code;
    }
    throw error;
  }
}

describe('booking schedule rules', () => {
  describe('local time', () => {
    it('evaluates UTC instants in Argentina time', () => {
      expect(
        violation(new Date('2026-12-01T11:00:00Z'), new Date('2026-12-01T12:00:00Z')),
      ).toBeUndefined();
    });
  });

  describe('30 minute slots', () => {
    it('accepts slot aligned times', () => {
      expect(violation(local(TUESDAY, '10:00'), local(TUESDAY, '11:30'))).toBeUndefined();
    });

    it('rejects a minute outside a slot', () => {
      expect(violation(local(TUESDAY, '10:15'), local(TUESDAY, '11:00'))).toBe('INVALID_TIME_SLOT');
    });

    it('rejects seconds in the schedule', () => {
      expect(violation(local(TUESDAY, '10:00'), local(TUESDAY, '11:00:30'))).toBe(
        'INVALID_TIME_SLOT',
      );
    });
  });

  describe('duration', () => {
    it.each([
      ['30 minutes', '10:00', '10:30'],
      ['8 hours', '09:00', '17:00'],
    ])('accepts %s', (_label, start, end) => {
      expect(violation(local(TUESDAY, start), local(TUESDAY, end))).toBeUndefined();
    });

    it.each([
      ['equal to', '10:00'],
      ['before', '09:30'],
    ])('rejects an end %s the start', (_label, end) => {
      expect(violation(local(TUESDAY, '10:00'), local(TUESDAY, end))).toBe('INVALID_DURATION');
    });

    it('rejects more than 8 hours', () => {
      expect(violation(local(TUESDAY, '08:00'), local(TUESDAY, '16:30'))).toBe('INVALID_DURATION');
    });

    it('rejects a booking that ends on another day', () => {
      expect(violation(local(TUESDAY, '22:00'), local('2026-12-02', '02:00'))).toBe(
        'INVALID_DURATION',
      );
    });
  });
});
