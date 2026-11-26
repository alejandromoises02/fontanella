import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { availabilityHandler, bookingRulesHandler, ROOM } from '../booking-fixtures';
import { clientUser, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

const THURSDAY = '2026-11-26';
const originalElementFromPoint = document.elementFromPoint;

async function openGrid() {
  renderApp(`/?date=${THURSDAY}`);
  return screen.findByRole('region', { name: 'Disponibilidad' });
}

function drag(grid: HTMLElement, from: string, to: string, beforeRelease?: () => void) {
  const start = within(grid).getByRole('button', { name: from });
  const target = within(grid).getByRole('button', { name: to });
  document.elementFromPoint = vi.fn(() => target);
  fireEvent.pointerDown(start, { pointerId: 1, button: 0 });
  fireEvent.pointerMove(start, { pointerId: 1 });
  beforeRelease?.();
  fireEvent.pointerUp(start, { pointerId: 1 });
}

async function formTimes() {
  const dialog = await screen.findByRole('dialog', { name: /^Reservar / });
  return {
    dialog,
    end: within(dialog).getByRole('combobox', { name: 'Fin' }),
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T11:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Drag selection', () => {
  afterEach(() => {
    document.elementFromPoint = originalElementFromPoint;
  });

  it('opens the form with the dragged range when dragging down', async () => {
    server.use(sessionHandler(clientUser));
    const grid = await openGrid();

    drag(grid, 'Boardroom, 08:30', 'Boardroom, 15:30');

    const { dialog, end } = await formTimes();
    expect(within(dialog).getByText('08:30')).toBeInTheDocument();
    expect(end).toHaveValue('16:00');
  });

  it('opens the form with the dragged range when dragging up', async () => {
    server.use(sessionHandler(clientUser));
    const grid = await openGrid();

    drag(grid, 'Boardroom, 12:00', 'Boardroom, 10:00');

    const { dialog, end } = await formTimes();
    expect(within(dialog).getByText('10:00')).toBeInTheDocument();
    expect(end).toHaveValue('12:30');
  });

  it('stops the range before a slot that is not free', async () => {
    server.use(
      sessionHandler(clientUser),
      availabilityHandler({ [ROOM.boardroom]: { 6: 'occupied' } }),
    );
    const grid = await openGrid();

    drag(grid, 'Boardroom, 09:00', 'Boardroom, 13:00');

    const { end } = await formTimes();
    expect(end).toHaveValue('11:00');
  });

  it('stops the range at the configured maximum', async () => {
    server.use(sessionHandler(clientUser), bookingRulesHandler(120));
    const grid = await openGrid();

    drag(grid, 'Boardroom, 08:00', 'Boardroom, 12:00');

    const { end } = await formTimes();
    expect(end).toHaveValue('10:00');
  });

  it('keeps the range in the pressed room', async () => {
    server.use(sessionHandler(clientUser));
    const grid = await openGrid();

    drag(grid, 'Boardroom, 09:00', 'Focus, 11:00');

    const { dialog, end } = await formTimes();
    expect(dialog).toHaveAccessibleName('Reservar Boardroom');
    expect(end).toHaveValue('09:30');
  });

  it('discards the selection with Escape', async () => {
    server.use(sessionHandler(clientUser));
    const grid = await openGrid();

    drag(grid, 'Boardroom, 08:30', 'Boardroom, 15:30', () => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('marks the dragged slots while dragging', async () => {
    server.use(sessionHandler(clientUser));
    const grid = await openGrid();
    const start = within(grid).getByRole('button', { name: 'Boardroom, 08:30' });
    const target = within(grid).getByRole('button', { name: 'Boardroom, 10:00' });
    document.elementFromPoint = vi.fn(() => target);

    fireEvent.pointerDown(start, { pointerId: 1, button: 0 });
    fireEvent.pointerMove(start, { pointerId: 1 });

    expect(within(grid).getByText('08:30 a 10:30')).toBeInTheDocument();
    expect(grid.querySelectorAll('[data-selecting]')).toHaveLength(4);
  });

  it('opens the form with 30 minutes on a click without dragging', async () => {
    server.use(sessionHandler(clientUser));
    const grid = await openGrid();
    const slot = within(grid).getByRole('button', { name: 'Boardroom, 08:30' });

    fireEvent.pointerDown(slot, { pointerId: 1, button: 0 });
    fireEvent.pointerUp(slot, { pointerId: 1 });

    const { end } = await formTimes();
    expect(end).toHaveValue('09:00');
  });
});
