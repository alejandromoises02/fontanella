import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  localTimeToInstant,
} from '../../../src/modules/bookings/domain/local-time.js';

describe('local time helpers', () => {
  it('converts a local date and minutes of day to a UTC instant', () => {
    expect(localTimeToInstant('2026-12-01', 8 * 60)).toEqual(new Date('2026-12-01T11:00:00Z'));
    expect(localTimeToInstant('2026-12-01', 19 * 60 + 30)).toEqual(
      new Date('2026-12-01T22:30:00Z'),
    );
  });

  it('adds days to a local date across months and years', () => {
    expect(addLocalDays('2026-12-30', 3)).toBe('2027-01-02');
  });
});
