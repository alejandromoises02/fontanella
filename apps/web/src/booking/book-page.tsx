import {
  Alert,
  Button,
  Center,
  Container,
  Group,
  Loader,
  Paper,
  Select,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useSearchParams } from 'react-router';
import { getErrorMessage } from '../errors/get-error-message';
import { AvailabilityGrid } from './availability-grid';
import { DateField } from './date-field';
import classes from './book-page.module.css';
import { initialBookingDate, todayInArgentina } from './time';
import { useAvailability, useFacilities } from './use-availability';
import { useNow } from './use-now';

export function BookPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const now = useNow();
  const today = todayInArgentina(now);
  const date = searchParams.get('date') ?? initialBookingDate(now);

  const facilities = useFacilities();
  const facilityId = searchParams.get('facility') ?? facilities.data?.[0]?.id;
  const availability = useAvailability(facilityId, date);

  const updateSearch = (key: 'date' | 'facility', value: string | null) => {
    if (!value) {
      return;
    }
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set(key, value);
      return next;
    });
  };

  const error = facilities.error ?? availability.error;
  const retry = () => {
    void (facilities.isError ? facilities.refetch() : availability.refetch());
  };

  return (
    <Container size="lg" py="xl">
      <div className={classes.intro}>
        <Title order={1}>Reservar una sala</Title>
        <Text className={classes.subtitle}>Elija un horario libre para reservar.</Text>
      </div>

      <Group mb="md" align="flex-end">
        <DateField value={date} today={today} onChange={(value) => updateSearch('date', value)} />
        <Select
          label="Instalación"
          data={
            facilities.data?.map((facility) => ({ value: facility.id, label: facility.name })) ?? []
          }
          value={facilityId ?? null}
          onChange={(value) => updateSearch('facility', value)}
          allowDeselect={false}
          w={220}
        />
      </Group>

      <Paper
        className={classes.card}
        p="md"
        radius="lg"
        mod={{ loading: !availability.data && !error }}
      >
        {error ? (
          <Stack align="flex-start">
            <Alert color="red" w="100%">
              {getErrorMessage(error)}
            </Alert>
            <Button onClick={retry}>Reintentar</Button>
          </Stack>
        ) : availability.data ? (
          <AvailabilityGrid
            availability={availability.data}
            now={date === today ? now : null}
            onSelect={() => undefined}
          />
        ) : (
          <Center py="xl">
            <Loader aria-label="Cargando" />
          </Center>
        )}
      </Paper>
    </Container>
  );
}
