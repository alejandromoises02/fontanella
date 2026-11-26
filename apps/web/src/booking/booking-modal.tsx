import { Button, Group, Modal, Select, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import type { SlotSelection } from './availability-grid';
import { endOptions } from './end-options';
import { formatLongDate, formatTime } from './time';

interface BookingModalProps {
  selection: SlotSelection;
  facilityName: string;
  maxDurationMinutes: number | null;
  date: string;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (booking: { startsAt: string; endsAt: string }) => void;
}

export function BookingModal({
  selection,
  facilityName,
  maxDurationMinutes,
  date,
  submitting,
  onClose,
  onConfirm,
}: BookingModalProps) {
  const { room, slotIndex, endIndex } = selection;
  const startsAt = room.slots[slotIndex]?.startsAt ?? '';
  const options = endOptions(room.slots, slotIndex, maxDurationMinutes);
  const draggedEnd = endIndex === undefined ? undefined : room.slots[endIndex];
  const draggedEndsAt = draggedEnd
    ? new Date(Date.parse(draggedEnd.startsAt) + 30 * 60 * 1000).toISOString()
    : undefined;
  const [endsAt, setEndsAt] = useState(
    options.find((option) => option.endsAt === draggedEndsAt)?.endsAt ?? options[0]?.endsAt ?? '',
  );

  return (
    <Modal opened onClose={onClose} title={`Reservar ${room.name}`} centered>
      <Stack>
        <Detail label="Instalación" value={facilityName} />
        <Detail label="Sala" value={`${room.name}, ${room.capacity} personas`} />
        <Detail label="Fecha" value={formatLongDate(date)} />
        <Detail label="Inicio" value={formatTime(startsAt)} />
        <Select
          label="Fin"
          data={options.map((option) => ({ value: option.endsAt, label: option.label }))}
          value={endsAt}
          onChange={(value) => value && setEndsAt(value)}
          allowDeselect={false}
          comboboxProps={{ withinPortal: false }}
        />
        <Group justify="flex-end" mt="sm">
          <Button variant="default" onClick={onClose}>
            Cancelar
          </Button>
          <Button loading={submitting} onClick={() => onConfirm({ startsAt, endsAt })}>
            Confirmar reserva
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text>{value}</Text>
    </div>
  );
}
