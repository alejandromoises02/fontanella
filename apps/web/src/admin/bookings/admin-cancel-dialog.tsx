import type { AdminBookingResponse } from '@fontanella/shared';
import { Button, Group, Modal, Paper, Stack, Text, Textarea } from '@mantine/core';
import { useState } from 'react';
import { formatLongDate, formatTime, todayInArgentina } from '../../booking/time';
import { recordOwner } from './admin-record';
import { useCancelAdminBooking } from './use-cancel-admin-booking';

const MAX_REASON_LENGTH = 500;

interface AdminCancelDialogProps {
  record: AdminBookingResponse;
  onClose: () => void;
}

export function AdminCancelDialog({ record, onClose }: AdminCancelDialogProps) {
  const cancelBooking = useCancelAdminBooking();
  const isBlock = record.type === 'block';
  const action = isBlock ? 'Cancelar bloqueo' : 'Cancelar reserva';
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const confirm = () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Indique el motivo de la cancelación.');
      return;
    }
    cancelBooking.mutate({ id: record.id, reason: trimmed }, { onSettled: onClose });
  };

  return (
    <Modal opened onClose={onClose} title={action} centered>
      <Stack>
        <Paper bg="gray.0" p="sm" radius="md">
          <Text fw={600}>{recordOwner(record)}</Text>
          <Text size="sm">
            {record.room.name}, {record.facility.name}
          </Text>
          <Text size="sm">
            {formatLongDate(todayInArgentina(new Date(record.startsAt)))} ·{' '}
            {formatTime(record.startsAt)} a {formatTime(record.endsAt)}
          </Text>
        </Paper>
        <Textarea
          label="Motivo"
          value={reason}
          onChange={(event) => {
            setReason(event.currentTarget.value);
            setError(null);
          }}
          maxLength={MAX_REASON_LENGTH}
          rows={3}
          error={error}
          description={`${reason.length}/${MAX_REASON_LENGTH}`}
          inputWrapperOrder={['label', 'input', 'error', 'description']}
          data-autofocus
        />
        <Text size="sm" c="dimmed">
          {isBlock
            ? 'La sala vuelve a quedar disponible en ese horario.'
            : 'La empresa verá la reserva cancelada por la administración con este motivo.'}
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Volver
          </Button>
          <Button color="red" loading={cancelBooking.isPending} onClick={confirm}>
            {action}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
