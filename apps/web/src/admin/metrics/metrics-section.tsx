import { Alert, Button, Center, Loader, Stack } from '@mantine/core';
import type { ReactNode } from 'react';
import { getErrorMessage } from '../../errors/get-error-message';

interface SectionStateProps {
  query: { isError: boolean; error: Error | null; data: unknown; refetch: () => unknown };
  children: ReactNode;
}

export function SectionState({ query, children }: SectionStateProps) {
  if (query.isError) {
    return (
      <Stack align="flex-start">
        <Alert color="red" w="100%">
          {getErrorMessage(query.error)}
        </Alert>
        <Button onClick={() => void query.refetch()}>Reintentar</Button>
      </Stack>
    );
  }
  if (!query.data) {
    return (
      <Center py="lg">
        <Loader aria-label="Cargando" />
      </Center>
    );
  }
  return <>{children}</>;
}
