import {
  companyMetricsResponseSchema,
  heatmapResponseSchema,
  occupancyResponseSchema,
  segmentsResponseSchema,
} from '@fontanella/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../api/api-request';
import type { Period } from './metrics-period';

function query(period: Period, extra: Record<string, string | undefined> = {}): string {
  const params = new URLSearchParams({ from: period.from, to: period.to });
  for (const [key, value] of Object.entries(extra)) {
    if (value) {
      params.set(key, value);
    }
  }
  return params.toString();
}

export function useOccupancy(period: Period, groupBy: 'room' | 'facility') {
  return useQuery({
    queryKey: ['metrics', 'occupancy', period, groupBy],
    queryFn: () =>
      apiRequest(`/admin/metrics/occupancy?${query(period, { groupBy })}`, {
        schema: occupancyResponseSchema,
      }),
    placeholderData: keepPreviousData,
  });
}

export function useCompanyMetrics(period: Period) {
  return useQuery({
    queryKey: ['metrics', 'companies', period],
    queryFn: () =>
      apiRequest(`/admin/metrics/companies?${query(period)}`, {
        schema: companyMetricsResponseSchema,
      }),
    placeholderData: keepPreviousData,
  });
}

export function useHeatmap(period: Period, facilityId: string | null) {
  return useQuery({
    queryKey: ['metrics', 'heatmap', period, facilityId],
    queryFn: () =>
      apiRequest(
        `/admin/metrics/heatmap?${query(period, { facilityId: facilityId ?? undefined })}`,
        {
          schema: heatmapResponseSchema,
        },
      ),
    placeholderData: keepPreviousData,
  });
}

export function useSegments(period: Period) {
  return useQuery({
    queryKey: ['metrics', 'segments', period],
    queryFn: () =>
      apiRequest(`/admin/metrics/segments?${query(period)}`, { schema: segmentsResponseSchema }),
    placeholderData: keepPreviousData,
  });
}
