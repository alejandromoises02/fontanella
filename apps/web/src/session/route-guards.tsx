import type { SessionUser } from '@fontanella/shared';
import { Alert, Button, Center, Stack } from '@mantine/core';
import { Navigate, Outlet } from 'react-router';
import { getErrorMessage } from '../errors/get-error-message';
import { homePathFor } from './home-path';
import { SessionLoader } from './session-loader';
import { useSession } from './use-session';

export function RequireSession() {
  const session = useSession();

  if (session.isPending) {
    return <SessionLoader />;
  }
  if (session.isError) {
    return (
      <Center h="100vh">
        <Stack>
          <Alert color="red">{getErrorMessage(session.error)}</Alert>
          <Button onClick={() => void session.refetch()}>Reintentar</Button>
        </Stack>
      </Center>
    );
  }
  if (!session.data) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

export function RedirectIfSession() {
  const session = useSession();

  if (session.isPending) {
    return <SessionLoader />;
  }
  if (session.data) {
    return <Navigate to={homePathFor(session.data.role)} replace />;
  }
  return <Outlet />;
}

export function RequireRole({ role }: { role: SessionUser['role'] }) {
  const { data: user } = useSession();

  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== role) {
    return <Navigate to={homePathFor(user.role)} replace />;
  }
  return <Outlet />;
}
