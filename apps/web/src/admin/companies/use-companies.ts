import { companyListSchema } from '@fontanella/shared';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../api/api-request';

export const companiesQueryKey = ['admin-companies'];

export function useCompanies() {
  return useQuery({
    queryKey: companiesQueryKey,
    queryFn: () => apiRequest('/admin/companies', { schema: companyListSchema }),
  });
}
