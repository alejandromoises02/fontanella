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
    const options = endOptions(slots({ 7: 'occupied' }), 4, null);

    expect(options.map((option) => option.label)).toEqual(['10:30', '11:00', '11:30']);
    expect(options[0]?.endsAt).toBe(slotStart(DATE, 5));
  });

  it('reaches the end of the day without a maximum', () => {
    const options = endOptions(slots(), 0, null);

    expect(options).toHaveLength(24);
    expect(options[0]?.label).toBe('08:30');
    expect(options.at(-1)?.label).toBe('20:00');
  });

  it('stops at the configured maximum', () => {
    const options = endOptions(slots(), 0, 240);

    expect(options).toHaveLength(8);
    expect(options.at(-1)?.label).toBe('12:00');
  });

  it('stops at the first slot that is not free before the maximum', () => {
    const options = endOptions(slots({ 2: 'own' }), 0, 240);

    expect(options.map((option) => option.label)).toEqual(['08:30', '09:00']);
  });

  it('ends at 20:00 for the last slot of the day', () => {
    const options = endOptions(slots(), 23, null);

    expect(options.map((option) => option.label)).toEqual(['20:00']);
    expect(options[0]?.endsAt).toBe('2026-11-26T23:00:00.000Z');
  });
});
