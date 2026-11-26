import { bookingSchema, type CreateBookingRequest } from '@fontanella/shared';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiRequest } from '../api/api-request';
import { notifyError } from '../errors/notify-error';
import { formatTime } from './time';

interface CreateBookingInput extends CreateBookingRequest {
  roomName: string;
}

export function useCreateBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ roomId, startsAt, endsAt }: CreateBookingInput) =>
      apiRequest('/bookings', {
        method: 'POST',
        body: { roomId, startsAt, endsAt },
        schema: bookingSchema,
      }),
    onSuccess: (booking, { roomName }) => {
      notifications.show({
        color: 'green',
        title: 'Reserva confirmada',
        message: `${roomName}, de ${formatTime(booking.startsAt)} a ${formatTime(booking.endsAt)}`,
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) {
        return;
      }
      notifyError(error);
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['availability'] }),
        queryClient.invalidateQueries({ queryKey: ['own-bookings'] }),
      ]),
  });
}
