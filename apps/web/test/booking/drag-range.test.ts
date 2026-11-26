import type { AvailabilityResponse, SlotStatus } from '@fontanella/shared';
import { describe, expect, it } from 'vitest';
import { dragRange } from '../../src/booking/drag-range';
import { slotStart } from '../booking-fixtures';

const DATE = '2026-11-26';
const AT = {
  '08:00': 0,
  '08:30': 1,
  '09:00': 2,
  '10:00': 4,
  '10:30': 5,
  '11:00': 6,
  '12:00': 8,
  '13:00': 10,
  '15:30': 15,
};

function slots(statuses: Partial<Record<number, SlotStatus>> = {}) {
  return Array.from({ length: 24 }, (_, index) => ({
    startsAt: slotStart(DATE, index),
    status: statuses[index] ?? 'free',
  })) satisfies AvailabilityResponse['rooms'][number]['slots'];
}

describe('dragRange', () => {
  it('extends down from the pressed slot to the target', () => {
    expect(dragRange(slots(), AT['08:30'], AT['15:30'], null)).toEqual({
      startIndex: AT['08:30'],
      endIndex: AT['15:30'],
    });
  });

  it('extends up from the pressed slot to the target', () => {
    expect(dragRange(slots(), AT['12:00'], AT['10:00'], null)).toEqual({
      startIndex: AT['10:00'],
      endIndex: AT['12:00'],
    });
  });

  it('stops before the first slot that is not free', () => {
    expect(dragRange(slots({ [AT['11:00']]: 'occupied' }), AT['09:00'], AT['13:00'], null)).toEqual(
      { startIndex: AT['09:00'], endIndex: AT['10:30'] },
    );
  });

  it('stops at the configured maximum', () => {
    expect(dragRange(slots(), AT['08:00'], AT['12:00'], 120)).toEqual({
      startIndex: AT['08:00'],
      endIndex: 3,
    });
  });

  it('keeps a single slot when the target is the pressed slot', () => {
    expect(dragRange(slots(), AT['10:00'], AT['10:00'], null)).toEqual({
      startIndex: AT['10:00'],
      endIndex: AT['10:00'],
    });
  });
});
