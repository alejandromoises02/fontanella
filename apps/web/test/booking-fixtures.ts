import type { AvailabilityResponse, Facility, SlotStatus } from '@fontanella/shared';
import { http, HttpResponse } from 'msw';

export const ROOM = {
  focus: '20000000-0000-4000-8000-000000000001',
  studio: '20000000-0000-4000-8000-000000000002',
  boardroom: '20000000-0000-4000-8000-000000000003',
  harbor: '20000000-0000-4000-8000-000000000004',
  lighthouse: '20000000-0000-4000-8000-000000000005',
} as const;

export const downtown: Facility = {
  id: '10000000-0000-4000-8000-000000000001',
  name: 'Downtown',
  address: '1200 Main Street',
  rooms: [
    { id: ROOM.boardroom, name: 'Boardroom', capacity: 16 },
    { id: ROOM.focus, name: 'Focus', capacity: 4 },
    { id: ROOM.studio, name: 'Studio', capacity: 8 },
  ],
};

const riverside: Facility = {
  id: '10000000-0000-4000-8000-000000000002',
  name: 'Riverside',
  address: '45 River Road',
  rooms: [
    { id: ROOM.harbor, name: 'Harbor', capacity: 6 },
    { id: ROOM.lighthouse, name: 'Lighthouse', capacity: 12 },
  ],
};

export const facilities: Facility[] = [downtown, riverside];

const SLOTS_PER_DAY = 24;

export function slotStart(date: string, index: number): string {
  const start = Date.parse(`${date}T11:00:00.000Z`) + index * 30 * 60 * 1000;
  return new Date(start).toISOString();
}

export function availabilityFor(
  date: string,
  facility: Facility,
  statuses: Record<string, Partial<Record<number, SlotStatus>>> = {},
): AvailabilityResponse {
  return {
    date,
    facility: { id: facility.id, name: facility.name },
    rooms: facility.rooms.map((room) => ({
      ...room,
      slots: Array.from({ length: SLOTS_PER_DAY }, (_, index) => ({
        startsAt: slotStart(date, index),
        status: statuses[room.id]?.[index] ?? 'free',
      })),
    })),
  };
}

export function facilitiesHandler() {
  return http.get('/api/v1/facilities', () => HttpResponse.json(facilities));
}

export function availabilityHandler(
  statuses: Record<string, Partial<Record<number, SlotStatus>>> = {},
  onRequest?: (query: URLSearchParams) => void,
) {
  return http.get('/api/v1/availability', ({ request }) => {
    const query = new URL(request.url).searchParams;
    onRequest?.(query);
    const facility = facilities.find((item) => item.id === query.get('facilityId')) ?? downtown;
    return HttpResponse.json(
      availabilityFor(query.get('date') ?? '2026-11-26', facility, statuses),
    );
  });
}

export function bookingRulesHandler(maxDurationMinutes: number | null = null) {
  return http.get('/api/v1/booking-rules', () => HttpResponse.json({ maxDurationMinutes }));
}

interface Cancellation {
  cancelledAt: string;
  cancelledBy: 'company' | 'admin';
  reason: string | null;
}

export function ownBooking(
  roomId: string,
  startsAt: string,
  endsAt: string,
  cancellation: Cancellation | null = null,
) {
  const room = [...downtown.rooms, ...riverside.rooms].find((item) => item.id === roomId);
  return {
    id: `${roomId.slice(0, 8)}-0000-4000-8000-${startsAt.replace(/\D/g, '').slice(0, 12)}`,
    room: { id: roomId, name: room?.name ?? 'Room' },
    facility: { id: downtown.id, name: downtown.name },
    startsAt,
    endsAt,
    status: cancellation ? 'cancelled' : 'confirmed',
    createdAt: '2026-11-25T12:00:00.000Z',
    cancellation,
  };
}

export function ownBookingsHandler(bookings: ReturnType<typeof ownBooking>[] = []) {
  return http.get('/api/v1/bookings', () =>
    HttpResponse.json({ items: bookings, page: 1, pageSize: 100, total: bookings.length }),
  );
}
