import { Anchor, Container, Stack, Title } from '@mantine/core';
import { Link } from 'react-router';
import { homePathFor } from '../session/home-path';
import { SessionLoader } from '../session/session-loader';
import { useSession } from '../session/use-session';

export function NotFoundPage() {
  const session = useSession();

  if (session.isPending) {
    return <SessionLoader />;
  }

  const homePath = session.data ? homePathFor(session.data.role) : '/login';

  return (
    <Container py="xl">
      <Stack>
        <Title order={1}>Página no encontrada</Title>
        <Anchor component={Link} to={homePath}>
          Volver al inicio
        </Anchor>
      </Stack>
    </Container>
  );
}
