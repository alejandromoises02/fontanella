import { describe, expect, it } from 'vitest';
import { ApiError, NetworkError } from '../../src/api/api-request';
import { shouldRetry } from '../../src/api/query-client';

describe('shouldRetry', () => {
  it('does not retry client errors', () => {
    expect(
      shouldRetry(0, new ApiError({ status: 409, code: 'ROOM_NOT_AVAILABLE', requestId: 'r' })),
    ).toBe(false);
    expect(
      shouldRetry(0, new ApiError({ status: 401, code: 'UNAUTHENTICATED', requestId: 'r' })),
    ).toBe(false);
  });

  it('retries server and network errors once', () => {
    const serverError = new ApiError({ status: 502, code: null, requestId: null });

    expect(shouldRetry(0, serverError)).toBe(true);
    expect(shouldRetry(1, serverError)).toBe(false);
    expect(shouldRetry(0, new NetworkError())).toBe(true);
    expect(shouldRetry(1, new NetworkError())).toBe(false);
  });
});
