import type { AvailabilityResponse } from '@fontanella/shared';

const SLOT_MINUTES = 30;

export interface SlotRange {
  startIndex: number;
  endIndex: number;
}

export function dragRange(
  slots: AvailabilityResponse['rooms'][number]['slots'],
  anchorIndex: number,
  targetIndex: number,
  maxDurationMinutes: number | null,
): SlotRange {
  const step = targetIndex >= anchorIndex ? 1 : -1;
  const maxSlots =
    maxDurationMinutes === null ? Number.POSITIVE_INFINITY : maxDurationMinutes / SLOT_MINUTES;
  let edge = anchorIndex;

  while (edge !== targetIndex && Math.abs(edge + step - anchorIndex) + 1 <= maxSlots) {
    if (slots[edge + step]?.status !== 'free') {
      break;
    }
    edge += step;
  }

  return step > 0
    ? { startIndex: anchorIndex, endIndex: edge }
    : { startIndex: edge, endIndex: anchorIndex };
}
