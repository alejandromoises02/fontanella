import {
  companyMetricsResponseSchema,
  ERROR_CODES,
  errorResponseSchema,
  heatmapQuerySchema,
  heatmapResponseSchema,
  metricsPeriodQuerySchema,
  occupancyQuerySchema,
  occupancyResponseSchema,
  segmentsResponseSchema,
} from '@fontanella/shared';
import type { FastifyPluginAsyncZod } from '@fastify/type-provider-zod';
import type { Kysely } from 'kysely';
import type { Database } from '../../shared/database/schema.js';
import { AppError } from '../../shared/http/api-error.js';
import { findFacility } from '../rooms/rooms.queries.js';
import { buildPeriod, previousPeriod } from './metrics-period.js';
import {
  findCompanyStats,
  findCompanyUsage,
  findHeatmap,
  findOccupancy,
} from './metrics.queries.js';
import { classifySegments, type HeatmapCell, lowestOccupancySlots } from './segments.js';

export interface MetricsRoutesOptions {
  db: Kysely<Database>;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

const hours = (value: number) => round(value, 2);
const rate = (value: number) => round(value, 4);

function toCell(cell: HeatmapCell) {
  return { ...cell, occupancyRate: rate(cell.occupancyRate) };
}

export const metricsRoutes: FastifyPluginAsyncZod<MetricsRoutesOptions> = async (app, { db }) => {
  app.get(
    '/metrics/occupancy',
    {
      config: { access: 'admin' },
      schema: {
        summary: 'Occupancy per room or facility, discounting blocked time',
        querystring: occupancyQuerySchema,
        response: { 200: occupancyResponseSchema, 400: errorResponseSchema },
      },
    },
    async (request) => {
      const { from, to, groupBy } = request.query;
      const items = await findOccupancy(db, buildPeriod(from, to), groupBy);
      return {
        groupBy,
        period: { from, to },
        items: items.map((item) => ({
          ...item,
          availableHours: hours(item.availableHours),
          bookedHours: hours(item.bookedHours),
          blockedHours: hours(item.blockedHours),
          occupancyRate: rate(item.occupancyRate),
        })),
      };
    },
  );

  app.get(
    '/metrics/companies',
    {
      config: { access: 'admin' },
      schema: {
        summary: 'Booked hours and cancellations per company',
        querystring: metricsPeriodQuerySchema,
        response: { 200: companyMetricsResponseSchema, 400: errorResponseSchema },
      },
    },
    async (request) => {
      const { from, to } = request.query;
      const items = await findCompanyStats(db, buildPeriod(from, to));
      return {
        period: { from, to },
        items: items.map((item) => ({
          ...item,
          bookedHours: hours(item.bookedHours),
          cancellationRate: rate(item.cancellationRate),
        })),
      };
    },
  );

  app.get(
    '/metrics/heatmap',
    {
      config: { access: 'admin' },
      schema: {
        summary: 'Occupancy per weekday and 30 minute slot',
        querystring: heatmapQuerySchema,
        response: {
          200: heatmapResponseSchema,
          400: errorResponseSchema,
          404: errorResponseSchema,
        },
      },
    },
    async (request) => {
      const { from, to, facilityId } = request.query;
      const facility = facilityId ? await findFacility(db, facilityId) : null;
      if (facilityId && !facility) {
        throw new AppError(404, ERROR_CODES.FACILITY_NOT_FOUND, 'The facility does not exist');
      }
      const cells = await findHeatmap(db, buildPeriod(from, to), facilityId);
      return { period: { from, to }, facility: facility ?? null, cells: cells.map(toCell) };
    },
  );

  app.get(
    '/metrics/segments',
    {
      config: { access: 'admin' },
      schema: {
        summary: 'Customer segments with suggested commercial actions',
        querystring: metricsPeriodQuerySchema,
        response: { 200: segmentsResponseSchema, 400: errorResponseSchema },
      },
    },
    async (request) => {
      const { from, to } = request.query;
      const period = buildPeriod(from, to);
      const previous = previousPeriod(period);
      const [usage, cells] = await Promise.all([
        findCompanyUsage(db, period),
        findHeatmap(db, period),
      ]);
      return {
        period: { from, to },
        previousPeriod: { from: previous.from, to: previous.to },
        segments: classifySegments(usage).map((entry) => ({
          ...entry,
          companies: entry.companies.map((company) => ({
            ...company,
            bookedHours: hours(company.bookedHours),
            previousBookedHours: hours(company.previousBookedHours),
            cancellationRate: rate(company.cancellationRate),
          })),
        })),
        lowOccupancySlots: lowestOccupancySlots(cells).map(toCell),
      };
    },
  );
};
