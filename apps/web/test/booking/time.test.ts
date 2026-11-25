import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatLongDate,
  formatTime,
  initialBookingDate,
  isSelectableDate,
  todayInArgentina,
} from '../../src/booking/time';

describe('time helpers', () => {
  it('formats a slot start in Argentina time', () => {
    expect(formatTime('2026-11-26T12:00:00.000Z')).toBe('09:00');
    expect(formatTime('2026-11-26T22:30:00.000Z')).toBe('19:30');
  });

  it('returns today in Argentina, which can differ from the UTC date', () => {
    expect(todayInArgentina(new Date('2026-11-27T01:30:00.000Z'))).toBe('2026-11-26');
    expect(todayInArgentina(new Date('2026-11-26T12:00:00.000Z'))).toBe('2026-11-26');
  });

  it('adds days to a date string', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-11-26', 90)).toBe('2027-02-24');
  });

  it('opens on today when it is a business day, otherwise on the next one', () => {
    expect(initialBookingDate(new Date('2026-11-26T12:00:00.000Z'))).toBe('2026-11-26');
    expect(initialBookingDate(new Date('2026-11-28T12:00:00.000Z'))).toBe('2026-11-30');
    expect(initialBookingDate(new Date('2026-11-29T12:00:00.000Z'))).toBe('2026-11-30');
  });

  it('only allows business days between today and 90 days ahead', () => {
    const today = '2026-11-26';

    expect(isSelectableDate('2026-11-26', today)).toBe(true);
    expect(isSelectableDate('2026-11-28', today)).toBe(false);
    expect(isSelectableDate('2026-11-29', today)).toBe(false);
    expect(isSelectableDate('2026-11-25', today)).toBe(false);
    expect(isSelectableDate('2027-02-24', today)).toBe(true);
    expect(isSelectableDate('2027-02-25', today)).toBe(false);
  });

  it('formats a long Spanish date', () => {
    expect(formatLongDate('2026-11-26')).toBe('jueves, 26 de noviembre');
  });
});
