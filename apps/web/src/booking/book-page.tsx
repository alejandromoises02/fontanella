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
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { getErrorMessage } from '../errors/get-error-message';
import { notifyError } from '../errors/notify-error';
import { AvailabilityGrid, type SlotSelection } from './availability-grid';
import { BookingDetailDialog } from '../my-bookings/booking-detail-dialog';
import { BookingModal } from './booking-modal';
import { DateField } from './date-field';
import classes from './book-page.module.css';
import { initialBookingDate, todayInArgentina } from './time';
import {
  useAvailability,
  useBookingRules,
  useFacilities,
  useOwnBookings,
} from './use-availability';
import { useCreateBooking } from './use-create-booking';
import { useNow } from './use-now';

export function BookPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const now = useNow();
  const today = todayInArgentina(now);
  const date = searchParams.get('date') ?? initialBookingDate(now);

  const facilities = useFacilities();
  const facilityId = searchParams.get('facility') ?? facilities.data?.[0]?.id;
  const availability = useAvailability(facilityId, date);
  const bookingRules = useBookingRules();
  const ownBookings = useOwnBookings(date);
  const createBooking = useCreateBooking();
  const [selection, setSelection] = useState<SlotSelection | null>(null);
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const [openBookingId, setOpenBookingId] = useState<string | null>(null);
  const [roomByFacility, setRoomByFacility] = useState<Record<string, string>>({});
  const activeRoomId = facilityId ? roomByFacility[facilityId] : undefined;

  const changeRoom = (roomId: string) => {
    if (facilityId) {
      setRoomByFacility((current) => ({ ...current, [facilityId]: roomId }));
    }
  };
  const openBooking = ownBookings.data?.items.find((booking) => booking.id === openBookingId);

  const confirmBooking = ({ startsAt, endsAt }: { startsAt: string; endsAt: string }) => {
    if (!selection) {
      return;
    }
    const { room, slotIndex } = selection;
    createBooking.mutate(
      { roomId: room.id, roomName: room.name, startsAt, endsAt },
      {
        onSuccess: () => {
          const slots = room.slots.slice(slotIndex).filter((slot) => slot.startsAt < endsAt);
          setConfirmed(slots.map((slot) => `${room.id}|${slot.startsAt}`));
        },
        onSettled: () => setSelection(null),
      },
    );
  };

  const selectSlot = (slot: SlotSelection) => {
    if (bookingRules.isError) {
      notifyError(bookingRules.error);
      return;
    }
    setSelection(slot);
  };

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
    <Container size="lg" py={{ base: 'md', sm: 'xl' }}>
      <div className={classes.intro}>
        <Title order={1}>Reservar una sala</Title>
        <Text className={classes.subtitle}>Elija un horario libre para reservar.</Text>
      </div>

      <Group mb="md" align="flex-end" className={classes.filters}>
        <DateField
          value={date}
          today={today}
          onChange={(value) => updateSearch('date', value)}
          className={classes.dateField}
        />
        <Select
          label="Instalación"
          data={
            facilities.data?.map((facility) => ({ value: facility.id, label: facility.name })) ?? []
          }
          value={facilityId ?? null}
          onChange={(value) => updateSearch('facility', value)}
          allowDeselect={false}
          className={classes.facilityField}
        />
      </Group>

      <Paper
        className={classes.card}
        p={{ base: 'xs', sm: 'md' }}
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
            key={`${availability.data.facility.id}|${availability.data.date}`}
            availability={availability.data}
            ownBookings={
              ownBookings.data?.items.map((booking) => ({
                id: booking.id,
                roomId: booking.room.id,
                startsAt: booking.startsAt,
                endsAt: booking.endsAt,
              })) ?? []
            }
            maxDurationMinutes={bookingRules.data?.maxDurationMinutes ?? null}
            now={date === today ? now : null}
            confirmed={confirmed}
            activeRoomId={activeRoomId}
            onSelect={selectSlot}
            onOpenBooking={setOpenBookingId}
            onRoomChange={changeRoom}
          />
        ) : (
          <Center py="xl">
            <Loader aria-label="Cargando" />
          </Center>
        )}
      </Paper>

      {selection && availability.data && bookingRules.data && (
        <BookingModal
          key={`${selection.room.id}|${selection.slotIndex}|${selection.endIndex ?? ''}`}
          selection={selection}
          facilityName={availability.data.facility.name}
          maxDurationMinutes={bookingRules.data.maxDurationMinutes}
          date={date}
          submitting={createBooking.isPending}
          onClose={() => setSelection(null)}
          onConfirm={confirmBooking}
        />
      )}

      {openBooking && (
        <BookingDetailDialog
          key={openBooking.id}
          booking={openBooking}
          onClose={() => setOpenBookingId(null)}
        />
      )}
    </Container>
  );
}
