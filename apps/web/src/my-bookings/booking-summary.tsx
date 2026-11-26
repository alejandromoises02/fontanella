import type { BookingDetailResponse } from '@fontanella/shared';
import { Stack, Text } from '@mantine/core';
import { formatLongDate, formatTime, todayInArgentina } from '../booking/time';

export function bookingDateLabel(booking: BookingDetailResponse): string {
  return formatLongDate(todayInArgentina(new Date(booking.startsAt)));
}

export function bookingTimeLabel(booking: BookingDetailResponse): string {
  return `${formatTime(booking.startsAt)} a ${formatTime(booking.endsAt)}`;
}

export function hasStarted(booking: BookingDetailResponse, now: Date = new Date()): boolean {
  return Date.parse(booking.startsAt) <= now.getTime();
}

export function BookingSummary({ booking }: { booking: BookingDetailResponse }) {
  return (
    <Stack gap="sm">
      <Detail label="Sala" value={booking.room.name} />
      <Detail label="Instalación" value={booking.facility.name} />
      <Detail label="Fecha" value={bookingDateLabel(booking)} />
      <Detail label="Horario" value={bookingTimeLabel(booking)} />
    </Stack>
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
