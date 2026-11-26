import { describe, expect, it } from 'vitest';
import { periodFor, periodLabel, previousPeriod } from '../../src/admin/metrics/metrics-period';

describe('metrics period', () => {
  it('ends the preset periods the day before today', () => {
    expect(periodFor('4w', '2026-11-26')).toEqual({ from: '2026-10-29', to: '2026-11-25' });
    expect(periodFor('7d', '2026-11-26')).toEqual({ from: '2026-11-19', to: '2026-11-25' });
    expect(periodFor('3m', '2026-11-26')).toEqual({ from: '2026-08-28', to: '2026-11-25' });
  });

  it('computes the previous period with the same number of days', () => {
    expect(previousPeriod({ from: '2026-10-29', to: '2026-11-25' })).toEqual({
      from: '2026-10-01',
      to: '2026-10-28',
    });
  });

  it('describes a period across months and within a month', () => {
    expect(periodLabel({ from: '2026-10-29', to: '2026-11-25' })).toBe(
      '29 de octubre al 25 de noviembre',
    );
    expect(periodLabel({ from: '2026-10-01', to: '2026-10-28' })).toBe('1 al 28 de octubre');
  });
});
