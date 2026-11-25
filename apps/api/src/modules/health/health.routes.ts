import type { FastifyPluginAsyncZod } from '@fastify/type-provider-zod';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Database } from '../../shared/database/schema.js';

const healthyResponse = z.object({ status: z.literal('ok'), database: z.literal('ok') });
const unhealthyResponse = z.object({
  status: z.literal('error'),
  database: z.literal('unavailable'),
});

export const healthRoutes: FastifyPluginAsyncZod<{ db: Kysely<Database> }> = async (
  app,
  { db },
) => {
  app.get(
    '/health',
    {
      config: { access: 'public' },
      schema: {
        summary: 'Service and database status',
        response: { 200: healthyResponse, 503: unhealthyResponse },
      },
    },
    async (request, reply) => {
      try {
        await sql`select 1`.execute(db);
        return reply.status(200).send({ status: 'ok', database: 'ok' });
      } catch (error) {
        request.log.error({ err: error }, 'Database health check failed');
        return reply.status(503).send({ status: 'error', database: 'unavailable' });
      }
    },
  );
};
