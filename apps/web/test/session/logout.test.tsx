import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { sessionQueryKey } from '../../src/session/session-cache';
import { useLogout } from '../../src/session/use-session';
import { clientUser, demoUsersHandler, sessionHandler } from '../fixtures';
import { server } from '../msw-server';
import { renderApp } from '../render-app';

async function renderClientHomeAndLogout() {
  const rendered = renderApp('/');
  await screen.findByRole('heading', { name: 'Reservar una sala' });
  rendered.queryClient.setQueryData(['bookings'], []);

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={rendered.queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useLogout(), { wrapper });

  await act(async () => {
    await result.current.mutateAsync().catch(() => undefined);
  });

  return rendered;
}

describe('Logout', () => {
  it('sends the logout request, clears the session and shows the login', async () => {
    let logoutRequests = 0;
    server.use(
      sessionHandler(clientUser),
      demoUsersHandler(),
      http.post('/api/v1/auth/logout', () => {
        logoutRequests += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const { queryClient, router } = await renderClientHomeAndLogout();

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument();
    expect(logoutRequests).toBe(1);
    expect(queryClient.getQueryData(sessionQueryKey)).toBeNull();
    expect(queryClient.getQueryData(['bookings'])).toBeUndefined();

    await act(async () => {
      await router.navigate('/my-bookings');
    });

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('clears the session and shows the login even when the request fails', async () => {
    server.use(
      sessionHandler(clientUser),
      demoUsersHandler(),
      http.post('/api/v1/auth/logout', () => HttpResponse.error()),
    );

    const { queryClient } = await renderClientHomeAndLogout();

    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument();
    expect(queryClient.getQueryData(sessionQueryKey)).toBeNull();
  });
});
