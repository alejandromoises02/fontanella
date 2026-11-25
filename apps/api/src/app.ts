import { randomUUID } from 'node:crypto';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from '@fastify/type-provider-zod';
import Fastify, { type FastifyServerOptions } from 'fastify';
import type { Kysely } from 'kysely';
import { healthRoutes } from './modules/health/health.routes.js';
import type { Database } from './shared/database/schema.js';
import { registerErrorHandling } from './shared/http/error-handler.js';

export const BODY_LIMIT_BYTES = 100 * 1024;

export interface AppOptions {
  db: Kysely<Database>;
  logger?: FastifyServerOptions['logger'];
}

export function buildApp(options: AppOptions) {
  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: BODY_LIMIT_BYTES,
    genReqId: () => randomUUID(),
    requestIdHeader: false,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  registerErrorHandling(app);

  app.register(healthRoutes, { prefix: '/api/v1', db: options.db });

  return app;
}
