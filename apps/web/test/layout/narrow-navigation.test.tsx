import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clientUser, demoUsersHandler, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { simulateNarrowScreen } from '../narrow-screen';
import { renderApp } from '../render-app';

describe('Narrow screen navigation', () => {
  let restoreScreen: () => void;

  beforeEach(() => {
    restoreScreen = simulateNarrowScreen();
  });

  afterEach(() => {
    restoreScreen();
  });

  it('opens the account menu with the user, the company and the logout action', async () => {
    server.use(sessionHandler(clientUser));
    const { user } = renderApp('/my-bookings');

    const banner = await screen.findByRole('banner');
    expect(within(banner).getByText('Acme')).toBeInTheDocument();
    expect(within(banner).queryByText('Ana Gómez')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).not.toBeInTheDocument();

    await user.click(within(banner).getByRole('button', { name: 'Cuenta' }));

    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText('Ana Gómez')).toBeInTheDocument();
    expect(within(menu).getByText('Acme')).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' })).toBeInTheDocument();
    expect(
      within(menu).getByRole('menuitem', { name: 'Cerrar sesión' }).getAttribute('style'),
    ).toMatch(/--menu-item-color: var\(--mantine-color-red/);
  });

  it('logs out from the account menu and shows the login', async () => {
    server.use(
      sessionHandler(clientUser),
      demoUsersHandler(),
      http.post('/api/v1/auth/logout', () => new HttpResponse(null, { status: 204 })),
    );
    const { user, router } = renderApp('/my-bookings');

    await user.click(await screen.findByRole('button', { name: 'Cuenta' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Cerrar sesión' }));

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('shows the client sections in the bottom bar with the current section marked', async () => {
    server.use(sessionHandler(clientUser));
    renderApp('/my-bookings');

    const footer = await screen.findByRole('contentinfo');
    const navigation = within(footer).getByRole('navigation', { name: 'Secciones' });

    expect(within(navigation).getByRole('link', { name: 'Reservar' })).toHaveAttribute('href', '/');
    expect(within(navigation).getByRole('link', { name: 'Mis reservas' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getAllByRole('navigation', { name: 'Secciones' })).toHaveLength(1);
  });
});

describe('Wide screen navigation', () => {
  it('keeps the sections in the header and shows no bottom bar', async () => {
    server.use(sessionHandler(clientUser));
    renderApp('/');

    const banner = await screen.findByRole('banner');

    expect(within(banner).getByRole('navigation', { name: 'Secciones' })).toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cuenta' })).not.toBeInTheDocument();
  });
});
