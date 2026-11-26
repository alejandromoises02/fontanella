import type { AvailabilityResponse, SlotStatus } from '@fontanella/shared';

const SLOT_MS = 30 * 60 * 1000;

type Slot = AvailabilityResponse['rooms'][number]['slots'][number];

export interface BookingRange {
  startsAt: string;
  endsAt: string;
}

export interface Segment {
  status: SlotStatus;
  startIndex: number;
  slotCount: number;
  startsAt: string;
  endsAt: string;
}

function contains(booking: BookingRange, slot: Slot): boolean {
  const start = Date.parse(slot.startsAt);
  return Date.parse(booking.startsAt) <= start && start < Date.parse(booking.endsAt);
}

export function buildSegments(slots: Slot[], ownBookings: BookingRange[]): Segment[] {
  const bookingFor = (slot: Slot) => ownBookings.find((booking) => contains(booking, slot));
  const segments: Segment[] = [];
  let index = 0;

  while (index < slots.length) {
    const slot = slots[index];
    if (!slot) {
      break;
    }
    let next = index + 1;
    if (slot.status !== 'free') {
      const booking = slot.status === 'own' ? bookingFor(slot) : undefined;
      while (next < slots.length) {
        const candidate = slots[next];
        if (!candidate || candidate.status !== slot.status) {
          break;
        }
        if (slot.status === 'own' && bookingFor(candidate) !== booking) {
          break;
        }
        next++;
      }
    }
    const last = slots[next - 1] ?? slot;
    segments.push({
      status: slot.status,
      startIndex: index,
      slotCount: next - index,
      startsAt: slot.startsAt,
      endsAt: new Date(Date.parse(last.startsAt) + SLOT_MS).toISOString(),
    });
    index = next;
  }

  return segments;
}
