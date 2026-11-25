import { describe, expect, it } from 'vitest';
import {
  buildAvailabilityGrid,
  type OccupancyEntry,
} from '../../src/modules/rooms/availability-grid.js';

const DATE = '2026-12-01';
const NOW = new Date('2026-11-30T09:00:00-03:00');
const ROOM = { id: 'room-1', name: 'Focus', capacity: 4 };
const COMPANY_A = 'company-a';
const COMPANY_B = 'company-b';

function at(time: string) {
  return new Date(`${DATE}T${time}:00-03:00`);
}

function entry(
  overrides: Partial<OccupancyEntry> & Pick<OccupancyEntry, 'startsAt' | 'endsAt'>,
): OccupancyEntry {
  return {
    roomId: ROOM.id,
    type: 'booking',
    companyId: COMPANY_A,
    blockedUntil: overrides.endsAt,
    ...overrides,
  };
}

function statuses(
  occupancy: OccupancyEntry[],
  viewerCompanyId: string | null = COMPANY_A,
  now = NOW,
) {
  const [room] = buildAvailabilityGrid({
    date: DATE,
    rooms: [ROOM],
    occupancy,
    viewerCompanyId,
    now,
  });
  return Object.fromEntries(
    (room?.slots ?? []).map((slot) => [
      new Date(slot.startsAt).toLocaleTimeString('en-GB', {
        timeZone: 'America/Argentina/Buenos_Aires',
        hour: '2-digit',
        minute: '2-digit',
      }),
      slot.status,
    ]),
  );
}

describe('buildAvailabilityGrid', () => {
  it('returns 24 free slots from 08:00 to 19:30 for each room', () => {
    const [room] = buildAvailabilityGrid({
      date: DATE,
      rooms: [ROOM],
      occupancy: [],
      viewerCompanyId: COMPANY_A,
      now: NOW,
    });

    expect(room).toMatchObject({ id: ROOM.id, name: 'Focus', capacity: 4 });
    expect(room?.slots).toHaveLength(24);
    expect(room?.slots[0]).toEqual({ startsAt: '2026-12-01T11:00:00.000Z', status: 'free' });
    expect(room?.slots[23]).toEqual({ startsAt: '2026-12-01T22:30:00.000Z', status: 'free' });
    expect(room?.slots.every((slot) => slot.status === 'free')).toBe(true);
  });

  it('marks the viewer company bookings as own', () => {
    const grid = statuses([entry({ startsAt: at('10:00'), endsAt: at('11:00') })]);

    expect([grid['10:00'], grid['10:30'], grid['11:00']]).toEqual(['own', 'own', 'free']);
  });

  it('marks other company bookings as occupied', () => {
    const grid = statuses([
      entry({ companyId: COMPANY_B, startsAt: at('10:00'), endsAt: at('11:00') }),
    ]);

    expect([grid['10:00'], grid['10:30']]).toEqual(['occupied', 'occupied']);
  });

  it('marks room blocks as blocked', () => {
    const grid = statuses([
      entry({ type: 'block', companyId: null, startsAt: at('14:00'), endsAt: at('15:00') }),
    ]);

    expect([grid['14:00'], grid['14:30'], grid['15:00']]).toEqual(['blocked', 'blocked', 'free']);
  });

  it('marks the buffer after a booking as occupied', () => {
    const grid = statuses([
      entry({ startsAt: at('10:00'), endsAt: at('11:00'), blockedUntil: at('11:30') }),
    ]);

    expect([grid['10:30'], grid['11:00'], grid['11:30']]).toEqual(['own', 'occupied', 'free']);
  });

  it('marks slots that already started as past, even when they are own', () => {
    const grid = statuses(
      [entry({ startsAt: at('08:00'), endsAt: at('09:00') })],
      COMPANY_A,
      at('10:10'),
    );

    expect([grid['08:00'], grid['10:00'], grid['10:30']]).toEqual(['past', 'past', 'free']);
  });

  it('shows company bookings as occupied to the admin', () => {
    const grid = statuses([entry({ startsAt: at('10:00'), endsAt: at('11:00') })], null);

    expect(grid['10:00']).toBe('occupied');
  });
});
