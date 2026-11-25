import { errorResponseSchema, type ErrorCode } from '@fontanella/shared';
import type { z } from 'zod';

const API_BASE_PATH = '/api/v1';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface ApiErrorInit {
  status: number;
  code: ErrorCode | null;
  requestId: string | null;
  details?: Record<string, unknown>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode | null;
  readonly requestId: string | null;
  readonly details: Record<string, unknown>;

  constructor({ status, code, requestId, details = {} }: ApiErrorInit) {
    super(`API request failed with status ${status}${code ? ` (${code})` : ''}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

export class NetworkError extends Error {
  constructor(options?: { cause?: unknown }) {
    super('Could not reach the server', options);
    this.name = 'NetworkError';
  }
}

interface ApiRequestOptions<T> {
  method?: HttpMethod;
  body?: unknown;
  schema?: z.ZodType<T>;
}

export function apiRequest<T>(
  path: string,
  options: ApiRequestOptions<T> & { schema: z.ZodType<T> },
): Promise<T>;
export function apiRequest(path: string, options?: ApiRequestOptions<never>): Promise<void>;
export async function apiRequest<T>(
  path: string,
  { method = 'GET', body, schema }: ApiRequestOptions<T> = {},
): Promise<T | undefined> {
  const url = new URL(`${API_BASE_PATH}${path}`, window.location.origin);
  const init: RequestInit = { method, credentials: 'same-origin' };

  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (cause) {
    throw new NetworkError({ cause });
  }

  if (!response.ok) {
    throw await toApiError(response);
  }

  if (response.status === 204 || !schema) {
    return undefined;
  }

  const parsed = schema.safeParse(await readJson(response));
  if (!parsed.success) {
    throw new ApiError({ status: response.status, code: null, requestId: null });
  }
  return parsed.data;
}

async function toApiError(response: Response): Promise<ApiError> {
  const parsed = errorResponseSchema.safeParse(await readJson(response));
  if (!parsed.success) {
    return new ApiError({ status: response.status, code: null, requestId: null });
  }
  const { code, requestId, details } = parsed.data.error;
  return new ApiError({ status: response.status, code, requestId, details });
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}
