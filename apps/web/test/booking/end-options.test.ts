import type { AvailabilityResponse, SlotStatus } from '@fontanella/shared';
import { describe, expect, it } from 'vitest';
import { endOptions } from '../../src/booking/end-options';
import { slotStart } from '../booking-fixtures';

const DATE = '2026-11-26';

function slots(statuses: Partial<Record<number, SlotStatus>> = {}) {
  return Array.from({ length: 24 }, (_, index) => ({
    startsAt: slotStart(DATE, index),
    status: statuses[index] ?? 'free',
  })) satisfies AvailabilityResponse['rooms'][number]['slots'];
}

describe('endOptions', () => {
  it('offers ends up to the next slot that is not free', () => {
    const options = endOptions(slots({ 7: 'occupied' }), 4);

    expect(options.map((option) => option.label)).toEqual(['10:30', '11:00', '11:30']);
    expect(options[0]?.endsAt).toBe(slotStart(DATE, 5));
  });

  it('stops at 8 hours', () => {
    const options = endOptions(slots(), 0);

    expect(options).toHaveLength(16);
    expect(options.at(-1)?.label).toBe('16:00');
  });

  it('ends at 20:00 for the last slot of the day', () => {
    const options = endOptions(slots(), 23);

    expect(options.map((option) => option.label)).toEqual(['20:00']);
    expect(options[0]?.endsAt).toBe('2026-11-26T23:00:00.000Z');
  });
});
