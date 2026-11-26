import { http, HttpResponse } from 'msw';

export const occupancyByRoom = {
  groupBy: 'room',
  period: {
    from: '2026-10-29',
    to: '2026-11-25',
  },
  items: [
    {
      id: '20000000-0000-4000-8000-000000000003',
      name: 'Boardroom',
      availableHours: 240,
      bookedHours: 17.5,
      blockedHours: 0,
      occupancyRate: 0.0729,
      facility: {
        id: '10000000-0000-4000-8000-000000000001',
        name: 'Downtown',
      },
    },
    {
      id: '20000000-0000-4000-8000-000000000001',
      name: 'Focus',
      availableHours: 240,
      bookedHours: 8.5,
      blockedHours: 0,
      occupancyRate: 0.0354,
      facility: {
        id: '10000000-0000-4000-8000-000000000001',
        name: 'Downtown',
      },
    },
    {
      id: '20000000-0000-4000-8000-000000000002',
      name: 'Studio',
      availableHours: 240,
      bookedHours: 16,
      blockedHours: 0,
      occupancyRate: 0.0667,
      facility: {
        id: '10000000-0000-4000-8000-000000000001',
        name: 'Downtown',
      },
    },
    {
      id: '20000000-0000-4000-8000-000000000004',
      name: 'Harbor',
      availableHours: 240,
      bookedHours: 8.5,
      blockedHours: 0,
      occupancyRate: 0.0354,
      facility: {
        id: '10000000-0000-4000-8000-000000000002',
        name: 'Riverside',
      },
    },
    {
      id: '20000000-0000-4000-8000-000000000005',
      name: 'Lighthouse',
      availableHours: 240,
      bookedHours: 27.5,
      blockedHours: 0,
      occupancyRate: 0.1146,
      facility: {
        id: '10000000-0000-4000-8000-000000000002',
        name: 'Riverside',
      },
    },
  ],
};

export const occupancyByFacility = {
  groupBy: 'facility',
  period: {
    from: '2026-10-29',
    to: '2026-11-25',
  },
  items: [
    {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Downtown',
      availableHours: 720,
      bookedHours: 42,
      blockedHours: 0,
      occupancyRate: 0.0583,
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      name: 'Riverside',
      availableHours: 480,
      bookedHours: 36,
      blockedHours: 0,
      occupancyRate: 0.075,
    },
  ],
};

export const companyMetrics = {
  period: {
    from: '2026-10-29',
    to: '2026-11-25',
  },
  items: [
    {
      id: '30000000-0000-4000-8000-000000000001',
      name: 'Atlas Consulting',
      active: true,
      bookedHours: 49,
      bookings: 20,
      cancelledBookings: 0,
      cancellationRate: 0,
    },
    {
      id: '30000000-0000-4000-8000-000000000002',
      name: 'Brightline Studio',
      active: true,
      bookedHours: 17,
      bookings: 8,
      cancelledBookings: 0,
      cancellationRate: 0,
    },
    {
      id: '30000000-0000-4000-8000-000000000004',
      name: 'Driftwood Logistics',
      active: true,
      bookedHours: 12,
      bookings: 16,
      cancelledBookings: 8,
      cancellationRate: 0.5,
    },
  ],
};

