import { act, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { apiRequest } from '../../src/api/api-request';
import { apiErrorBody, clientUser, demoUsersHandler, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

async function renderClientHomeThenFail(code: string) {
  server.use(
    sessionHandler(clientUser),
    demoUsersHandler(),
    http.get('/api/v1/bookings', () => HttpResponse.json(apiErrorBody(code), { status: 401 })),
  );
  const rendered = renderApp('/');
  await screen.findByRole('heading', { name: 'Reservar una sala' });

  await act(async () => {
    await rendered.queryClient
      .fetchQuery({
        queryKey: ['bookings'],
        queryFn: () => apiRequest('/bookings', { schema: z.array(z.unknown()) }),
      })
      .catch(() => undefined);
  });

  return rendered;
}

describe('Session expired during use', () => {
  it('returns to the login with the expired session message', async () => {
    const { router } = await renderClientHomeThenFail('UNAUTHENTICATED');

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(
      await screen.findByText('Su sesión venció. Inicie sesión de nuevo.'),
    ).toBeInTheDocument();
  });

  it('returns to the login with the inactive company message', async () => {
    const { queryClient } = await renderClientHomeThenFail('COMPANY_INACTIVE');

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument();
    expect(
      await screen.findByText('Su empresa fue dada de baja. Comuníquese con la administración.'),
    ).toBeInTheDocument();
    expect(queryClient.getQueryData(['bookings'])).toBeUndefined();
  });
});
