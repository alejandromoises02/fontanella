import { describe, expect, it } from 'vitest';
import { buildPeriod, previousPeriod } from '../../src/modules/metrics/metrics-period.js';

describe('metrics period', () => {
  it('converts local dates into an instant range that includes the last day', () => {
    const period = buildPeriod('2026-12-01', '2026-12-07');

    expect(period.startsAt).toEqual(new Date('2026-12-01T00:00:00-03:00'));
    expect(period.endsBefore).toEqual(new Date('2026-12-08T00:00:00-03:00'));
    expect(period.days).toBe(7);
  });

  it('counts business days and each weekday', () => {
    const period = buildPeriod('2026-11-30', '2026-12-13');

    expect(period.businessDays).toBe(10);
    expect(period.weekdayCounts).toEqual({ 1: 2, 2: 2, 3: 2, 4: 2, 5: 2 });
  });

  it('has no business days on a weekend', () => {
    const period = buildPeriod('2026-12-05', '2026-12-06');

    expect(period.businessDays).toBe(0);
    expect(period.weekdayCounts).toEqual({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
  });

  it('builds the previous period with the same length across a month change', () => {
    const previous = previousPeriod(buildPeriod('2026-12-01', '2026-12-28'));

    expect(previous.from).toBe('2026-11-03');
    expect(previous.to).toBe('2026-11-30');
    expect(previous.days).toBe(28);
    expect(previous.endsBefore).toEqual(new Date('2026-12-01T00:00:00-03:00'));
  });
});
