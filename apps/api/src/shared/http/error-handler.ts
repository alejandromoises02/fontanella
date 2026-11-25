import { ERROR_CODES, type ValidationIssue } from '@fontanella/shared';
import { hasZodFastifySchemaValidationErrors } from '@fastify/type-provider-zod';
import type { FastifyError, FastifyInstance } from 'fastify';
import { AppError, sendError } from './api-error.js';

const MALFORMED_BODY_CODES = new Set([
  'FST_ERR_CTP_INVALID_JSON_BODY',
  'FST_ERR_CTP_EMPTY_JSON_BODY',
]);

function isSessionError(error: FastifyError): boolean {
  return /^(FST_JWT_|FAST_JWT_)/.test(error.code ?? '');
}

type ValidationEntry = {
  keyword: string;
  instancePath: string;
  message?: string;
  params: Record<string, unknown>;
};

function toIssues(location: ValidationIssue['location'], entries: ValidationEntry[]) {
  return entries.flatMap((entry): ValidationIssue[] => {
    const path = entry.instancePath.replace(/^\//, '').replaceAll('/', '.');
    const message = entry.message ?? 'Invalid value';
    const unknownKeys = entry.params.keys;
    if (entry.keyword === 'unrecognized_keys' && Array.isArray(unknownKeys)) {
      return unknownKeys.map((key) => ({
        location,
        path: path ? `${path}.${String(key)}` : String(key),
        message,
      }));
    }
    return [{ location, path, message }];
  });
}

export function registerErrorHandling(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError | AppError, request, reply) => {
    if (error instanceof AppError) {
      return sendError(reply, error.statusCode, error.code, error.message);
    }

    if (hasZodFastifySchemaValidationErrors(error)) {
      const location = (error.validationContext ?? 'body') as ValidationIssue['location'];
      return sendError(reply, 400, ERROR_CODES.VALIDATION_ERROR, 'Request validation failed', {
        issues: toIssues(location, error.validation),
      });
    }

    if (isSessionError(error)) {
      return sendError(reply, 401, ERROR_CODES.UNAUTHENTICATED, 'Authentication required');
    }

    if (error.code && MALFORMED_BODY_CODES.has(error.code)) {
      return sendError(reply, 400, ERROR_CODES.VALIDATION_ERROR, 'Malformed request body');
    }

    if (error.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      return sendError(reply, 413, ERROR_CODES.PAYLOAD_TOO_LARGE, 'Request body is too large');
    }

    if (error.statusCode === 429) {
      return sendError(reply, 429, ERROR_CODES.RATE_LIMITED, 'Too many requests');
    }

    request.log.error({ err: error }, 'Unhandled error');
    return sendError(reply, 500, ERROR_CODES.INTERNAL_ERROR, 'An unexpected error occurred');
  });

  app.setNotFoundHandler((_request, reply) =>
    sendError(reply, 404, ERROR_CODES.NOT_FOUND, 'Route not found'),
  );
}
