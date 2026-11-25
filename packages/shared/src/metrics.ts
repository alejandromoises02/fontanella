import { z } from 'zod';
import { withDateRangeChecks } from './bookings.js';

const periodFields = {
  from: z.iso.date(),
  to: z.iso.date(),
};

export const metricsPeriodQuerySchema = withDateRangeChecks(z.strictObject(periodFields));

export const occupancyQuerySchema = withDateRangeChecks(
  z.strictObject({ ...periodFields, groupBy: z.enum(['room', 'facility']).default('room') }),
);

export const heatmapQuerySchema = withDateRangeChecks(
  z.strictObject({ ...periodFields, facilityId: z.uuid().optional() }),
);

const periodSchema = z.object({ from: z.iso.date(), to: z.iso.date() });
const namedSchema = z.object({ id: z.uuid(), name: z.string() });

const occupancyFiguresSchema = {
  availableHours: z.number(),
  bookedHours: z.number(),
  blockedHours: z.number(),
  occupancyRate: z.number(),
};

export const occupancyResponseSchema = z.object({
  groupBy: z.enum(['room', 'facility']),
  period: periodSchema,
  items: z.array(
    namedSchema.extend({ ...occupancyFiguresSchema, facility: namedSchema.optional() }),
  ),
});

export const companyMetricsResponseSchema = z.object({
  period: periodSchema,
  items: z.array(
    namedSchema.extend({
      active: z.boolean(),
      bookedHours: z.number(),
      bookings: z.number().int(),
      cancelledBookings: z.number().int(),
      cancellationRate: z.number(),
    }),
  ),
});

const heatmapCellSchema = z.object({
  weekday: z.number().int().min(1).max(5),
  startTime: z.string(),
  occupancyRate: z.number(),
});

export const heatmapResponseSchema = z.object({
  period: periodSchema,
  facility: namedSchema.nullable(),
  cells: z.array(heatmapCellSchema),
});

export const SEGMENTS = ['top', 'declining', 'low_usage', 'high_cancellation'] as const;

export const segmentsResponseSchema = z.object({
  period: periodSchema,
  previousPeriod: periodSchema,
  segments: z.array(
    z.object({
      segment: z.enum(SEGMENTS),
      suggestedAction: z.string(),
      companies: z.array(
        namedSchema.extend({
          bookedHours: z.number(),
          previousBookedHours: z.number(),
          cancellationRate: z.number(),
        }),
      ),
    }),
  ),
  lowOccupancySlots: z.array(heatmapCellSchema),
});
