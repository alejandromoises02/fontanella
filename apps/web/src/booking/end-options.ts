import type { AvailabilityResponse } from '@fontanella/shared';
import { formatTime } from './time';

const SLOT_MINUTES = 30;
const SLOT_MS = SLOT_MINUTES * 60 * 1000;

export interface EndOption {
  endsAt: string;
  label: string;
}

export function endOptions(
  slots: AvailabilityResponse['rooms'][number]['slots'],
  startIndex: number,
  maxDurationMinutes: number | null,
): EndOption[] {
  const maxSlots =
    maxDurationMinutes === null ? Number.POSITIVE_INFINITY : maxDurationMinutes / SLOT_MINUTES;
  const options: EndOption[] = [];
  for (let offset = 0; offset < maxSlots; offset++) {
    const slot = slots[startIndex + offset];
    if (!slot || slot.status !== 'free') {
      break;
    }
    const endsAt = new Date(Date.parse(slot.startsAt) + SLOT_MS).toISOString();
    options.push({ endsAt, label: formatTime(endsAt) });
  }
  return options;
}
