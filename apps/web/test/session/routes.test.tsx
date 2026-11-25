import { screen } from '@testing-library/react';
import { delay, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { adminUser, clientUser, demoUsersHandler, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

describe('Session restore', () => {
  it('shows a protected page after a reload with a valid session', async () => {
    server.use(sessionHandler(clientUser));
    renderApp('/my-bookings');

    expect(await screen.findByRole('heading', { name: 'Mis reservas' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Empresas' })).not.toBeInTheDocument();
  });

  it('shows a loader and neither the page nor the login while the session is loading', async () => {
    server.use(
      http.get('/api/v1/auth/me', async () => {
        await delay('infinite');
      }),
    );
    renderApp('/my-bookings');

    expect(await screen.findByLabelText('Cargando')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Mis reservas' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Ingresar' })).not.toBeInTheDocument();
  });
});

describe('Protected routes', () => {
  it('redirects to the login without a session', async () => {
    server.use(sessionHandler(null), demoUsersHandler());
    const { router } = renderApp('/my-bookings');

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('redirects the login to the home page of the role with an active session', async () => {
    server.use(sessionHandler(adminUser));
    const { router } = renderApp('/login');

    expect(await screen.findByRole('heading', { name: 'Reservas' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin');
  });
});

describe('Role routes', () => {
  it('redirects a client away from an administration route', async () => {
    server.use(sessionHandler(clientUser));
    const { router } = renderApp('/admin/companies');

    expect(await screen.findByRole('heading', { name: 'Reservar una sala' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('redirects the administrator away from a client route', async () => {
    server.use(sessionHandler(adminUser));
    const { router } = renderApp('/my-bookings');

    expect(await screen.findByRole('heading', { name: 'Reservas' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin');
  });

  it('shows the not found page with a link to the home page of the role', async () => {
    server.use(sessionHandler(adminUser));
    renderApp('/does-not-exist');

    expect(
      await screen.findByRole('heading', { name: 'Página no encontrada' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Volver al inicio' })).toHaveAttribute(
      'href',
      '/admin',
    );
  });
});
