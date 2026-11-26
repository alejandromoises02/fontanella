import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminBookingsHandler, companiesHandler, maintenanceBlock } from '../admin-fixtures';
import { availabilityHandler, ROOM } from '../booking-fixtures';
import { adminUser, apiErrorBody, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

async function openBlockForm() {
  const rendered = renderApp('/admin');
  await screen.findByRole('heading', { name: 'Reservas' });
  await rendered.user.click(screen.getByRole('button', { name: 'Bloquear sala' }));
  const dialog = await screen.findByRole('dialog', { name: 'Bloquear sala' });
  return { ...rendered, dialog };
}

async function choose(
  user: ReturnType<typeof renderApp>['user'],
  dialog: HTMLElement,
  label: string,
  option: string,
) {
  await user.click(within(dialog).getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

async function fillMaintenance(user: ReturnType<typeof renderApp>['user'], dialog: HTMLElement) {
  await choose(user, dialog, 'Sala', 'Focus');
  await user.click(within(dialog).getByRole('button', { name: 'Fecha' }));
  await user.click(await screen.findByRole('button', { name: 'viernes, 27 de noviembre' }));
  await choose(user, dialog, 'Inicio', '09:00');
  await choose(user, dialog, 'Fin', '12:00');
  await choose(user, dialog, 'Tipo', 'Mantenimiento');
  await user.type(within(dialog).getByRole('textbox', { name: 'Notas' }), 'Cambio de proyector');
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T15:00:00.000Z'));
  server.use(sessionHandler(adminUser), companiesHandler(), adminBookingsHandler([]));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Room blocks', () => {
  it('blocks a room for maintenance', async () => {
    let body: unknown;
    let listRequests = 0;
    server.use(
      adminBookingsHandler([], { onRequest: () => (listRequests += 1) }),
      http.post('/api/v1/admin/blocks', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(maintenanceBlock(), { status: 201 });
      }),
    );
    const { user, dialog } = await openBlockForm();
    const before = listRequests;

    await fillMaintenance(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: 'Bloquear sala' }));

    expect(await screen.findByText('Sala bloqueada')).toBeInTheDocument();
    expect(body).toEqual({
      roomId: ROOM.focus,
      startsAt: '2026-11-27T12:00:00.000Z',
      endsAt: '2026-11-27T15:00:00.000Z',
      blockType: 'maintenance',
      notes: 'Cambio de proyector',
    });
    expect(screen.queryByRole('dialog', { name: 'Bloquear sala' })).not.toBeInTheDocument();
    expect(listRequests).toBeGreaterThan(before);
  });

  it('offers only the ends after the chosen start', async () => {
    const { user, dialog } = await openBlockForm();

    expect(within(dialog).getByRole('combobox', { name: 'Inicio' })).toBeDisabled();
    await choose(user, dialog, 'Sala', 'Focus');
    await choose(user, dialog, 'Inicio', '19:00');
    await user.click(within(dialog).getByRole('combobox', { name: 'Fin' }));

    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['19:30', '20:00']);
  });

  it('does not offer the slots that already passed today', async () => {
    server.use(
      availabilityHandler({
        [ROOM.focus]: Object.fromEntries(Array.from({ length: 8 }, (_, index) => [index, 'past'])),
      }),
    );
    const { user, dialog } = await openBlockForm();

    await choose(user, dialog, 'Sala', 'Focus');
    await user.click(within(dialog).getByRole('combobox', { name: 'Inicio' }));

    const options = (await screen.findAllByRole('option')).map((option) => option.textContent);
    expect(options[0]).toBe('12:00');
    expect(options).not.toContain('11:30');
  });

  it('does not offer the slots that are already blocked or booked', async () => {
    server.use(
      availabilityHandler({ [ROOM.focus]: { 21: 'blocked', 22: 'blocked', 23: 'blocked' } }),
    );
    const { user, dialog } = await openBlockForm();

    await choose(user, dialog, 'Sala', 'Focus');
    await user.click(within(dialog).getByRole('combobox', { name: 'Inicio' }));
    const starts = (await screen.findAllByRole('option')).map((option) => option.textContent);
    expect(starts).not.toContain('18:30');
    expect(starts).not.toContain('19:00');
    expect(starts).not.toContain('19:30');
    await user.click(await screen.findByRole('option', { name: '17:00' }));
    await user.click(within(dialog).getByRole('combobox', { name: 'Fin' }));

    const ends = (await screen.findAllByRole('option')).map((option) => option.textContent);
    expect(ends).toEqual(['17:30', '18:00', '18:30']);
  });

  it('refreshes the free slots after the API rejects the block', async () => {
    let availabilityRequests = 0;
    server.use(
      availabilityHandler({}, () => (availabilityRequests += 1)),
      http.post('/api/v1/admin/blocks', () =>
        HttpResponse.json(apiErrorBody('ROOM_NOT_AVAILABLE'), { status: 409 }),
      ),
    );
    const { user, dialog } = await openBlockForm();
    await fillMaintenance(user, dialog);
    const before = availabilityRequests;

    await user.click(within(dialog).getByRole('button', { name: 'Bloquear sala' }));

    await screen.findByText('La sala ya está reservada en ese horario.');
    await waitFor(() => expect(availabilityRequests).toBeGreaterThan(before));
  });

  it('keeps the form open with its data when the room is not available', async () => {
    server.use(
      http.post('/api/v1/admin/blocks', () =>
        HttpResponse.json(apiErrorBody('ROOM_NOT_AVAILABLE'), { status: 409 }),
      ),
    );
    const { user, dialog } = await openBlockForm();

    await fillMaintenance(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: 'Bloquear sala' }));

    expect(
      await screen.findByText('La sala ya está reservada en ese horario.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Bloquear sala' })).toBeInTheDocument();
    expect(within(dialog).getByRole('combobox', { name: 'Inicio' })).toHaveValue('09:00');
    expect(within(dialog).getByRole('textbox', { name: 'Notas' })).toHaveValue(
      'Cambio de proyector',
    );
  });
});
