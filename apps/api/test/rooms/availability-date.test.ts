import { describe, expect, it } from 'vitest';
import { validateAvailabilityDate } from '../../src/modules/rooms/availability-date.js';

const WEDNESDAY_EVENING = new Date('2026-12-02T18:00:00-03:00');

function failure(date: string, now = WEDNESDAY_EVENING): string | undefined {
  try {
    validateAvailabilityDate(date, now);
    return undefined;
  } catch (error) {
    return (error as { code?: string }).code;
  }
}

describe('validateAvailabilityDate', () => {
  it.each(['2026-12-02', '2027-03-02'])('accepts %s', (date) => {
    expect(failure(date)).toBeUndefined();
  });

  it('rejects a weekend day', () => {
    expect(failure('2026-12-05')).toBe('OUTSIDE_BUSINESS_HOURS');
  });

  it('rejects a past day', () => {
    expect(failure('2026-12-01')).toBe('BOOKING_IN_PAST');
  });

  it('rejects day 91', () => {
    expect(failure('2027-03-03')).toBe('BOOKING_TOO_FAR_AHEAD');
  });
});
