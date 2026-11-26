import { focusManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  availabilityFor,
  bookingRulesHandler,
  downtown,
  ROOM,
  slotStart,
} from '../booking-fixtures';
import { apiErrorBody, clientUser, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

const THURSDAY = '2026-11-26';

function availabilitySequence(...responses: Parameters<typeof availabilityFor>[2][]) {
  let calls = 0;
  const handler = http.get('/api/v1/availability', () => {
    const statuses = responses[Math.min(calls, responses.length - 1)];
    calls += 1;
    return HttpResponse.json(availabilityFor(THURSDAY, downtown, statuses));
  });
  return { handler, calls: () => calls };
}

async function openForm(slot = 'Boardroom, 10:00') {
  const rendered = renderApp(`/?date=${THURSDAY}`);
  await rendered.user.click(await screen.findByRole('button', { name: slot }));
  const dialog = await screen.findByRole('dialog', { name: 'Reservar Boardroom' });
  return { ...rendered, dialog };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T11:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Booking form', () => {
  it('shows the facility and offers the possible ends with 30 minutes selected', async () => {
    const availability = availabilitySequence({ [ROOM.boardroom]: { 7: 'occupied' } });
    server.use(sessionHandler(clientUser), availability.handler);
    const { user, dialog } = await openForm();

    expect(within(dialog).getByText('Downtown')).toBeInTheDocument();
    expect(within(dialog).getByText('jueves, 26 de noviembre')).toBeInTheDocument();
    expect(within(dialog).getByText('10:00')).toBeInTheDocument();
    const end = within(dialog).getByRole('combobox', { name: 'Fin' });
    expect(end).toHaveValue('10:30');

    await user.click(end);
    const options = await screen.findAllByRole('option');

    expect(options.map((option) => option.textContent)).toEqual(['10:30', '11:00', '11:30']);
  });

  it('offers ends until 20:00 when there is no maximum', async () => {
    server.use(sessionHandler(clientUser));
    const { user, dialog } = await openForm('Boardroom, 08:00');

    await user.click(within(dialog).getByRole('combobox', { name: 'Fin' }));
    const options = await screen.findAllByRole('option');

    expect(options).toHaveLength(24);
    expect(options[0]).toHaveTextContent('08:30');
    expect(options.at(-1)).toHaveTextContent('20:00');
  });

  it('offers ends up to the configured maximum', async () => {
    server.use(sessionHandler(clientUser), bookingRulesHandler(240));
    const { user, dialog } = await openForm('Boardroom, 08:00');

    await user.click(within(dialog).getByRole('combobox', { name: 'Fin' }));
    const options = await screen.findAllByRole('option');

    expect(options).toHaveLength(8);
    expect(options.at(-1)).toHaveTextContent('12:00');
  });

  it('closes without sending anything', async () => {
    let posts = 0;
    server.use(
      sessionHandler(clientUser),
      http.post('/api/v1/bookings', () => {
        posts += 1;
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    const { user, dialog } = await openForm();

    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(posts).toBe(0);
  });

  it('creates the booking, confirms it and refreshes the grid', async () => {
    let body: unknown;
    const availability = availabilitySequence({}, { [ROOM.boardroom]: { 4: 'own', 5: 'own' } });
    server.use(
      sessionHandler(clientUser),
      availability.handler,
      http.post('/api/v1/bookings', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          {
            id: '66666666-6666-4666-8666-666666666666',
            roomId: ROOM.boardroom,
            startsAt: slotStart(THURSDAY, 4),
            endsAt: slotStart(THURSDAY, 6),
            status: 'confirmed',
            createdAt: '2026-11-25T12:00:00.000Z',
          },
          { status: 201 },
        );
      }),
    );
    const { user, dialog } = await openForm();

    await user.click(within(dialog).getByRole('combobox', { name: 'Fin' }));
    await user.click(await screen.findByRole('option', { name: '11:00' }));
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar reserva' }));

    expect(await screen.findByText('Reserva confirmada')).toBeInTheDocument();
    expect(screen.getByText('Boardroom, de 10:00 a 11:00')).toBeInTheDocument();
    expect(body).toEqual({
      roomId: ROOM.boardroom,
      startsAt: slotStart(THURSDAY, 4),
      endsAt: slotStart(THURSDAY, 6),
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const grid = screen.getByRole('region', { name: 'Disponibilidad' });
    expect(await within(grid).findByText('Tu reserva')).toBeInTheDocument();
    expect(
      within(grid).queryByRole('button', { name: 'Boardroom, 10:00' }),
    ).not.toBeInTheDocument();
  });

  it('shows the translated message and refreshes the grid when the room was taken', async () => {
    const availability = availabilitySequence({}, { [ROOM.boardroom]: { 4: 'occupied' } });
    server.use(
      sessionHandler(clientUser),
      availability.handler,
      http.post('/api/v1/bookings', () =>
        HttpResponse.json(apiErrorBody('ROOM_NOT_AVAILABLE'), { status: 409 }),
      ),
    );
    const { user, dialog } = await openForm();

    await user.click(within(dialog).getByRole('button', { name: 'Confirmar reserva' }));

    expect(
      await screen.findByText('La sala ya está reservada en ese horario.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const grid = screen.getByRole('region', { name: 'Disponibilidad' });
    expect(await within(grid).findByText('Ocupado')).toBeInTheDocument();
    expect(availability.calls()).toBe(2);
  });

  it('refreshes the grid when the user returns to the tab', async () => {
    const availability = availabilitySequence({ [ROOM.boardroom]: { 4: 'occupied' } }, {});
    server.use(sessionHandler(clientUser), availability.handler);
    renderApp(`/?date=${THURSDAY}`);

    const grid = await screen.findByRole('region', { name: 'Disponibilidad' });
    expect(
      within(grid).queryByRole('button', { name: 'Boardroom, 10:00' }),
    ).not.toBeInTheDocument();

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    expect(
      await within(grid).findByRole('button', { name: 'Boardroom, 10:00' }),
    ).toBeInTheDocument();
    act(() => {
      focusManager.setFocused(undefined);
    });
  });
});
