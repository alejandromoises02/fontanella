import { facilitiesResponseSchema } from '@fontanella/shared';
import type { FastifyPluginAsyncZod } from '@fastify/type-provider-zod';
import type { Kysely } from 'kysely';
import type { Database } from '../../shared/database/schema.js';
import { findFacilitiesWithRooms } from './rooms.queries.js';

export interface RoomsRoutesOptions {
  db: Kysely<Database>;
}

export const roomsRoutes: FastifyPluginAsyncZod<RoomsRoutesOptions> = async (app, { db }) => {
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
};
