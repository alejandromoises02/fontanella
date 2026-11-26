import type { BookingDetailResponse } from '@fontanella/shared';
import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import { BookingSummary } from './booking-summary';
import { useCancelBooking } from './use-cancel-booking';

interface CancelBookingDialogProps {
  booking: BookingDetailResponse;
  onClose: () => void;
}

export function CancelBookingDialog({ booking, onClose }: CancelBookingDialogProps) {
  const cancelBooking = useCancelBooking();

  return (
    <Modal opened onClose={onClose} title="Cancelar reserva" centered>
      <Stack>
        <Text>¿Desea cancelar esta reserva?</Text>
        <BookingSummary booking={booking} />
        <Group justify="flex-end" mt="sm">
          <Button variant="default" onClick={onClose}>
            Volver
          </Button>
          <Button
            color="red"
            loading={cancelBooking.isPending}
            onClick={() => cancelBooking.mutate(booking.id, { onSettled: onClose })}
          >
            Cancelar reserva
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
