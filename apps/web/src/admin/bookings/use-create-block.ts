import { adminBookingSchema, type AdminCreateBlockRequest } from '@fontanella/shared';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiRequest } from '../../api/api-request';
import { notifyError } from '../../errors/notify-error';

export function useCreateBlock() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (block: AdminCreateBlockRequest) =>
      apiRequest('/admin/blocks', { method: 'POST', body: block, schema: adminBookingSchema }),
    onSuccess: (record) => {
      notifications.show({
        color: 'green',
        title: 'Sala bloqueada',
        message: `${record.room.name} queda bloqueada en ese horario.`,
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
