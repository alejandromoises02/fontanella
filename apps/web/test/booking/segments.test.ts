import type { AvailabilityResponse, SlotStatus } from '@fontanella/shared';
import { describe, expect, it } from 'vitest';
import { buildSegments } from '../../src/booking/segments';
import { slotStart } from '../booking-fixtures';

const DATE = '2026-11-26';

function slots(statuses: Partial<Record<number, SlotStatus>> = {}) {
  return Array.from({ length: 24 }, (_, index) => ({
    startsAt: slotStart(DATE, index),
    status: statuses[index] ?? 'free',
  })) satisfies AvailabilityResponse['rooms'][number]['slots'];
}

function summary(segments: ReturnType<typeof buildSegments>) {
  return segments.map(
    ({ status, startIndex, slotCount }) => `${status}:${startIndex}+${slotCount}`,
  );
}

describe('buildSegments', () => {
  it('keeps every free slot as its own segment', () => {
    const segments = buildSegments(slots(), []);

    expect(segments).toHaveLength(24);
    expect(segments.every((segment) => segment.status === 'free' && segment.slotCount === 1)).toBe(
      true,
    );
  });

  it('splits two consecutive own bookings into two segments', () => {
    const own = {
      0: 'own',
      1: 'own',
      2: 'own',
      3: 'own',
      4: 'own',
      5: 'own',
      6: 'own',
      7: 'own',
    } as const;
    const segments = buildSegments(slots(own), [
      { startsAt: slotStart(DATE, 0), endsAt: slotStart(DATE, 4) },
      { startsAt: slotStart(DATE, 4), endsAt: slotStart(DATE, 8) },
    ]);

    expect(summary(segments).slice(0, 2)).toEqual(['own:0+4', 'own:4+4']);
    expect(segments[0]?.endsAt).toBe(slotStart(DATE, 4));
  });

  it('groups consecutive occupied, blocked and past slots by status', () => {
    const segments = buildSegments(
      slots({ 0: 'past', 1: 'past', 2: 'occupied', 3: 'occupied', 4: 'blocked', 5: 'occupied' }),
      [],
    );

    expect(summary(segments).slice(0, 4)).toEqual([
      'past:0+2',
      'occupied:2+2',
      'blocked:4+1',
      'occupied:5+1',
    ]);
  });

  it('groups own slots without a known booking', () => {
    const segments = buildSegments(slots({ 4: 'own', 5: 'own' }), []);

    expect(summary(segments)).toContain('own:4+2');
  });

  it('ends the last segment at the end of its last slot', () => {
    const segments = buildSegments(slots({ 22: 'occupied', 23: 'occupied' }), []);

    expect(segments.at(-1)).toMatchObject({ status: 'occupied', startIndex: 22, slotCount: 2 });
    expect(segments.at(-1)?.endsAt).toBe('2026-11-26T23:00:00.000Z');
  });

  it('keeps the booking id of own segments', () => {
    const segments = buildSegments(slots({ 4: 'own', 5: 'own' }), [
      { id: 'booking-1', startsAt: slotStart(DATE, 4), endsAt: slotStart(DATE, 6) },
    ]);

    expect(segments.find((segment) => segment.status === 'own')?.bookingId).toBe('booking-1');
  });
});
