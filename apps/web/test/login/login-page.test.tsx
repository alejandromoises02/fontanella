import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { adminUser, apiErrorBody, clientUser, demoUsersHandler, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

describe('Demo login page', () => {
  it('lists the administrator apart from company users, with their company names', async () => {
    server.use(sessionHandler(null), demoUsersHandler());
    renderApp('/login');

    const adminSection = await screen.findByRole('region', { name: 'Administración' });
    const companySection = screen.getByRole('region', { name: 'Empresas' });

    expect(
      within(adminSection).getByRole('button', { name: /Laura Fontanella/ }),
    ).toBeInTheDocument();
    expect(
      within(adminSection).queryByRole('button', { name: /Ana Gómez/ }),
    ).not.toBeInTheDocument();
    expect(
      within(companySection).getByRole('button', { name: /Ana Gómez.*Acme/ }),
    ).toBeInTheDocument();
    expect(
      within(companySection).getByRole('button', { name: /Bruno Díaz.*Globex/ }),
    ).toBeInTheDocument();
  });

  it('shows an error with a retry button when the users cannot be loaded', async () => {
    let attempts = 0;
    server.use(
      sessionHandler(null),
      http.get('/api/v1/auth/demo-users', () => {
        attempts += 1;
        return attempts === 1
          ? HttpResponse.json(apiErrorBody('INTERNAL_ERROR'), { status: 500 })
          : HttpResponse.json([adminUser, clientUser]);
      }),
    );
    const { user } = renderApp('/login');

    expect(
      await screen.findByText('Ocurrió un error en el servidor. Vuelva a intentarlo más tarde.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('button', { name: /Ana Gómez/ })).toBeInTheDocument();
  });

  it('logs a client in and shows the client home page', async () => {
    let body: unknown;
    server.use(
      sessionHandler(null),
      demoUsersHandler(),
      http.post('/api/v1/auth/login', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(clientUser);
      }),
    );
    const { user, router } = renderApp('/login');

    await user.click(await screen.findByRole('button', { name: /Ana Gómez/ }));

    expect(await screen.findByRole('heading', { name: 'Reservar una sala' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(body).toEqual({ userId: clientUser.id });
  });

  it('logs the administrator in and shows the administrator home page', async () => {
    server.use(
      sessionHandler(null),
      demoUsersHandler(),
      http.post('/api/v1/auth/login', () => HttpResponse.json(adminUser)),
    );
    const { user, router } = renderApp('/login');

    await user.click(await screen.findByRole('button', { name: /Laura Fontanella/ }));

    expect(await screen.findByRole('heading', { name: 'Reservas' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin');
  });

  it('shows the translated message and stays on the login when the company is inactive', async () => {
    server.use(
      sessionHandler(null),
      demoUsersHandler(),
      http.post('/api/v1/auth/login', () =>
        HttpResponse.json(apiErrorBody('COMPANY_INACTIVE'), { status: 401 }),
      ),
    );
    const { user, router } = renderApp('/login');

    await user.click(await screen.findByRole('button', { name: /Ana Gómez/ }));

    expect(
      await screen.findByText('Su empresa fue dada de baja. Comuníquese con la administración.'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByRole('region', { name: 'Empresas' })).toBeInTheDocument();
  });
});
