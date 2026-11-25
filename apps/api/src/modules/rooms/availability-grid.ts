import type { SlotStatus } from '@fontanella/shared';
import { localTimeToInstant } from '../bookings/domain/local-time.js';

const SLOT_MINUTES = 30;
const OPENING_MINUTES = 8 * 60;
const CLOSING_MINUTES = 20 * 60;

export interface GridRoom {
  id: string;
  name: string;
  capacity: number;
}

export interface OccupancyEntry {
  roomId: string;
  type: 'booking' | 'block';
  companyId: string | null;
  startsAt: Date;
  endsAt: Date;
  blockedUntil: Date;
}

export interface GridInput {
  date: string;
  rooms: GridRoom[];
  occupancy: OccupancyEntry[];
  viewerCompanyId: string | null;
  now: Date;
}

function overlaps(slotStart: number, slotEnd: number, from: Date, to: Date): boolean {
  return slotStart < to.getTime() && slotEnd > from.getTime();
}

function slotStatus(
  slotStart: number,
  slotEnd: number,
  entries: OccupancyEntry[],
  viewerCompanyId: string | null,
  now: Date,
): SlotStatus {
  if (slotStart < now.getTime()) {
    return 'past';
  }
  const inUse = entries.filter((item) => overlaps(slotStart, slotEnd, item.startsAt, item.endsAt));
  if (
    inUse.some(
      (item) =>
        item.type === 'booking' && item.companyId === viewerCompanyId && viewerCompanyId !== null,
    )
  ) {
    return 'own';
  }
  if (inUse.some((item) => item.type === 'block')) {
    return 'blocked';
  }
  const inBuffer = entries.some((item) =>
    overlaps(slotStart, slotEnd, item.endsAt, item.blockedUntil),
  );
  return inUse.length > 0 || inBuffer ? 'occupied' : 'free';
}

export function buildAvailabilityGrid({ date, rooms, occupancy, viewerCompanyId, now }: GridInput) {
  const slotStarts: number[] = [];
  for (let minutes = OPENING_MINUTES; minutes < CLOSING_MINUTES; minutes += SLOT_MINUTES) {
    slotStarts.push(localTimeToInstant(date, minutes).getTime());
  }
  const slotMs = SLOT_MINUTES * 60 * 1000;

  return rooms.map((room) => {
    const entries = occupancy.filter((item) => item.roomId === room.id);
    return {
      id: room.id,
      name: room.name,
      capacity: room.capacity,
      slots: slotStarts.map((start) => ({
        startsAt: new Date(start).toISOString(),
        status: slotStatus(start, start + slotMs, entries, viewerCompanyId, now),
      })),
    };
  });
}
