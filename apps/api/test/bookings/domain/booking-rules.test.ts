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

    it('accepts more than 8 hours without a maximum', () => {
      expect(violation(local(TUESDAY, '08:00'), local(TUESDAY, '16:30'))).toBeUndefined();
    });

    it('accepts a full business day without a maximum', () => {
      expect(violation(local(TUESDAY, '08:00'), local(TUESDAY, '20:00'))).toBeUndefined();
    });

    it('does not mention a maximum in the duration message without one', () => {
      expect(() =>
        validateBookingSchedule(
          { startsAt: local(TUESDAY, '10:00'), endsAt: local(TUESDAY, '10:00') },
          NOW,
        ),
      ).toThrow('A booking must last at least 30 minutes within the same day');
    });

    it('rejects a booking that ends on another day', () => {
      expect(violation(local(TUESDAY, '22:00'), local('2026-12-02', '02:00'))).toBe(
        'INVALID_DURATION',
      );
    });
  });

  describe('business hours', () => {
    it.each([
      ['at opening', '08:00', '09:00'],
      ['until closing', '19:30', '20:00'],
    ])('accepts a Friday booking %s', (_label, start, end) => {
      expect(violation(local('2026-12-04', start), local('2026-12-04', end))).toBeUndefined();
    });

    it('rejects a booking before opening', () => {
      expect(violation(local(TUESDAY, '07:30'), local(TUESDAY, '08:30'))).toBe(
        'OUTSIDE_BUSINESS_HOURS',
      );
    });

    it('rejects a booking after closing', () => {
      expect(violation(local(TUESDAY, '19:30'), local(TUESDAY, '20:30'))).toBe(
        'OUTSIDE_BUSINESS_HOURS',
      );
    });

    it.each([
      ['Saturday', '2026-12-05'],
      ['Sunday', '2026-12-06'],
    ])('rejects a booking on %s', (_label, date) => {
      expect(violation(local(date, '10:00'), local(date, '11:00'))).toBe('OUTSIDE_BUSINESS_HOURS');
    });
  });

  describe('past bookings', () => {
    const tenPastTen = local(TUESDAY, '10:10');

    it('rejects a booking that already started', () => {
      expect(violation(local(TUESDAY, '10:00'), local(TUESDAY, '11:00'), tenPastTen)).toBe(
        'BOOKING_IN_PAST',
      );
    });

    it('accepts the next slot', () => {
      expect(
        violation(local(TUESDAY, '10:30'), local(TUESDAY, '11:30'), tenPastTen),
      ).toBeUndefined();
    });
  });

  describe('booking window', () => {
    const wednesdayEvening = local('2026-12-02', '18:00');

    it('accepts a booking on day 90 at any business hour', () => {
      expect(
        violation(local('2027-03-02', '10:00'), local('2027-03-02', '11:00'), wednesdayEvening),
      ).toBeUndefined();
    });

    it('rejects a booking on day 91', () => {
      expect(
        violation(local('2027-03-03', '10:00'), local('2027-03-03', '11:00'), wednesdayEvening),
      ).toBe('BOOKING_TOO_FAR_AHEAD');
    });
  });

  describe('rule order', () => {
    it('reports only the first broken rule', () => {
      expect(violation(local(TUESDAY, '07:15'), local(TUESDAY, '07:45'))).toBe('INVALID_TIME_SLOT');
    });
  });

  describe('configured maximum duration', () => {
    const fourHours = { maxDurationMinutes: 240 };

    function limitedViolation(startsAt: Date, endsAt: Date): string | undefined {
      try {
        validateBookingSchedule({ startsAt, endsAt }, NOW, fourHours);
        return undefined;
      } catch (error) {
        if (error instanceof BookingRuleError) {
          return error.code;
        }
        throw error;
      }
    }

    it('accepts a booking equal to the maximum', () => {
      expect(limitedViolation(local(TUESDAY, '10:00'), local(TUESDAY, '14:00'))).toBeUndefined();
    });

    it('rejects a booking longer than the maximum', () => {
      expect(limitedViolation(local(TUESDAY, '10:00'), local(TUESDAY, '14:30'))).toBe(
        'INVALID_DURATION',
      );
    });

    it('treats a null maximum as no maximum', () => {
      expect(() =>
        validateBookingSchedule(
          { startsAt: local(TUESDAY, '08:00'), endsAt: local(TUESDAY, '20:00') },
          NOW,
          { maxDurationMinutes: null },
        ),
      ).not.toThrow();
    });
  });

  describe('custom maximum duration', () => {
    const fullDay = { maxDurationMinutes: 720 };

    function blockViolation(startsAt: Date, endsAt: Date, now = NOW): string | undefined {
      try {
        validateBookingSchedule({ startsAt, endsAt }, now, fullDay);
        return undefined;
      } catch (error) {
        if (error instanceof BookingRuleError) {
          return error.code;
        }
        throw error;
      }
    }

    it('accepts a full business day', () => {
      expect(blockViolation(local(TUESDAY, '08:00'), local(TUESDAY, '20:00'))).toBeUndefined();
    });

    it('rejects more than 12 hours before checking business hours', () => {
      expect(blockViolation(local(TUESDAY, '07:30'), local(TUESDAY, '20:00'))).toBe(
        'INVALID_DURATION',
      );
    });

    it('keeps the other rules', () => {
      expect(blockViolation(local(TUESDAY, '10:15'), local(TUESDAY, '11:00'))).toBe(
        'INVALID_TIME_SLOT',
      );
      expect(blockViolation(local('2026-12-05', '10:00'), local('2026-12-05', '11:00'))).toBe(
        'OUTSIDE_BUSINESS_HOURS',
      );
      expect(
        blockViolation(local(TUESDAY, '10:00'), local(TUESDAY, '11:00'), local(TUESDAY, '10:10')),
      ).toBe('BOOKING_IN_PAST');
      expect(blockViolation(local('2027-03-03', '10:00'), local('2027-03-03', '11:00'))).toBe(
        'BOOKING_TOO_FAR_AHEAD',
      );
    });

    it('states the maximum in the duration message', () => {
      expect(() =>
        validateBookingSchedule(
          { startsAt: local(TUESDAY, '07:30'), endsAt: local(TUESDAY, '20:00') },
          NOW,
          fullDay,
        ),
      ).toThrow('12 hours');
    });
  });
});
