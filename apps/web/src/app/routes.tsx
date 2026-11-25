import type { RouteObject } from 'react-router';
import { LoginPage } from '../login/login-page';
import { NotFoundPage } from '../pages/not-found-page';
import { PlaceholderPage } from '../pages/placeholder-page';
import { RedirectIfSession, RequireRole, RequireSession } from '../session/route-guards';

export const routes: RouteObject[] = [
  {
    element: <RedirectIfSession />,
    children: [{ path: '/login', element: <LoginPage /> }],
  },
  {
    element: <RequireSession />,
    children: [
      {
        element: <RequireRole role="client" />,
        children: [
          { path: '/', element: <PlaceholderPage title="Reservar" /> },
          { path: '/my-bookings', element: <PlaceholderPage title="Mis reservas" /> },
        ],
      },
      {
        path: '/admin',
        element: <RequireRole role="admin" />,
        children: [
          { index: true, element: <PlaceholderPage title="Reservas" /> },
          { path: 'companies', element: <PlaceholderPage title="Empresas" /> },
          { path: 'metrics', element: <PlaceholderPage title="Métricas" /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
