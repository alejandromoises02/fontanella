import type { BookingDetailResponse } from '@fontanella/shared';
import { Button, Group, Modal, Stack } from '@mantine/core';
import { useState } from 'react';
import { BookingSummary, hasStarted } from './booking-summary';
import { CancelBookingDialog } from './cancel-booking-dialog';

interface BookingDetailDialogProps {
  booking: BookingDetailResponse;
  onClose: () => void;
}

export function BookingDetailDialog({ booking, onClose }: BookingDetailDialogProps) {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return <CancelBookingDialog booking={booking} onClose={onClose} />;
  }

  return (
    <Modal opened onClose={onClose} title="Detalle de la reserva" centered>
      <Stack>
        <BookingSummary booking={booking} />
        <Group justify="flex-end" mt="sm">
          <Button variant="default" onClick={onClose}>
            Cerrar
          </Button>
          {!hasStarted(booking) && (
            <Button color="red" variant="light" onClick={() => setConfirming(true)}>
              Cancelar reserva
            </Button>
          )}
        </Group>
      </Stack>
    </Modal>
  );
}
