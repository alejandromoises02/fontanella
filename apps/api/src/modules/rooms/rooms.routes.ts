import {
  availabilityQuerySchema,
  availabilityResponseSchema,
  ERROR_CODES,
  errorResponseSchema,
  facilitiesResponseSchema,
} from '@fontanella/shared';
import type { FastifyPluginAsyncZod } from '@fastify/type-provider-zod';
import type { Kysely } from 'kysely';
import type { Database } from '../../shared/database/schema.js';
import { AppError } from '../../shared/http/api-error.js';
import { localTimeToInstant } from '../bookings/domain/local-time.js';
import { validateAvailabilityDate } from './availability-date.js';
import { buildAvailabilityGrid } from './availability-grid.js';
import {
  findDayOccupancy,
  findFacilitiesWithRooms,
  findFacility,
  findFacilityRooms,
} from './rooms.queries.js';

const OPENING_MINUTES = 8 * 60;
const CLOSING_MINUTES = 20 * 60;

export interface RoomsRoutesOptions {
  db: Kysely<Database>;
  clock: () => Date;
}

export const roomsRoutes: FastifyPluginAsyncZod<RoomsRoutesOptions> = async (
  app,
  { db, clock },
) => {
  app.get(
    '/facilities',
    {
      config: { access: 'authenticated' },
      schema: {
        summary: 'Facilities with their rooms',
        response: { 200: facilitiesResponseSchema },
      },
    },
    async () => findFacilitiesWithRooms(db),
  );

  app.get(
    '/availability',
    {
      config: { access: 'authenticated' },
      schema: {
        summary: 'Half-hour slots of each room of a facility for one day',
        querystring: availabilityQuerySchema,
        response: {
          200: availabilityResponseSchema,
          404: errorResponseSchema,
          422: errorResponseSchema,
        },
      },
    },
    async (request) => {
      const { date, facilityId } = request.query;
      const now = clock();
      validateAvailabilityDate(date, now);
      const facility = await findFacility(db, facilityId);
      if (!facility) {
        throw new AppError(404, ERROR_CODES.FACILITY_NOT_FOUND, 'The facility does not exist');
      }
      const [rooms, occupancy] = await Promise.all([
        findFacilityRooms(db, facilityId),
        findDayOccupancy(
          db,
          facilityId,
          localTimeToInstant(date, OPENING_MINUTES),
          localTimeToInstant(date, CLOSING_MINUTES),
        ),
      ]);
      return {
        date,
        facility,
        rooms: buildAvailabilityGrid({
          date,
          rooms,
          occupancy,
          viewerCompanyId: request.sessionUser.company?.id ?? null,
          now,
        }),
      };
    },
  );
};
