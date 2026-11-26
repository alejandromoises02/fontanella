import { adminBookingSchema } from '@fontanella/shared';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiRequest } from '../../api/api-request';
import { notifyError } from '../../errors/notify-error';

export function useCancelAdminBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiRequest(`/admin/bookings/${id}/cancel`, {
        method: 'POST',
        body: { reason },
        schema: adminBookingSchema,
      }),
    onSuccess: (record) => {
      notifications.show({
        color: 'green',
        title: record.type === 'block' ? 'Bloqueo cancelado' : 'Reserva cancelada',
        message: `${record.room.name} vuelve a estar disponible en ese horario.`,
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) {
        return;
      }
      notifyError(error);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['availability'] });
      return queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
    },
  });
}
