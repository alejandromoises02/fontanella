import { describe, expect, it } from 'vitest';
import {
  type CompanyUsage,
  classifySegments,
  lowestOccupancySlots,
} from '../../src/modules/metrics/segments.js';

function usage(name: string, overrides: Partial<CompanyUsage> = {}): CompanyUsage {
  return {
    id: `id-${name}`,
    name,
    bookedHours: 40,
    previousBookedHours: 40,
    bookings: 10,
    cancelledBookings: 0,
    ...overrides,
  };
}

function namesIn(result: ReturnType<typeof classifySegments>, segment: string) {
  return result
    .find((entry) => entry.segment === segment)
    ?.companies.map((company) => company.name);
}

describe('classifySegments', () => {
  it('returns the four segments in a fixed order with their suggested action', () => {
    const result = classifySegments([usage('A')]);

    expect(result.map(({ segment, suggestedAction }) => ({ segment, suggestedAction }))).toEqual([
      { segment: 'top', suggestedAction: 'loyalty_discount' },
      { segment: 'declining', suggestedAction: 'retention_offer' },
      { segment: 'low_usage', suggestedAction: 'reactivation_incentive' },
      { segment: 'high_cancellation', suggestedAction: 'cancellation_policy_review' },
    ]);
  });

  it('puts the top quarter of companies by hours in top, at least one', () => {
    const companies = ['A', 'B', 'C', 'D', 'E'].map((name, index) =>
      usage(name, { bookedHours: 50 - index * 5 }),
    );

    expect(namesIn(classifySegments(companies), 'top')).toEqual(['A', 'B']);
    expect(namesIn(classifySegments(companies.slice(0, 4)), 'top')).toEqual(['A']);
  });

  it('leaves top empty when nobody booked', () => {
    const result = classifySegments([
      usage('A', { bookedHours: 0 }),
      usage('B', { bookedHours: 0 }),
    ]);

    expect(namesIn(result, 'top')).toEqual([]);
  });

  it('marks a drop to 70 % or less as declining', () => {
    const result = classifySegments([
      usage('Edge', { bookedHours: 28, previousBookedHours: 40 }),
      usage('Above', { bookedHours: 28.5, previousBookedHours: 40 }),
      usage('New', { bookedHours: 10, previousBookedHours: 0 }),
    ]);

    expect(namesIn(result, 'declining')).toEqual(['Edge']);
  });

  it('marks less than a quarter of the average hours, including zero, as low usage', () => {
    const result = classifySegments([
      usage('Big', { bookedHours: 141 }),
      usage('Edge', { bookedHours: 10 }),
      usage('Low', { bookedHours: 9 }),
      usage('Zero', { bookedHours: 0 }),
    ]);

    expect(namesIn(result, 'low_usage')).toEqual(['Low', 'Zero']);
  });

  it('marks 25 % cancellations with at least 4 bookings as high cancellation', () => {
    const result = classifySegments([
      usage('Edge', { bookings: 4, cancelledBookings: 1 }),
      usage('Few', { bookings: 3, cancelledBookings: 3 }),
      usage('Below', { bookings: 5, cancelledBookings: 1 }),
    ]);

    expect(namesIn(result, 'high_cancellation')).toEqual(['Edge']);
  });

  it('lets a company belong to several segments and reports its cancellation rate', () => {
    const result = classifySegments([
      usage('Both', {
        bookedHours: 100,
        previousBookedHours: 200,
        bookings: 8,
        cancelledBookings: 4,
      }),
      usage('Other', { bookedHours: 50 }),
    ]);

    expect(namesIn(result, 'top')).toEqual(['Both']);
    expect(namesIn(result, 'declining')).toEqual(['Both']);
    expect(result.find((entry) => entry.segment === 'high_cancellation')?.companies).toEqual([
      {
        id: 'id-Both',
        name: 'Both',
        bookedHours: 100,
        previousBookedHours: 200,
        cancellationRate: 0.5,
      },
    ]);
  });
});

describe('lowestOccupancySlots', () => {
  it('returns the three least occupied cells ordered by rate, weekday and time', () => {
    const cells = [
      { weekday: 2, startTime: '08:00', occupancyRate: 0 },
      { weekday: 1, startTime: '10:00', occupancyRate: 0.5 },
      { weekday: 1, startTime: '08:30', occupancyRate: 0 },
      { weekday: 1, startTime: '08:00', occupancyRate: 0 },
      { weekday: 5, startTime: '16:00', occupancyRate: 0.1 },
    ];

    expect(lowestOccupancySlots(cells)).toEqual([
      { weekday: 1, startTime: '08:00', occupancyRate: 0 },
      { weekday: 1, startTime: '08:30', occupancyRate: 0 },
      { weekday: 2, startTime: '08:00', occupancyRate: 0 },
    ]);
  });
});
