import { Center, Loader } from '@mantine/core';

export function SessionLoader() {
  return (
    <Center h="100vh">
      <Loader aria-label="Cargando" />
    </Center>
  );
}
