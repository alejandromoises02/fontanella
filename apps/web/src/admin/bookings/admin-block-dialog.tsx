import { BLOCK_TYPES } from '@fontanella/shared';
import { Button, Group, Modal, Select, SimpleGrid, Stack, Textarea } from '@mantine/core';
import { useState } from 'react';
import { DateField } from '../../booking/date-field';
import { endOptions } from '../../booking/end-options';
import { formatTime, initialBookingDate, todayInArgentina } from '../../booking/time';
import { useAvailability, useFacilities } from '../../booking/use-availability';
import { BLOCK_TYPE_LABELS } from './admin-filters';
import { useCreateBlock } from './use-create-block';

const MAX_NOTES_LENGTH = 500;

const TYPE_OPTIONS = BLOCK_TYPES.map((type) => ({ value: type, label: BLOCK_TYPE_LABELS[type] }));

export function AdminBlockDialog({ onClose }: { onClose: () => void }) {
  const facilities = useFacilities();
  const createBlock = useCreateBlock();
  const today = todayInArgentina();
  const [roomId, setRoomId] = useState<string | null>(null);
  const [date, setDate] = useState(() => initialBookingDate());
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const facilityId = facilities.data?.find((facility) =>
    facility.rooms.some((room) => room.id === roomId),
  )?.id;
  const availability = useAvailability(facilityId, date);
  const current =
    availability.data?.facility.id === facilityId && availability.data?.date === date
      ? availability.data
      : undefined;
  const slots = current?.rooms.find((room) => room.id === roomId)?.slots ?? [];
  const startOptions = slots
    .filter((slot) => slot.status === 'free')
    .map((slot) => ({ value: slot.startsAt, label: formatTime(slot.startsAt) }));
  const startIndex = slots.findIndex((slot) => slot.startsAt === start);
  const ends =
    startIndex < 0
      ? []
      : endOptions(slots, startIndex, null).map((option) => ({
          value: option.endsAt,
          label: option.label,
        }));
  const [blockType, setBlockType] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

  const roomOptions =
    facilities.data?.map((facility) => ({
      group: facility.name,
      items: facility.rooms.map((room) => ({ value: room.id, label: room.name })),
    })) ?? [];

  const changeStart = (value: string | null) => {
    setStart(value);
    const index = slots.findIndex((slot) => slot.startsAt === value);
    const next = index < 0 ? [] : endOptions(slots, index, null);
    if (!end || !next.some((option) => option.endsAt === end)) {
      setEnd(next[0]?.endsAt ?? null);
    }
  };

  const changeRoom = (value: string | null) => {
    setRoomId(value);
    setStart(null);
    setEnd(null);
  };

  const changeDate = (value: string) => {
    setDate(value);
    setStart(null);
    setEnd(null);
  };

  const complete = roomId && start && end && blockType;

  const confirm = () => {
    if (!complete) {
      return;
    }
    const trimmed = notes.trim();
    createBlock.mutate(
      {
        roomId,
        startsAt: start,
        endsAt: end,
        blockType: blockType as (typeof BLOCK_TYPES)[number],
        ...(trimmed ? { notes: trimmed } : {}),
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal opened onClose={onClose} title="Bloquear sala" centered size="lg">
      <Stack>
        <Select
          label="Sala"
          placeholder="Elija una sala"
          data={roomOptions}
          value={roomId}
          onChange={changeRoom}
        />
        <DateField value={date} today={today} onChange={changeDate} />
        <SimpleGrid cols={2}>
          <Select
            label="Inicio"
            placeholder="Hora"
            data={startOptions}
            value={start}
            onChange={changeStart}
            disabled={!roomId}
            nothingFoundMessage="No hay horarios libres"
          />
          <Select
            label="Fin"
            placeholder="Hora"
            data={ends}
            value={end}
            onChange={setEnd}
            disabled={!start}
          />
        </SimpleGrid>
        <Select
          label="Tipo"
          placeholder="Elija el tipo"
          data={TYPE_OPTIONS}
          value={blockType}
          onChange={setBlockType}
        />
        <Textarea
          label="Notas"
          description="Opcional"
          value={notes}
          onChange={(event) => setNotes(event.currentTarget.value)}
          maxLength={MAX_NOTES_LENGTH}
          rows={2}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Volver
          </Button>
          <Button disabled={!complete} loading={createBlock.isPending} onClick={confirm}>
            Bloquear sala
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
