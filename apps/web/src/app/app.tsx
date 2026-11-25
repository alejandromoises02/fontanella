import { MantineProvider, Title } from '@mantine/core';
import { Notifications } from '@mantine/notifications';

export function App() {
  return (
    <MantineProvider>
      <Notifications />
      <Title order={1}>Fontanella</Title>
    </MantineProvider>
  );
}