export const heatmap = {
  period: {
    from: '2026-10-29',
    to: '2026-11-25',
  },
  facility: null,
  cells: [
    {
      weekday: 1,
      startTime: '08:00',
      occupancyRate: 0,
    },
    {
      weekday: 1,
      startTime: '08:30',
      occupancyRate: 0,
    },
    {
      weekday: 1,
      startTime: '09:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 1,
      startTime: '09:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 1,
      startTime: '10:00',
      occupancyRate: 0.15,
    },
    {
      weekday: 1,
      startTime: '10:30',
      occupancyRate: 0.15,
    },
    {
      weekday: 1,
      startTime: '11:00',
      occupancyRate: 0.15,
    },
    {
      weekday: 1,
      startTime: '11:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 1,
      startTime: '12:00',
      occupancyRate: 0.1,
    },
    {
      weekday: 1,
      startTime: '12:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 1,
      startTime: '13:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 1,
      startTime: '13:30',
      occupancyRate: 0,
    },
    {
      weekday: 1,
      startTime: '14:00',
      occupancyRate: 0.15,
    },
    {
      weekday: 1,
      startTime: '14:30',
      occupancyRate: 0.15,
    },
    {
      weekday: 1,
      startTime: '15:00',
      occupancyRate: 0.2,
    },
    {
      weekday: 1,
      startTime: '15:30',
      occupancyRate: 0.25,
    },
    {
      weekday: 1,
      startTime: '16:00',
      occupancyRate: 0.2,
    },
    {
      weekday: 1,
      startTime: '16:30',
      occupancyRate: 0.15,
    },
    {
      weekday: 1,
      startTime: '17:00',
      occupancyRate: 0.1,
    },
    {
      weekday: 1,
      startTime: '17:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 1,
      startTime: '18:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 1,
      startTime: '18:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 1,
      startTime: '19:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 1,
      startTime: '19:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 2,
      startTime: '08:00',
      occupancyRate: 0,
    },
    {
      weekday: 2,
      startTime: '08:30',
      occupancyRate: 0,
    },
    {
      weekday: 2,
      startTime: '09:00',
      occupancyRate: 0,
    },
    {
      weekday: 2,
      startTime: '09:30',
      occupancyRate: 0,
    },
    {
      weekday: 2,
      startTime: '10:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 2,
      startTime: '10:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 2,
      startTime: '11:00',
      occupancyRate: 0.1,
    },
    {
      weekday: 2,
      startTime: '11:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 2,
      startTime: '12:00',
      occupancyRate: 0.1,
    },
    {
      weekday: 2,
      startTime: '12:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 2,
      startTime: '13:00',
      occupancyRate: 0.1,
    },
    {
      weekday: 2,
      startTime: '13:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 2,
      startTime: '14:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 2,
      startTime: '14:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 2,
      startTime: '15:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 2,
      startTime: '15:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 2,
      startTime: '16:00',
      occupancyRate: 0.15,
    },
    {
      weekday: 2,
      startTime: '16:30',
      occupancyRate: 0.15,
    },
    {
      weekday: 2,
      startTime: '17:00',
      occupancyRate: 0.15,
    },
    {
      weekday: 2,
      startTime: '17:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 2,
      startTime: '18:00',
      occupancyRate: 0,
    },
    {
      weekday: 2,
      startTime: '18:30',
      occupancyRate: 0,
    },
    {
      weekday: 2,
      startTime: '19:00',
      occupancyRate: 0,
    },
    {
      weekday: 2,
      startTime: '19:30',
      occupancyRate: 0,
    },
    {
      weekday: 3,
      startTime: '08:00',
      occupancyRate: 0,
    },
    {
      weekday: 3,
      startTime: '08:30',
      occupancyRate: 0,
    },
    {
      weekday: 3,
      startTime: '09:00',
      occupancyRate: 0,
    },
    {
      weekday: 3,
      startTime: '09:30',
      occupancyRate: 0,
    },
    {
      weekday: 3,
      startTime: '10:00',
      occupancyRate: 0,
    },
    {
      weekday: 3,
      startTime: '10:30',
      occupancyRate: 0,
    },
    {
      weekday: 3,
      startTime: '11:00',
      occupancyRate: 0,
    },
    {
      weekday: 3,
      startTime: '11:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 3,
      startTime: '12:00',
      occupancyRate: 0.15,
    },
    {
      weekday: 3,
      startTime: '12:30',
      occupancyRate: 0.2,
    },
    {
      weekday: 3,
      startTime: '13:00',
      occupancyRate: 0.25,
    },
    {
      weekday: 3,
      startTime: '13:30',
      occupancyRate: 0.25,
    },
    {
      weekday: 3,
      startTime: '14:00',
      occupancyRate: 0.2,
    },
    {
      weekday: 3,
      startTime: '14:30',
      occupancyRate: 0.15,
    },
    {
      weekday: 3,
      startTime: '15:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 3,
      startTime: '15:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 3,
      startTime: '16:00',
      occupancyRate: 0.1,
    },
    {
      weekday: 3,
      startTime: '16:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 3,
      startTime: '17:00',
      occupancyRate: 0.15,
    },
    {
      weekday: 3,
      startTime: '17:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 3,
      startTime: '18:00',
      occupancyRate: 0.1,
    },
    {
      weekday: 3,
      startTime: '18:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 3,
      startTime: '19:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 3,
      startTime: '19:30',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '08:00',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '08:30',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '09:00',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '09:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 4,
      startTime: '10:00',
      occupancyRate: 0.15,
    },
    {
      weekday: 4,
      startTime: '10:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 4,
      startTime: '11:00',
      occupancyRate: 0.1,
    },
    {
      weekday: 4,
      startTime: '11:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 4,
      startTime: '12:00',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '12:30',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '13:00',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '13:30',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '14:00',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '14:30',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '15:00',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '15:30',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '16:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 4,
      startTime: '16:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 4,
      startTime: '17:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 4,
      startTime: '17:30',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '18:00',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '18:30',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '19:00',
      occupancyRate: 0,
    },
    {
      weekday: 4,
      startTime: '19:30',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '08:00',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '08:30',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '09:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 5,
      startTime: '09:30',
      occupancyRate: 0.1,
    },
    {
      weekday: 5,
      startTime: '10:00',
      occupancyRate: 0.15,
    },
    {
      weekday: 5,
      startTime: '10:30',
      occupancyRate: 0.25,
    },
    {
      weekday: 5,
      startTime: '11:00',
      occupancyRate: 0.2,
    },
    {
      weekday: 5,
      startTime: '11:30',
      occupancyRate: 0.15,
    },
    {
      weekday: 5,
      startTime: '12:00',
      occupancyRate: 0.15,
    },
    {
      weekday: 5,
      startTime: '12:30',
      occupancyRate: 0.15,
    },
    {
      weekday: 5,
      startTime: '13:00',
      occupancyRate: 0.05,
    },
    {
      weekday: 5,
      startTime: '13:30',
      occupancyRate: 0.05,
    },
    {
      weekday: 5,
      startTime: '14:00',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '14:30',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '15:00',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '15:30',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '16:00',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '16:30',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '17:00',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '17:30',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '18:00',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '18:30',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '19:00',
      occupancyRate: 0,
    },
    {
      weekday: 5,
      startTime: '19:30',
      occupancyRate: 0,
    },
  ],
};

