import { sessionUserSchema, type SessionUser } from '@fontanella/shared';
import { Alert, Button, Container, Loader, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { z } from 'zod';
import { apiRequest } from '../api/api-request';
import { getErrorMessage } from '../errors/get-error-message';
import { useLogin } from '../session/use-session';

const demoUsersSchema = z.array(sessionUserSchema);

export function LoginPage() {
  const demoUsers = useQuery({
    queryKey: ['demo-users'],
    queryFn: () => apiRequest('/auth/demo-users', { schema: demoUsersSchema }),
  });
  const login = useLogin();

  const admins = demoUsers.data?.filter((user) => user.role === 'admin') ?? [];
  const clients = demoUsers.data?.filter((user) => user.role === 'client') ?? [];

  return (
    <Container size="xs" py="xl">
      <Stack>
        <Title order={1}>Ingresar</Title>
        <Text>Elija un usuario de demostración para ingresar.</Text>

        {login.isError && <Alert color="red">{getErrorMessage(login.error)}</Alert>}

        {demoUsers.isPending && <Loader aria-label="Cargando" />}

        {demoUsers.isError && (
          <Alert color="red">
            <Stack gap="xs" align="flex-start">
              <Text size="sm">{getErrorMessage(demoUsers.error)}</Text>
              <Button size="xs" onClick={() => void demoUsers.refetch()}>
                Reintentar
              </Button>
            </Stack>
          </Alert>
        )}

        {demoUsers.data && (
          <>
            <UserSection
              title="Administración"
              users={admins}
              disabled={login.isPending}
              onSelect={(userId) => login.mutate(userId)}
            />
            <UserSection
              title="Empresas"
              users={clients}
              disabled={login.isPending}
              onSelect={(userId) => login.mutate(userId)}
            />
          </>
        )}
      </Stack>
    </Container>
  );
}

interface UserSectionProps {
  title: string;
  users: SessionUser[];
  disabled: boolean;
  onSelect: (userId: string) => void;
}

function UserSection({ title, users, disabled, onSelect }: UserSectionProps) {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId}>
      <Stack gap="xs">
        <Title order={2} size="h4" id={titleId}>
          {title}
        </Title>
        {users.map((user) => (
          <Button
            key={user.id}
            variant="default"
            justify="space-between"
            disabled={disabled}
            onClick={() => onSelect(user.id)}
            rightSection={user.company && <Text size="sm">{user.company.name}</Text>}
          >
            {user.name}
          </Button>
        ))}
      </Stack>
    </section>
  );
}
