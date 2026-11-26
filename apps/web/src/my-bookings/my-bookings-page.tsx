import type { BookingDetailResponse } from '@fontanella/shared';
import {
  Alert,
  Anchor,
  Button,
  Center,
  Container,
  Group,
  Loader,
  Pagination,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { formatLongDate, formatTime, todayInArgentina } from '../booking/time';
import { getErrorMessage } from '../errors/get-error-message';
import classes from './my-bookings-page.module.css';
import { MY_BOOKINGS_PAGE_SIZE, useMyBookings, type MyBookingsView } from './use-my-bookings';

const VIEWS: { label: string; value: MyBookingsView }[] = [
  { label: 'Próximas', value: 'upcoming' },
  { label: 'Canceladas', value: 'cancelled' },
];

export function MyBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const view: MyBookingsView = searchParams.get('view') === 'cancelled' ? 'cancelled' : 'upcoming';
  const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
  const bookings = useMyBookings(view, page);

  const navigate = (next: { view?: MyBookingsView; page?: number }) => {
    const params = new URLSearchParams();
    const nextView = next.view ?? view;
    if (nextView === 'cancelled') {
      params.set('view', 'cancelled');
    }
    const nextPage = next.page ?? 1;
    if (nextPage > 1) {
      params.set('page', String(nextPage));
    }
    setSearchParams(params);
  };

  const totalPages = bookings.data ? Math.ceil(bookings.data.total / MY_BOOKINGS_PAGE_SIZE) : 0;

  return (
    <Container size="lg" py="xl">
      <div className={classes.intro}>
        <Title order={1}>Mis reservas</Title>
        <Text className={classes.subtitle}>Consulte y cancele las reservas de su empresa.</Text>
      </div>

      <SegmentedControl
        mb="md"
        data={VIEWS}
        value={view}
        onChange={(value) => navigate({ view: value as MyBookingsView })}
      />

      <Paper className={classes.card} p="lg" radius="lg">
        {bookings.isError ? (
          <Stack align="flex-start">
            <Alert color="red" w="100%">
              {getErrorMessage(bookings.error)}
            </Alert>
            <Button onClick={() => void bookings.refetch()}>Reintentar</Button>
          </Stack>
        ) : !bookings.data ? (
          <Center py="xl">
            <Loader aria-label="Cargando" />
          </Center>
        ) : bookings.data.items.length === 0 ? (
          <EmptyState view={view} />
        ) : (
          <Stack>
            <ul className={classes.list} aria-label="Reservas">
              {bookings.data.items.map((booking) => (
                <BookingItem key={booking.id} booking={booking} />
              ))}
            </ul>
            {totalPages > 1 && (
              <Group justify="center">
                <Pagination
                  total={totalPages}
                  value={page}
                  onChange={(next) => navigate({ page: next })}
                />
              </Group>
            )}
          </Stack>
        )}
      </Paper>
    </Container>
  );
}

function EmptyState({ view }: { view: MyBookingsView }) {
  if (view === 'cancelled') {
    return <Text c="dimmed">No tiene reservas canceladas.</Text>;
  }
  return (
    <Stack gap="xs" align="flex-start">
      <Text c="dimmed">No tiene reservas próximas.</Text>
      <Anchor component={Link} to="/">
        Reservar una sala
      </Anchor>
    </Stack>
  );
}

export function bookingDateLabel(booking: BookingDetailResponse): string {
  return formatLongDate(todayInArgentina(new Date(booking.startsAt)));
}

export function bookingTimeLabel(booking: BookingDetailResponse): string {
  return `${formatTime(booking.startsAt)} a ${formatTime(booking.endsAt)}`;
}

function BookingItem({ booking, action }: { booking: BookingDetailResponse; action?: ReactNode }) {
  return (
    <li className={classes.item}>
      <div className={classes.when}>
        <Text fw={600}>{bookingDateLabel(booking)}</Text>
        <Text size="sm" className={classes.time}>
          {bookingTimeLabel(booking)}
        </Text>
      </div>
      <div className={classes.where}>
        <Text fw={500}>{booking.room.name}</Text>
        <Text size="sm" c="dimmed">
          {booking.facility.name}
        </Text>
      </div>
      {booking.cancellation ? (
        <div>
          <Text size="sm" fw={500}>
            {booking.cancellation.cancelledBy === 'admin'
              ? 'Cancelada por la administración'
              : 'Cancelada por su empresa'}
          </Text>
          {booking.cancellation.reason && (
            <Text size="sm" c="dimmed">
              {booking.cancellation.reason}
            </Text>
          )}
        </div>
      ) : (
        action
      )}
    </li>
  );
}
