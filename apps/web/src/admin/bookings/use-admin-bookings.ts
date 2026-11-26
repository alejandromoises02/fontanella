import { adminBookingListSchema } from '@fontanella/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../api/api-request';
import { type AdminFilters, toApiQuery } from './admin-filters';

export function useAdminBookings(filters: AdminFilters, page: number, today: string) {
  return useQuery({
    queryKey: ['admin-bookings', filters, page, today],
    queryFn: () =>
      apiRequest(`/admin/bookings?${toApiQuery(filters, page, today).toString()}`, {
        schema: adminBookingListSchema,
      }),
    placeholderData: keepPreviousData,
  });
}
