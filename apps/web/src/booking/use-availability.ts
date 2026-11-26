import {
  availabilityResponseSchema,
  bookingListSchema,
  bookingRulesResponseSchema,
  facilitiesResponseSchema,
} from '@fontanella/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiRequest } from '../api/api-request';

export function useFacilities() {
  return useQuery({
    queryKey: ['facilities'],
    queryFn: () => apiRequest('/facilities', { schema: facilitiesResponseSchema }),
    staleTime: 5 * 60 * 1000,
  });
}

export function availabilityQueryKey(facilityId: string, date: string) {
  return ['availability', facilityId, date] as const;
}

export function useAvailability(facilityId: string | undefined, date: string) {
  return useQuery({
    queryKey: availabilityQueryKey(facilityId ?? '', date),
    queryFn: () =>
      apiRequest(
        `/availability?${new URLSearchParams({ date, facilityId: facilityId ?? '' }).toString()}`,
        { schema: availabilityResponseSchema },
      ),
    enabled: Boolean(facilityId),
    placeholderData: keepPreviousData,
  });
}

export function useBookingRules() {
  return useQuery({
    queryKey: ['booking-rules'],
    queryFn: () => apiRequest('/booking-rules', { schema: bookingRulesResponseSchema }),
    staleTime: Infinity,
  });
}

export function useOwnBookings(date: string) {
  return useQuery({
    queryKey: ['own-bookings', date],
    queryFn: () =>
      apiRequest(
        `/bookings?${new URLSearchParams({ from: date, to: date, status: 'confirmed', pageSize: '100' }).toString()}`,
        { schema: bookingListSchema },
      ),
    placeholderData: keepPreviousData,
  });
}
