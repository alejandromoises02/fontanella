import type { AdminBookingResponse } from '@fontanella/shared';
import { Badge, Button, Text } from '@mantine/core';
import { useState } from 'react';
import { formatShortDate, formatTime } from '../../booking/time';
import { BLOCK_TYPE_LABELS } from './admin-filters';
import classes from './admin-bookings-page.module.css';

export function recordWhen(record: AdminBookingResponse) {
  return {
    date: formatShortDate(record.startsAt),
    time: `${formatTime(record.startsAt)} a ${formatTime(record.endsAt)}`,
  };
}

export function recordOwner(record: AdminBookingResponse): string {
  if (record.type === 'block' && record.blockType) {
    return `Bloqueo · ${BLOCK_TYPE_LABELS[record.blockType]}`;
  }
  return record.company?.name ?? '';
}

export function OwnerLabel({ record }: { record: AdminBookingResponse }) {
  return record.type === 'block' ? (
    <>
      <Badge color="orange" variant="light" radius="sm" tt="none" className={classes.badge}>
        {recordOwner(record)}
      </Badge>
      {record.notes && <Notes text={record.notes} />}
    </>
  ) : (
    <Text size="sm">{recordOwner(record)}</Text>
  );
}

export function StatusLabel({ record, now }: { record: AdminBookingResponse; now: Date }) {
  if (record.status === 'confirmed' && hasStarted(record, now)) {
    return (
      <Badge color="indigo" variant="light" tt="none" className={classes.badge}>
        Realizada
      </Badge>
    );
  }
  if (record.status === 'confirmed') {
    return (
      <Badge color="green" variant="light" tt="none" className={classes.badge}>
        Confirmada
      </Badge>
    );
  }
  const { cancellation } = record;
  return (
    <>
      <Badge color="gray" variant="light" tt="none" className={classes.badge}>
        Cancelada
      </Badge>
      {cancellation && (
        <Text size="xs" c="dimmed" mt={2}>
          {cancellation.reason ?? `Cancelada por ${cancellation.cancelledBy.name}`}
        </Text>
      )}
    </>
  );
}

function hasStarted(record: AdminBookingResponse, now: Date): boolean {
  return Date.parse(record.startsAt) <= now.getTime();
}

export function canCancel(record: AdminBookingResponse, now: Date): boolean {
  return record.status === 'confirmed' && !hasStarted(record, now);
}

const LONG_NOTES = 120;

function Notes({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > LONG_NOTES;

  return (
    <>
      <Text
        size="sm"
        mt={2}
        lineClamp={long && !expanded ? 2 : undefined}
        className={classes.notes}
      >
        {text}
      </Text>
      {long && (
        <Button
          variant="transparent"
          size="compact-xs"
          px={0}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Ver menos' : 'Ver más'}
        </Button>
      )}
    </>
  );
}
