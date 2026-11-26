import {
  companyDeletionPreviewSchema,
  companyListSchema,
  companySchema,
  deletedCompanySchema,
} from '@fontanella/shared';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiRequest } from '../../api/api-request';
import { notifyError } from '../../errors/notify-error';

export const companiesQueryKey = ['admin-companies'];

export function useCompanies() {
  return useQuery({
    queryKey: companiesQueryKey,
    queryFn: () => apiRequest('/admin/companies', { schema: companyListSchema }),
  });
}

function notifyUnlessExpired(error: Error) {
  if (error instanceof ApiError && error.status === 401) {
    return;
  }
  notifyError(error);
}

export function useCreateCompany() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) =>
      apiRequest('/admin/companies', { method: 'POST', body: { name }, schema: companySchema }),
    onSuccess: (company) => {
      notifications.show({
        color: 'green',
        title: 'Empresa dada de alta',
        message: `${company.name} ya puede reservar salas.`,
      });
      return queryClient.invalidateQueries({ queryKey: companiesQueryKey });
    },
    onError: notifyUnlessExpired,
  });
}

export function useDeletionPreview(companyId: string | null) {
  return useQuery({
    queryKey: ['admin-company-deletion-preview', companyId],
    queryFn: () =>
      apiRequest(`/admin/companies/${companyId}/deletion-preview`, {
        schema: companyDeletionPreviewSchema,
      }),
    enabled: companyId !== null,
    gcTime: 0,
  });
}

export function useDeleteCompany() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (companyId: string) =>
      apiRequest(`/admin/companies/${companyId}`, {
        method: 'DELETE',
        schema: deletedCompanySchema,
      }),
    onSuccess: (deleted) => {
      notifications.show({
        color: 'green',
        title: 'Empresa dada de baja',
        message:
          deleted.cancelledBookings === 1
            ? 'Se canceló 1 reserva.'
            : `Se cancelaron ${deleted.cancelledBookings} reservas.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
      return queryClient.invalidateQueries({ queryKey: companiesQueryKey });
    },
    onError: notifyUnlessExpired,
  });
}
