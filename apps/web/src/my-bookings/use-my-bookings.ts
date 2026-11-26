import { bookingListSchema } from '@fontanella/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiRequest } from '../api/api-request';
import { todayInArgentina } from '../booking/time';

export const MY_BOOKINGS_PAGE_SIZE = 20;

export type MyBookingsView = 'upcoming' | 'cancelled';

export function useMyBookings(view: MyBookingsView, page: number) {
  return useQuery({
    queryKey: ['my-bookings', view, page],
    queryFn: () => {
      const query = new URLSearchParams({
        page: String(page),
        pageSize: String(MY_BOOKINGS_PAGE_SIZE),
      });
      if (view === 'upcoming') {
        query.set('status', 'confirmed');
        query.set('from', todayInArgentina());
      } else {
        query.set('status', 'cancelled');
      }
      return apiRequest(`/bookings?${query.toString()}`, { schema: bookingListSchema });
    },
    placeholderData: keepPreviousData,
  });
}
