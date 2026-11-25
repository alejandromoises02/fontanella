import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { jsonSchemaTransform } from '@fastify/type-provider-zod';
import type { FastifyInstance } from 'fastify';

export const DOCS_PREFIX = '/api/docs';

function allowInlineStyles(header: string): string {
  return header.replace(/style-src ([^;]*)/, "style-src $1 'unsafe-inline'");
}

export function registerDocs(app: FastifyInstance): void {
  app.register(swagger, {
    openapi: {
      info: {
        title: 'Fontanella Room Booking API',
        description: 'Meeting room booking for multiple client companies, with usage metrics.',
        version: '0.1.0',
      },
    },
    transform: jsonSchemaTransform,
  });
  app.register(swaggerUi, {
    routePrefix: DOCS_PREFIX,
    staticCSP: true,
    transformStaticCSP: allowInlineStyles,
  });
}
