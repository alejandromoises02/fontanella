import type { AdminBookingResponse, CompanyResponse } from '@fontanella/shared';
import { http, HttpResponse } from 'msw';
import { downtown, ROOM } from './booking-fixtures';

export const COMPANY = {
  atlas: { id: '70000000-0000-4000-8000-000000000001', name: 'Atlas Consulting' },
  brightline: { id: '70000000-0000-4000-8000-000000000002', name: 'Brightline Studio' },
  driftwood: { id: '70000000-0000-4000-8000-000000000004', name: 'Driftwood Logistics' },
} as const;

export const companies: CompanyResponse[] = [
  { ...COMPANY.atlas, createdAt: '2026-09-02T15:00:00.000Z' },
  { ...COMPANY.brightline, createdAt: '2026-09-02T15:00:00.000Z' },
  { ...COMPANY.driftwood, createdAt: '2026-09-16T15:00:00.000Z' },
];

const USER = {
  admin: { id: '11111111-1111-4111-8111-111111111111', name: 'Laura Fontanella' },
  ana: { id: '80000000-0000-4000-8000-000000000001', name: 'Ana Torres' },
  diego: { id: '80000000-0000-4000-8000-000000000004', name: 'Diego Paz' },
};

let sequence = 0;

export function adminRecord(overrides: Partial<AdminBookingResponse> = {}): AdminBookingResponse {
  sequence += 1;
  return {
    id: `90000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`,
    type: 'booking',
    company: { ...COMPANY.atlas },
    room: { id: ROOM.boardroom, name: 'Boardroom' },
    facility: { id: downtown.id, name: downtown.name },
    blockType: null,
    notes: null,
    startsAt: '2026-11-26T17:00:00.000Z',
    endsAt: '2026-11-26T17:30:00.000Z',
    status: 'confirmed',
    createdBy: USER.ana,
    createdAt: '2026-11-20T12:00:00.000Z',
    cancellation: null,
    ...overrides,
  };
}

export const maintenanceBlock = (): AdminBookingResponse =>
  adminRecord({
    type: 'block',
    company: null,
    room: { id: ROOM.focus, name: 'Focus' },
    blockType: 'maintenance',
    notes: 'Cambio de proyector',
    startsAt: '2026-11-27T12:00:00.000Z',
    endsAt: '2026-11-27T15:00:00.000Z',
    createdBy: USER.admin,
  });

export const cancelledByClient = (): AdminBookingResponse =>
  adminRecord({
    company: { ...COMPANY.driftwood },
    room: { id: ROOM.focus, name: 'Focus' },
    status: 'cancelled',
    createdBy: USER.diego,
    cancellation: {
      cancelledAt: '2026-11-25T12:00:00.000Z',
      cancelledBy: { ...USER.diego, role: 'client' },
      reason: null,
    },
  });

export const cancelledByAdmin = (reason = 'Mantenimiento de urgencia'): AdminBookingResponse =>
  adminRecord({
    status: 'cancelled',
    cancellation: {
      cancelledAt: '2026-11-25T12:00:00.000Z',
      cancelledBy: { ...USER.admin, role: 'admin' },
      reason,
    },
  });

export function adminBookingsHandler(
  items: AdminBookingResponse[] | (() => AdminBookingResponse[]) = [],
  options: { total?: number; onRequest?: (query: URLSearchParams) => void } = {},
) {
  return http.get('/api/v1/admin/bookings', ({ request }) => {
    const query = new URL(request.url).searchParams;
    options.onRequest?.(query);
    const list = typeof items === 'function' ? items() : items;
    return HttpResponse.json({
      items: list,
      page: Number(query.get('page') ?? 1),
      pageSize: Number(query.get('pageSize') ?? 20),
      total: options.total ?? list.length,
    });
  });
}

export function companiesHandler(list: CompanyResponse[] | (() => CompanyResponse[]) = companies) {
  return http.get('/api/v1/admin/companies', () =>
    HttpResponse.json({ items: typeof list === 'function' ? list() : list }),
  );
}
