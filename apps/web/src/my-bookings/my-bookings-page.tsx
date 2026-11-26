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
import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { getErrorMessage } from '../errors/get-error-message';
import { bookingDateLabel, bookingTimeLabel, hasStarted } from './booking-summary';
import { CancelBookingDialog } from './cancel-booking-dialog';
import classes from './my-bookings-page.module.css';
import { MY_BOOKINGS_PAGE_SIZE, useMyBookings, type MyBookingsView } from './use-my-bookings';

const VIEWS: { label: string; value: MyBookingsView }[] = [
  { label: 'Próximas', value: 'upcoming' },
  { label: 'Historial', value: 'history' },
  { label: 'Canceladas', value: 'cancelled' },
];

export function MyBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedView = searchParams.get('view');
  const view: MyBookingsView =
    VIEWS.find((option) => option.value === requestedView)?.value ?? 'upcoming';
  const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
  const bookings = useMyBookings(view, page);
  const [cancelling, setCancelling] = useState<BookingDetailResponse | null>(null);

  const navigate = (next: { view?: MyBookingsView; page?: number }) => {
    const params = new URLSearchParams();
    const nextView = next.view ?? view;
    if (nextView !== 'upcoming') {
      params.set('view', nextView);
    }
    const nextPage = next.page ?? 1;
    if (nextPage > 1) {
      params.set('page', String(nextPage));
    }
    setSearchParams(params);
  };

  const totalPages = bookings.data ? Math.ceil(bookings.data.total / MY_BOOKINGS_PAGE_SIZE) : 0;

  if (bookings.data && bookings.data.items.length === 0 && totalPages > 0 && page > totalPages) {
    const params = new URLSearchParams(searchParams);
    if (totalPages > 1) {
      params.set('page', String(totalPages));
    } else {
      params.delete('page');
    }
    const search = params.toString();
    return <Navigate to={search ? `?${search}` : '.'} replace />;
  }

  return (
    <Container size="lg" py={{ base: 'md', sm: 'xl' }}>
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

      <Paper className={classes.card} p={{ base: 'md', sm: 'lg' }} radius="lg">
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
                <BookingItem
                  key={booking.id}
                  booking={booking}
                  onCancel={
                    view !== 'upcoming' || hasStarted(booking)
                      ? undefined
                      : () => setCancelling(booking)
                  }
                />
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

      {cancelling && (
        <CancelBookingDialog booking={cancelling} onClose={() => setCancelling(null)} />
      )}
    </Container>
  );
}

function EmptyState({ view }: { view: MyBookingsView }) {
  if (view === 'cancelled') {
    return <Text c="dimmed">No tiene reservas canceladas.</Text>;
  }
  if (view === 'history') {
    return <Text c="dimmed">Todavía no tiene reservas realizadas.</Text>;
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

interface BookingItemProps {
  booking: BookingDetailResponse;
  onCancel: (() => void) | undefined;
}

function BookingItem({ booking, onCancel }: BookingItemProps) {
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
        onCancel && (
          <Button variant="light" color="red" onClick={onCancel}>
            Cancelar reserva
          </Button>
        )
      )}
    </li>
  );
}