export const segments = {
  period: {
    from: '2026-10-29',
    to: '2026-11-25',
  },
  previousPeriod: {
    from: '2026-10-01',
    to: '2026-10-28',
  },
  segments: [
    {
      segment: 'top',
      suggestedAction: 'loyalty_discount',
      companies: [
        {
          id: '30000000-0000-4000-8000-000000000001',
          name: 'Atlas Consulting',
          bookedHours: 49,
          previousBookedHours: 47,
          cancellationRate: 0,
        },
      ],
    },
    {
      segment: 'declining',
      suggestedAction: 'retention_offer',
      companies: [
        {
          id: '30000000-0000-4000-8000-000000000002',
          name: 'Brightline Studio',
          bookedHours: 17,
          previousBookedHours: 40,
          cancellationRate: 0,
        },
        {
          id: '30000000-0000-4000-8000-000000000003',
          name: 'Cedar Legal',
          bookedHours: 0,
          previousBookedHours: 16.5,
          cancellationRate: 0,
        },
      ],
    },
    {
      segment: 'low_usage',
      suggestedAction: 'reactivation_incentive',
      companies: [
        {
          id: '30000000-0000-4000-8000-000000000003',
          name: 'Cedar Legal',
          bookedHours: 0,
          previousBookedHours: 16.5,
          cancellationRate: 0,
        },
      ],
    },
    {
      segment: 'high_cancellation',
      suggestedAction: 'cancellation_policy_review',
      companies: [
        {
          id: '30000000-0000-4000-8000-000000000004',
          name: 'Driftwood Logistics',
          bookedHours: 12,
          previousBookedHours: 11,
          cancellationRate: 0.5,
        },
      ],
    },
  ],
  lowOccupancySlots: [
    {
      weekday: 1,
      startTime: '08:00',
      occupancyRate: 0,
    },
    {
      weekday: 1,
      startTime: '08:30',
      occupancyRate: 0,
    },
    {
      weekday: 1,
      startTime: '13:30',
      occupancyRate: 0,
    },
  ],
};

export function metricsHandlers(onRequest?: (endpoint: string, query: URLSearchParams) => void) {
  const respond = (endpoint: string, body: (query: URLSearchParams) => object) =>
    http.get(`/api/v1/admin/metrics/${endpoint}`, ({ request }) => {
      const query = new URL(request.url).searchParams;
      onRequest?.(endpoint, query);
      return HttpResponse.json(body(query));
    });
  return [
    respond('occupancy', (query) =>
      query.get('groupBy') === 'facility' ? occupancyByFacility : occupancyByRoom,
    ),
    respond('companies', () => companyMetrics),
    respond('heatmap', () => heatmap),
    respond('segments', () => segments),
  ];
}
