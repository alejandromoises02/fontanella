import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownBooking, ROOM, slotStart } from '../booking-fixtures';
import { clientUser, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

const THURSDAY = '2026-11-26';

function freezeTime(iso: string) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(iso));
}

function bookingsHandler(
  respond: (
    query: URLSearchParams,
  ) => ReturnType<typeof ownBooking>[] | { items: ReturnType<typeof ownBooking>[]; total: number },
  onRequest?: (query: URLSearchParams) => void,
) {
  return http.get('/api/v1/bookings', ({ request }) => {
    const query = new URL(request.url).searchParams;
    onRequest?.(query);
    const result = respond(query);
    const { items, total } = Array.isArray(result)
      ? { items: result, total: result.length }
      : result;
    return HttpResponse.json({
      items,
      page: Number(query.get('page') ?? 1),
      pageSize: Number(query.get('pageSize') ?? 20),
      total,
    });
  });
}

describe('My bookings', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists the upcoming bookings with their date, time, room and facility', async () => {
    freezeTime('2026-11-25T15:00:00.000Z');
    const queries: URLSearchParams[] = [];
    server.use(
      sessionHandler(clientUser),
      bookingsHandler(
        () => [ownBooking(ROOM.boardroom, slotStart(THURSDAY, 4), slotStart(THURSDAY, 6))],
        (query) => queries.push(query),
      ),
    );
    renderApp('/my-bookings');

    const list = await screen.findByRole('list', { name: 'Reservas' });
    const item = within(list).getByRole('listitem');

    expect(within(item).getByText('jueves, 26 de noviembre')).toBeInTheDocument();
    expect(within(item).getByText('10:00 a 11:00')).toBeInTheDocument();
    expect(within(item).getByText('Boardroom')).toBeInTheDocument();
    expect(within(item).getByText('Downtown')).toBeInTheDocument();
    expect(queries.at(-1)?.get('status')).toBe('confirmed');
    expect(queries.at(-1)?.get('from')).toBe('2026-11-25');
  });

  it('invites to book when there are no upcoming bookings', async () => {
    server.use(
      sessionHandler(clientUser),
      bookingsHandler(() => []),
    );
    renderApp('/my-bookings');

    expect(await screen.findByText('No tiene reservas próximas.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reservar una sala' })).toHaveAttribute('href', '/');
  });

  it('shows who cancelled each cancelled booking and the reason', async () => {
    const queries: URLSearchParams[] = [];
    server.use(
      sessionHandler(clientUser),
      bookingsHandler(
        () => [
          ownBooking(ROOM.boardroom, slotStart(THURSDAY, 4), slotStart(THURSDAY, 6), {
            cancelledAt: '2026-11-25T12:00:00.000Z',
            cancelledBy: 'admin',
            reason: 'Mantenimiento de urgencia',
          }),
          ownBooking(ROOM.focus, slotStart(THURSDAY, 8), slotStart(THURSDAY, 9), {
            cancelledAt: '2026-11-25T12:00:00.000Z',
            cancelledBy: 'company',
            reason: null,
          }),
        ],
        (query) => queries.push(query),
      ),
    );
    const { user } = renderApp('/my-bookings');

    await screen.findByRole('list', { name: 'Reservas' });
    await user.click(screen.getByRole('radio', { name: 'Canceladas' }));

    expect(await screen.findByText('Cancelada por la administración')).toBeInTheDocument();
    expect(screen.getByText('Mantenimiento de urgencia')).toBeInTheDocument();
    expect(screen.getByText('Cancelada por su empresa')).toBeInTheDocument();
    expect(queries.at(-1)?.get('status')).toBe('cancelled');
  });

  it('pages through more than 20 bookings', async () => {
    const all = Array.from({ length: 25 }, (_, index) =>
      ownBooking(
        ROOM.boardroom,
        slotStart(THURSDAY, index % 24),
        slotStart(THURSDAY, (index % 24) + 1),
      ),
    );
    const pages: string[] = [];
    server.use(
      sessionHandler(clientUser),
      bookingsHandler(
        (query) => {
          const page = Number(query.get('page') ?? 1);
          return { items: all.slice((page - 1) * 20, page * 20), total: all.length };
        },
        (query) => pages.push(query.get('page') ?? ''),
      ),
    );
    const { user } = renderApp('/my-bookings');

    const list = await screen.findByRole('list', { name: 'Reservas' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(20);

    await user.click(screen.getByRole('button', { name: '2' }));

    await vi.waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Reservas' })).getAllByRole('listitem'),
      ).toHaveLength(5),
    );
    expect(pages.at(-1)).toBe('2');
  });

  it('goes back to the last page with bookings when the current page is empty', async () => {
    const all = Array.from({ length: 20 }, (_, index) =>
      ownBooking(ROOM.boardroom, slotStart(THURSDAY, index), slotStart(THURSDAY, index + 1)),
    );
    server.use(
      sessionHandler(clientUser),
      bookingsHandler((query) => {
        const page = Number(query.get('page') ?? 1);
        return { items: all.slice((page - 1) * 20, page * 20), total: all.length };
      }),
    );
    const { router } = renderApp('/my-bookings?page=2');

    const list = await screen.findByRole('list', { name: 'Reservas' });

    expect(within(list).getAllByRole('listitem')).toHaveLength(20);
    expect(screen.queryByText('No tiene reservas próximas.')).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });
});
