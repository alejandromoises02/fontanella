import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clientUser, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { simulateNarrowScreen } from '../narrow-screen';
import { renderApp } from '../render-app';

const THURSDAY = '2026-11-26';
const FRIDAY = '2026-11-27';
const RIVERSIDE = '10000000-0000-4000-8000-000000000002';

async function openGrid(path = `/?date=${THURSDAY}`) {
  const rendered = renderApp(path);
  const grid = await screen.findByRole('region', { name: 'Disponibilidad' });
  return { ...rendered, grid };
}

describe('One room at a time on narrow screens', () => {
  let restoreScreen: () => void;

  beforeEach(() => {
    restoreScreen = simulateNarrowScreen();
  });

  afterEach(() => {
    restoreScreen();
  });

  it('selects the first room of the facility by default', async () => {
    server.use(sessionHandler(clientUser));
    const { grid } = await openGrid(`/?date=${THURSDAY}&facility=${RIVERSIDE}`);

    const tabs = within(grid).getByRole('tablist', { name: 'Salas' });
    expect(within(tabs).getAllByRole('tab')).toHaveLength(2);
    expect(within(tabs).getByRole('tab', { name: /Harbor/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(tabs).getByRole('tab', { name: /Lighthouse/ })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    expect(within(grid).getByRole('button', { name: 'Harbor, 08:00' })).toBeInTheDocument();
    expect(
      within(grid).queryByRole('button', { name: 'Lighthouse, 08:00' }),
    ).not.toBeInTheDocument();
  });

  it('shows each room tab with its photo, name and capacity', async () => {
    server.use(sessionHandler(clientUser));
    const { grid } = await openGrid();

    const focus = within(grid).getByRole('tab', { name: /Focus/ });

    expect(focus).toHaveTextContent('Focus');
    expect(focus).toHaveTextContent('4 personas');
    expect(within(focus).getByRole('presentation')).toHaveAttribute('src', '/rooms/focus.jpg');
  });

  it('shows only the chosen room when another tab is chosen', async () => {
    server.use(sessionHandler(clientUser));
    const { grid, user } = await openGrid();

    await user.click(within(grid).getByRole('tab', { name: /Focus/ }));

    expect(within(grid).getByRole('tab', { name: /Focus/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(grid).getByRole('button', { name: 'Focus, 08:00' })).toBeInTheDocument();
    expect(
      within(grid).queryByRole('button', { name: 'Boardroom, 08:00' }),
    ).not.toBeInTheDocument();
    expect(within(grid).queryByRole('button', { name: 'Studio, 08:00' })).not.toBeInTheDocument();
  });

  it('keeps the chosen room when the date changes', async () => {
    server.use(sessionHandler(clientUser));
    const { grid, user, router } = await openGrid();

    await user.click(within(grid).getByRole('tab', { name: /Focus/ }));
    await act(async () => {
      await router.navigate(`/?date=${FRIDAY}`);
    });

    await waitFor(() => {
      const nextGrid = screen.getByRole('region', { name: 'Disponibilidad' });
      expect(nextGrid).not.toBe(grid);
      expect(within(nextGrid).getByRole('tab', { name: /Focus/ })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(within(nextGrid).getByRole('button', { name: 'Focus, 08:00' })).toBeInTheDocument();
    });
  });
});

describe('Touch selection', () => {
  it('opens the form for 30 minutes when a free slot is tapped', async () => {
    server.use(sessionHandler(clientUser));
    const { grid } = await openGrid();
    const slot = within(grid).getByRole('button', { name: 'Focus, 11:00' });

    fireEvent.pointerDown(slot, { pointerId: 1, button: 0, pointerType: 'touch' });
    fireEvent.pointerUp(slot, { pointerId: 1, pointerType: 'touch' });
    fireEvent.click(slot, { detail: 1 });

    const dialog = await screen.findByRole('dialog', { name: /^Reservar / });
    expect(within(dialog).getByText('11:00')).toBeInTheDocument();
    expect(within(dialog).getByRole('combobox', { name: 'Fin' })).toHaveValue('11:30');
  });

  it('does not open the form when the touch turns into a scroll', async () => {
    server.use(sessionHandler(clientUser));
    const { grid } = await openGrid();
    const slot = within(grid).getByRole('button', { name: 'Focus, 11:00' });

    fireEvent.pointerDown(slot, { pointerId: 1, button: 0, pointerType: 'touch' });
    expect(grid.querySelector('[data-selecting]')).toBeNull();
    fireEvent.pointerCancel(slot, { pointerId: 1, pointerType: 'touch' });

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog', { name: /^Reservar / })).not.toBeInTheDocument();
    expect(grid.querySelector('[data-selecting]')).toBeNull();
  });
});
