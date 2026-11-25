import type { FastifyServerOptions } from 'fastify';
import type { LogLevel } from '../config.js';

export type LoggerOptions = Exclude<FastifyServerOptions['logger'], boolean | undefined>;

export const REDACTED_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
];

export function createLoggerOptions(level: LogLevel): LoggerOptions {
  return {
    level,
    redact: REDACTED_PATHS,
    serializers: {
      req: (request) => ({
        method: request.method,
        url: request.url,
        headers: request.headers,
      }),
      res: (reply) => ({
        statusCode: reply.statusCode,
        headers: reply.getHeaders?.(),
      }),
    },
  };
}
