import type { ErrorCode, ErrorResponse } from '@fontanella/shared';
import type { FastifyReply } from 'fastify';

export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function buildErrorBody(
  requestId: string,
  code: ErrorCode,
  message: string,
  details: Record<string, unknown> = {},
): ErrorResponse {
  return { error: { code, message, details, requestId } };
}

export function sendError(
  reply: FastifyReply,
  statusCode: number,
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): FastifyReply {
  return reply.status(statusCode).send(buildErrorBody(reply.request.id, code, message, details));
}
