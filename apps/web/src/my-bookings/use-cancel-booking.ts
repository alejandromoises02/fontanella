import { bookingDetailSchema } from '@fontanella/shared';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiRequest } from '../api/api-request';
import { formatTime } from '../booking/time';
import { notifyError } from '../errors/notify-error';

export function useCancelBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (bookingId: string) =>
      apiRequest(`/bookings/${bookingId}/cancel`, {
        method: 'POST',
        schema: bookingDetailSchema,
      }),
    onSuccess: (booking) => {
      notifications.show({
        color: 'green',
        title: 'Reserva cancelada',
        message: `${booking.room.name} vuelve a estar disponible de ${formatTime(booking.startsAt)} a ${formatTime(booking.endsAt)}.`,
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) {
        return;
      }
      notifyError(error);
    },
    onSettled: () =>
      Promise.all(
        ['my-bookings', 'own-bookings', 'availability'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      ),
  });
}
