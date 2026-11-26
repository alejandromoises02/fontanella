import type { RouteObject } from 'react-router';
import { AdminBookingsPage } from '../admin/bookings/admin-bookings-page';
import { CompaniesPage } from '../admin/companies/companies-page';
import { BookPage } from '../booking/book-page';
import { ProtectedLayout } from '../layout/protected-layout';
import { LoginPage } from '../login/login-page';
import { MyBookingsPage } from '../my-bookings/my-bookings-page';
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
          {
            element: <ProtectedLayout />,
            children: [
              { path: '/', element: <BookPage /> },
              { path: '/my-bookings', element: <MyBookingsPage /> },
            ],
          },
        ],
      },
      {
        path: '/admin',
        element: <RequireRole role="admin" />,
        children: [
          {
            element: <ProtectedLayout />,
            children: [
              { index: true, element: <AdminBookingsPage /> },
              { path: 'companies', element: <CompaniesPage /> },
              { path: 'metrics', element: <PlaceholderPage title="Métricas" /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
