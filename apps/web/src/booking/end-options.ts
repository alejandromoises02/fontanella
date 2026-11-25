import type { AvailabilityResponse } from '@fontanella/shared';
import { formatTime } from './time';

const SLOT_MS = 30 * 60 * 1000;
const MAX_SLOTS = 16;

export interface EndOption {
  endsAt: string;
  label: string;
}

export function endOptions(
  slots: AvailabilityResponse['rooms'][number]['slots'],
  startIndex: number,
): EndOption[] {
  const options: EndOption[] = [];
  for (let offset = 0; offset < MAX_SLOTS; offset++) {
    const slot = slots[startIndex + offset];
    if (!slot || slot.status !== 'free') {
      break;
    }
    const endsAt = new Date(Date.parse(slot.startsAt) + SLOT_MS).toISOString();
    options.push({ endsAt, label: formatTime(endsAt) });
  }
  return options;
}
