import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { adminUser, clientUser, demoUsersHandler, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

describe('Role navigation', () => {
  it('shows the client sections, the user and the company, with the current section marked', async () => {
    server.use(sessionHandler(clientUser));
    renderApp('/my-bookings');

    const navigation = await screen.findByRole('navigation', { name: 'Secciones' });

    expect(within(navigation).getByRole('link', { name: 'Reservar' })).toHaveAttribute('href', '/');
    expect(within(navigation).getByRole('link', { name: 'Mis reservas' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(navigation).getByRole('link', { name: 'Reservar' })).not.toHaveAttribute(
      'aria-current',
    );
    expect(within(navigation).queryByRole('link', { name: 'Empresas' })).not.toBeInTheDocument();
    expect(screen.getByText('Ana Gómez')).toBeInTheDocument();
    expect(screen.getByText('Acme')).toBeInTheDocument();
  });

  it('shows the administrator sections with the current section marked', async () => {
    server.use(sessionHandler(adminUser));
    renderApp('/admin/metrics');

    const navigation = await screen.findByRole('navigation', { name: 'Secciones' });

    expect(within(navigation).getByRole('link', { name: 'Reservas' })).toHaveAttribute(
      'href',
      '/admin',
    );
    expect(within(navigation).getByRole('link', { name: 'Empresas' })).toHaveAttribute(
      'href',
      '/admin/companies',
    );
    expect(within(navigation).getByRole('link', { name: 'Métricas' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(navigation).getByRole('link', { name: 'Reservas' })).not.toHaveAttribute(
      'aria-current',
    );
    expect(screen.getByText('Laura Fontanella')).toBeInTheDocument();
  });
});

describe('Logout button', () => {
  it('logs out from the navigation and shows the login', async () => {
    server.use(
      sessionHandler(clientUser),
      demoUsersHandler(),
      http.post('/api/v1/auth/logout', () => new HttpResponse(null, { status: 204 })),
    );
    const { user, router } = renderApp('/my-bookings');

    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });
});

describe('Logout color', () => {
  it('shows the logout button in red in the header', async () => {
    server.use(sessionHandler(clientUser));
    renderApp('/my-bookings');

    const logout = await screen.findByRole('button', { name: 'Cerrar sesión' });

    expect(logout.getAttribute('style')).toMatch(/--button-color: var\(--mantine-color-red/);
  });
});
