import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  availabilityFor,
  downtown,
  ownBooking,
  ownBookingsHandler,
  ROOM,
  slotStart,
} from '../booking-fixtures';
import { apiErrorBody, clientUser, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

const THURSDAY = '2026-11-26';
const booking = ownBooking(ROOM.boardroom, slotStart(THURSDAY, 4), slotStart(THURSDAY, 6));

function listSequence(...responses: ReturnType<typeof ownBooking>[][]) {
  let calls = 0;
  const handler = http.get('/api/v1/bookings', () => {
    const items = responses[Math.min(calls, responses.length - 1)] ?? [];
    calls += 1;
    return HttpResponse.json({ items, page: 1, pageSize: 20, total: items.length });
  });
  return { handler, calls: () => calls };
}

function cancelled() {
  return {
    ...booking,
    status: 'cancelled',
    cancellation: { cancelledAt: '2026-11-25T12:00:00.000Z', cancelledBy: 'company', reason: null },
  };
}

function freezeBeforeBooking() {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T11:00:00.000Z'));
}

async function openCancelDialog() {
  const rendered = renderApp('/my-bookings');
  const list = await screen.findByRole('list', { name: 'Reservas' });
  await rendered.user.click(within(list).getByRole('button', { name: 'Cancelar reserva' }));
  const dialog = await screen.findByRole('dialog', { name: 'Cancelar reserva' });
  return { ...rendered, dialog };
}

describe('Cancel a booking from my bookings', () => {
  beforeEach(freezeBeforeBooking);

  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks for confirmation, cancels and removes the booking from the upcoming list', async () => {
    let posts = 0;
    const list = listSequence([booking], []);
    server.use(
      sessionHandler(clientUser),
      list.handler,
      http.post(`/api/v1/bookings/${booking.id}/cancel`, () => {
        posts += 1;
        return HttpResponse.json(cancelled());
      }),
    );
    const { user, dialog } = await openCancelDialog();

    expect(within(dialog).getByText('Boardroom')).toBeInTheDocument();
    expect(within(dialog).getByText('jueves, 26 de noviembre')).toBeInTheDocument();
    expect(within(dialog).getByText('10:00 a 11:00')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Cancelar reserva' }));

    expect(await screen.findByText('Reserva cancelada')).toBeInTheDocument();
    expect(
      screen.getByText('Boardroom vuelve a estar disponible de 10:00 a 11:00.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('No tiene reservas próximas.')).toBeInTheDocument();
    expect(posts).toBe(1);
  });

  it('goes back without sending anything', async () => {
    let posts = 0;
    server.use(
      sessionHandler(clientUser),
      ownBookingsHandler([booking]),
      http.post(`/api/v1/bookings/${booking.id}/cancel`, () => {
        posts += 1;
        return HttpResponse.json(cancelled());
      }),
    );
    const { user, dialog } = await openCancelDialog();

    await user.click(within(dialog).getByRole('button', { name: 'Volver' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(posts).toBe(0);
    expect(screen.getByRole('list', { name: 'Reservas' })).toHaveTextContent('Boardroom');
  });

  it('does not offer to cancel a booking that already started', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-26T13:30:00.000Z'));
    server.use(sessionHandler(clientUser), ownBookingsHandler([booking]));
    renderApp('/my-bookings');

    const list = await screen.findByRole('list', { name: 'Reservas' });

    expect(within(list).getByText('Boardroom')).toBeInTheDocument();
    expect(
      within(list).queryByRole('button', { name: 'Cancelar reserva' }),
    ).not.toBeInTheDocument();
  });

  it('shows the translated message and refreshes the list when it was already cancelled', async () => {
    const list = listSequence([booking], []);
    server.use(
      sessionHandler(clientUser),
      list.handler,
      http.post(`/api/v1/bookings/${booking.id}/cancel`, () =>
        HttpResponse.json(apiErrorBody('BOOKING_ALREADY_CANCELLED'), { status: 409 }),
      ),
    );
    const { user, dialog } = await openCancelDialog();

    await user.click(within(dialog).getByRole('button', { name: 'Cancelar reserva' }));

    expect(await screen.findByText('La reserva ya estaba cancelada.')).toBeInTheDocument();
    await waitFor(() => expect(list.calls()).toBe(2));
  });
});

describe('Cancel a booking from the grid', () => {
  beforeEach(freezeBeforeBooking);

  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens the booking from its block, cancels it and shows the slots free again', async () => {
    let availabilityCalls = 0;
    server.use(
      sessionHandler(clientUser),
      ownBookingsHandler([booking]),
      http.get('/api/v1/availability', () => {
        availabilityCalls += 1;
        const statuses: Parameters<typeof availabilityFor>[2] =
          availabilityCalls === 1 ? { [ROOM.boardroom]: { 4: 'own', 5: 'own' } } : {};
        return HttpResponse.json(availabilityFor(THURSDAY, downtown, statuses));
      }),
      http.post(`/api/v1/bookings/${booking.id}/cancel`, () => HttpResponse.json(cancelled())),
    );
    const { user } = renderApp(`/?date=${THURSDAY}`);

    const grid = await screen.findByRole('region', { name: 'Disponibilidad' });
    await user.click(
      await within(grid).findByRole('button', { name: 'Tu reserva, Boardroom, de 10:00 a 11:00' }),
    );
    const detail = await screen.findByRole('dialog', { name: 'Detalle de la reserva' });
    expect(within(detail).getByText('Downtown')).toBeInTheDocument();
    await user.click(within(detail).getByRole('button', { name: 'Cancelar reserva' }));
    const confirm = await screen.findByRole('dialog', { name: 'Cancelar reserva' });
    await user.click(within(confirm).getByRole('button', { name: 'Cancelar reserva' }));

    expect(await screen.findByText('Reserva cancelada')).toBeInTheDocument();
    expect(
      await within(grid).findByRole('button', { name: 'Boardroom, 10:00' }),
    ).toBeInTheDocument();
    expect(within(grid).getByRole('button', { name: 'Boardroom, 10:30' })).toBeInTheDocument();
  });

  it('does not let an own block without a known booking be chosen', async () => {
    server.use(
      sessionHandler(clientUser),
      http.get('/api/v1/bookings', () => HttpResponse.error()),
      http.get('/api/v1/availability', () =>
        HttpResponse.json(
          availabilityFor(THURSDAY, downtown, { [ROOM.boardroom]: { 4: 'own', 5: 'own' } }),
        ),
      ),
    );
    renderApp(`/?date=${THURSDAY}`);

    const grid = await screen.findByRole('region', { name: 'Disponibilidad' });

    expect(within(grid).getByText('Tu reserva')).toBeInTheDocument();
    expect(within(grid).queryByRole('button', { name: /^Tu reserva/ })).not.toBeInTheDocument();
  });
});
