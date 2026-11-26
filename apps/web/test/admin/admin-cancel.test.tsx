import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adminBookingsHandler,
  adminRecord,
  cancelledByAdmin,
  companiesHandler,
  maintenanceBlock,
} from '../admin-fixtures';
import { adminUser, apiErrorBody, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

const booking = adminRecord();

async function openCancelForm() {
  const rendered = renderApp('/admin');
  const table = await screen.findByRole('table', { name: 'Reservas' });
  const row = within(table).getAllByRole('row')[1];
  if (!row) {
    throw new Error('Missing row');
  }
  await rendered.user.click(within(row).getByRole('button', { name: 'Cancelar' }));
  const dialog = await screen.findByRole('dialog', { name: 'Cancelar reserva' });
  return { ...rendered, dialog };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T15:00:00.000Z'));
  server.use(sessionHandler(adminUser), companiesHandler());
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Cancel with a reason', () => {
  it('sends the reason, confirms and shows the record cancelled', async () => {
    let cancelled = false;
    let body: unknown;
    server.use(
      adminBookingsHandler(() => [
        cancelled ? cancelledByAdmin('Mantenimiento de urgencia') : booking,
      ]),
      http.post(`/api/v1/admin/bookings/${booking.id}/cancel`, async ({ request }) => {
        body = await request.json();
        cancelled = true;
        return HttpResponse.json(cancelledByAdmin('Mantenimiento de urgencia'));
      }),
    );
    const { user, dialog } = await openCancelForm();

    expect(dialog).toHaveTextContent('Atlas Consulting');
    expect(dialog).toHaveTextContent('Boardroom');
    expect(dialog).toHaveTextContent('Downtown');
    expect(dialog).toHaveTextContent('jueves, 26 de noviembre');
    expect(dialog).toHaveTextContent('14:00 a 14:30');

    await user.type(
      within(dialog).getByRole('textbox', { name: 'Motivo' }),
      'Mantenimiento de urgencia',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar reserva' }));

    expect(await screen.findByText('Reserva cancelada')).toBeInTheDocument();
    expect(body).toEqual({ reason: 'Mantenimiento de urgencia' });
    const table = screen.getByRole('table', { name: 'Reservas' });
    await waitFor(() => expect(table).toHaveTextContent('Mantenimiento de urgencia'));
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Cancelada');
  });

  it('does not offer to cancel a booking that already started or ended', async () => {
    server.use(
      adminBookingsHandler([
        adminRecord({ startsAt: '2026-11-26T14:30:00.000Z', endsAt: '2026-11-26T15:30:00.000Z' }),
        adminRecord({ startsAt: '2026-11-26T11:00:00.000Z', endsAt: '2026-11-26T12:00:00.000Z' }),
        adminRecord(),
      ]),
    );
    renderApp('/admin');

    const table = await screen.findByRole('table', { name: 'Reservas' });
    const [ongoing, ended, upcoming] = within(table).getAllByRole('row').slice(1);

    expect(ongoing).toHaveTextContent('11:30 a 12:30');
    expect(within(ongoing as HTMLElement).queryByRole('button', { name: 'Cancelar' })).toBeNull();
    expect(within(ended as HTMLElement).queryByRole('button', { name: 'Cancelar' })).toBeNull();
    expect(within(upcoming as HTMLElement).getByRole('button', { name: 'Cancelar' })).toBeEnabled();
  });

  it('does not offer to cancel a cancelled record', async () => {
    server.use(adminBookingsHandler([cancelledByAdmin()]));
    renderApp('/admin');

    const table = await screen.findByRole('table', { name: 'Reservas' });

    expect(within(table).queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
  });

  it('shows the translated message and refreshes the list when it was already cancelled', async () => {
    let listRequests = 0;
    server.use(
      adminBookingsHandler([booking], { onRequest: () => (listRequests += 1) }),
      http.post(`/api/v1/admin/bookings/${booking.id}/cancel`, () =>
        HttpResponse.json(apiErrorBody('BOOKING_ALREADY_CANCELLED'), { status: 409 }),
      ),
    );
    const { user, dialog } = await openCancelForm();
    const before = listRequests;

    await user.type(within(dialog).getByRole('textbox', { name: 'Motivo' }), 'Duplicada');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar reserva' }));

    expect(await screen.findByText('La reserva ya estaba cancelada.')).toBeInTheDocument();
    await waitFor(() => expect(listRequests).toBeGreaterThan(before));
  });
});

describe('Cancel a block', () => {
  it('names the block in the form and in the confirmation', async () => {
    const block = maintenanceBlock();
    server.use(
      adminBookingsHandler([block]),
      http.post(`/api/v1/admin/bookings/${block.id}/cancel`, () =>
        HttpResponse.json({ ...block, status: 'cancelled' }),
      ),
    );
    const { user } = renderApp('/admin');
    const table = await screen.findByRole('table', { name: 'Reservas' });
    await user.click(within(table).getByRole('button', { name: 'Cancelar' }));

    const dialog = await screen.findByRole('dialog', { name: 'Cancelar bloqueo' });
    expect(dialog).toHaveTextContent('La sala vuelve a quedar disponible en ese horario.');
    expect(dialog).not.toHaveTextContent('La empresa verá');

    await user.type(within(dialog).getByRole('textbox', { name: 'Motivo' }), 'Ya no se requiere');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar bloqueo' }));

    expect(await screen.findByText('Bloqueo cancelado')).toBeInTheDocument();
  });
});

describe('Required reason in the form', () => {
  it('asks for the reason and sends nothing when it is blank', async () => {
    let posts = 0;
    server.use(
      adminBookingsHandler([booking]),
      http.post(`/api/v1/admin/bookings/${booking.id}/cancel`, () => {
        posts += 1;
        return HttpResponse.json(cancelledByAdmin());
      }),
    );
    const { user, dialog } = await openCancelForm();

    await user.type(within(dialog).getByRole('textbox', { name: 'Motivo' }), '   ');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar reserva' }));

    expect(
      await within(dialog).findByText('Indique el motivo de la cancelación.'),
    ).toBeInTheDocument();
    expect(posts).toBe(0);
  });

  it('limits the reason to 500 characters and shows the count', async () => {
    server.use(adminBookingsHandler([booking]));
    const { user, dialog } = await openCancelForm();
    const reason = within(dialog).getByRole('textbox', { name: 'Motivo' });

    expect(reason).toHaveAttribute('maxlength', '500');
    await user.type(reason, 'abc');

    expect(within(dialog).getByText('3/500')).toBeInTheDocument();
  });
});
