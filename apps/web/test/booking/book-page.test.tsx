import { screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  availabilityHandler,
  ownBooking,
  ownBookingsHandler,
  ROOM,
  slotStart,
} from '../booking-fixtures';
import { clientUser, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

const THURSDAY = '2026-11-26';

function freezeTime(iso: string) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(iso));
}

describe('Availability grid', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows every slot status and only lets free slots be chosen', async () => {
    server.use(
      sessionHandler(clientUser),
      availabilityHandler({
        [ROOM.boardroom]: { 0: 'past', 2: 'occupied', 3: 'blocked', 4: 'own' },
      }),
    );
    renderApp(`/?date=${THURSDAY}`);

    const grid = await screen.findByRole('region', { name: 'Disponibilidad' });

    expect(within(grid).getByText('Ocupado')).toBeInTheDocument();
    expect(within(grid).getByText('Bloqueado')).toBeInTheDocument();
    expect(within(grid).getByText('Tu reserva')).toBeInTheDocument();
    expect(within(grid).getByRole('button', { name: 'Boardroom, 08:30' })).toBeEnabled();
    expect(
      within(grid).queryByRole('button', { name: 'Boardroom, 08:00' }),
    ).not.toBeInTheDocument();
    expect(
      within(grid).queryByRole('button', { name: 'Boardroom, 09:00' }),
    ).not.toBeInTheDocument();
    expect(
      within(grid).queryByRole('button', { name: 'Boardroom, 10:00' }),
    ).not.toBeInTheDocument();
    expect(within(grid).getAllByRole('button')).toHaveLength(3 * 24 - 4);
  });

  it('shows two consecutive own bookings as two blocks with their times', async () => {
    const own = Object.fromEntries(
      Array.from({ length: 8 }, (_, index) => [index, 'own' as const]),
    );
    server.use(
      sessionHandler(clientUser),
      availabilityHandler({ [ROOM.boardroom]: own }),
      ownBookingsHandler([
        ownBooking(ROOM.boardroom, slotStart(THURSDAY, 0), slotStart(THURSDAY, 4)),
        ownBooking(ROOM.boardroom, slotStart(THURSDAY, 4), slotStart(THURSDAY, 8)),
      ]),
    );
    renderApp(`/?date=${THURSDAY}`);

    const grid = await screen.findByRole('region', { name: 'Disponibilidad' });

    expect(await within(grid).findByText('08:00 a 10:00')).toBeInTheDocument();
    expect(within(grid).getByText('10:00 a 12:00')).toBeInTheDocument();
    expect(within(grid).getAllByText('Tu reserva')).toHaveLength(2);
  });

  it('shows consecutive occupied slots as one block with its times', async () => {
    server.use(
      sessionHandler(clientUser),
      availabilityHandler({ [ROOM.boardroom]: { 2: 'occupied', 3: 'occupied', 4: 'occupied' } }),
    );
    renderApp(`/?date=${THURSDAY}`);

    const grid = await screen.findByRole('region', { name: 'Disponibilidad' });

    expect(within(grid).getAllByText('Ocupado')).toHaveLength(1);
    expect(within(grid).getByText('09:00 a 10:30')).toBeInTheDocument();
  });

  it('groups own slots by their times when the own bookings cannot be loaded', async () => {
    server.use(
      sessionHandler(clientUser),
      availabilityHandler({ [ROOM.boardroom]: { 4: 'own', 5: 'own' } }),
      http.get('/api/v1/bookings', () => HttpResponse.error()),
    );
    renderApp(`/?date=${THURSDAY}`);

    const grid = await screen.findByRole('region', { name: 'Disponibilidad' });

    expect(within(grid).getByText('Tu reserva')).toBeInTheDocument();
    expect(within(grid).getByText('10:00 a 11:00')).toBeInTheDocument();
  });

  it('shows slot times in Argentina time', async () => {
    server.use(sessionHandler(clientUser));
    renderApp(`/?date=${THURSDAY}`);

    const grid = await screen.findByRole('region', { name: 'Disponibilidad' });

    expect(within(grid).getByRole('button', { name: 'Boardroom, 09:00' })).toBeInTheDocument();
    expect(within(grid).getByRole('button', { name: 'Boardroom, 19:30' })).toBeInTheDocument();
    expect(
      within(grid).queryByRole('button', { name: 'Boardroom, 20:00' }),
    ).not.toBeInTheDocument();
  });

  it('shows the name, capacity and photo of each room, with the generic photo as fallback', async () => {
    server.use(
      sessionHandler(clientUser),
      http.get('/api/v1/facilities', () =>
        HttpResponse.json([
          {
            id: '10000000-0000-4000-8000-000000000001',
            name: 'Downtown',
            address: null,
            rooms: [
              { id: ROOM.boardroom, name: 'Boardroom', capacity: 16 },
              { id: '99999999-9999-4999-8999-999999999999', name: 'Nueva', capacity: 5 },
            ],
          },
        ]),
      ),
      http.get('/api/v1/availability', ({ request }) => {
        const date = new URL(request.url).searchParams.get('date');
        return HttpResponse.json({
          date,
          facility: { id: '10000000-0000-4000-8000-000000000001', name: 'Downtown' },
          rooms: [
            { id: ROOM.boardroom, name: 'Boardroom', capacity: 16, slots: [] },
            { id: '99999999-9999-4999-8999-999999999999', name: 'Nueva', capacity: 5, slots: [] },
          ],
        });
      }),
    );
    renderApp(`/?date=${THURSDAY}`);

    const boardroom = await screen.findByRole('img', { name: 'Boardroom' });
    const generic = screen.getByRole('img', { name: 'Nueva' });

    expect(boardroom).toHaveAttribute('src', '/rooms/boardroom.jpg');
    expect(generic).toHaveAttribute('src', '/rooms/generic.jpg');
    expect(screen.getByText('16 personas')).toBeInTheDocument();
    expect(screen.getByText('5 personas')).toBeInTheDocument();
  });

  it('opens on the next business day and on the first facility', async () => {
    freezeTime('2026-11-28T15:00:00.000Z');
    const queries: URLSearchParams[] = [];
    server.use(
      sessionHandler(clientUser),
      availabilityHandler({}, (query) => queries.push(query)),
    );
    const { router } = renderApp('/');

    await screen.findByRole('region', { name: 'Disponibilidad' });

    expect(queries.at(-1)?.get('date')).toBe('2026-11-30');
    expect(queries.at(-1)?.get('facilityId')).toBe('10000000-0000-4000-8000-000000000001');
    expect(screen.getByRole('combobox', { name: 'Instalación' })).toHaveValue('Downtown');
    expect(router.state.location.search).toBe('');
  });

  it('shows the rooms of another facility when it is chosen', async () => {
    server.use(sessionHandler(clientUser));
    const { user, router } = renderApp(`/?date=${THURSDAY}`);

    await screen.findByRole('img', { name: 'Boardroom' });
    await user.click(screen.getByRole('combobox', { name: 'Instalación' }));
    await user.click(await screen.findByRole('option', { name: 'Riverside' }));

    expect(await screen.findByRole('img', { name: 'Harbor' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Lighthouse' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Boardroom' })).not.toBeInTheDocument();
    expect(router.state.location.search).toContain('facility=10000000-0000-4000-8000-000000000002');
  });

  it('does not let weekends, past days or days after the 90th be chosen', async () => {
    freezeTime('2026-11-26T15:00:00.000Z');
    server.use(sessionHandler(clientUser));
    const { user } = renderApp('/');

    await screen.findByRole('region', { name: 'Disponibilidad' });
    await user.click(screen.getByRole('button', { name: 'Fecha' }));

    expect(await screen.findByRole('button', { name: 'sábado, 28 de noviembre' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'miércoles, 25 de noviembre' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'viernes, 27 de noviembre' })).toBeEnabled();
  });

  it('closes the calendar with its close button', async () => {
    freezeTime('2026-11-26T15:00:00.000Z');
    server.use(sessionHandler(clientUser));
    const { user } = renderApp('/');

    await screen.findByRole('region', { name: 'Disponibilidad' });
    await user.click(screen.getByRole('button', { name: 'Fecha' }));
    await screen.findByRole('button', { name: 'viernes, 27 de noviembre' });

    await user.click(screen.getByRole('button', { name: 'Cerrar calendario' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'viernes, 27 de noviembre' }),
      ).not.toBeInTheDocument(),
    );
  });

  it('keeps the grid while the availability of another date loads', async () => {
    server.use(sessionHandler(clientUser));
    const { user } = renderApp(`/?date=${THURSDAY}`);

    await screen.findByRole('region', { name: 'Disponibilidad' });
    server.use(
      http.get('/api/v1/availability', async () => {
        await delay('infinite');
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Fecha' }));
    await user.click(await screen.findByRole('button', { name: 'viernes, 27 de noviembre' }));

    expect(screen.getByRole('region', { name: 'Disponibilidad' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Cargando')).not.toBeInTheDocument();
  });

  it('shows the "Ahora" line on today', async () => {
    freezeTime('2026-11-26T12:10:00.000Z');
    server.use(sessionHandler(clientUser));
    renderApp(`/?date=${THURSDAY}`);

    expect(await screen.findByText('Ahora 09:10')).toBeInTheDocument();
  });

  it('does not show the "Ahora" line on another day', async () => {
    freezeTime('2026-11-26T12:10:00.000Z');
    server.use(sessionHandler(clientUser));
    renderApp('/?date=2026-11-27');

    await screen.findByRole('region', { name: 'Disponibilidad' });

    expect(screen.queryByText(/^Ahora/)).not.toBeInTheDocument();
  });

  it('shows the error with a retry button when the availability cannot be loaded', async () => {
    server.use(
      sessionHandler(clientUser),
      http.get('/api/v1/availability', () => HttpResponse.error()),
    );
    const { user } = renderApp(`/?date=${THURSDAY}`);

    expect(
      await screen.findByText(
        'No se pudo conectar con el servidor. Revise su conexión y vuelva a intentarlo.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Disponibilidad' })).not.toBeInTheDocument();

    server.use(availabilityHandler());
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('region', { name: 'Disponibilidad' })).toBeInTheDocument();
  });
});
