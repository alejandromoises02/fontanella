import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ApiError, NetworkError, apiRequest } from '../../src/api/api-request';
import { server } from '../msw-server';

const roomSchema = z.object({ id: z.string(), name: z.string() });

describe('apiRequest', () => {
  it('parses a successful response with its schema', async () => {
    server.use(
      http.get('/api/v1/rooms/r1', () =>
        HttpResponse.json({ id: 'r1', name: 'Sala Norte', extra: true }),
      ),
    );

    const room = await apiRequest('/rooms/r1', { schema: roomSchema });

    expect(room).toEqual({ id: 'r1', name: 'Sala Norte' });
  });

  it('sends the method and JSON body and keeps credentials on the same origin', async () => {
    let received:
      | { method: string; body: unknown; contentType: string | null; credentials: string }
      | undefined;
    server.use(
      http.post('/api/v1/auth/login', async ({ request }) => {
        received = {
          method: request.method,
          body: await request.json(),
          contentType: request.headers.get('content-type'),
          credentials: request.credentials,
        };
        return HttpResponse.json({ id: 'u1', name: 'Ana' });
      }),
    );

    await apiRequest('/auth/login', {
      method: 'POST',
      body: { userId: 'u1' },
      schema: z.object({ id: z.string(), name: z.string() }),
    });

    expect(received).toEqual({
      method: 'POST',
      body: { userId: 'u1' },
      contentType: 'application/json',
      credentials: 'same-origin',
    });
  });

  it('resolves without parsing a 204 response', async () => {
    server.use(http.post('/api/v1/auth/logout', () => new HttpResponse(null, { status: 204 })));

    await expect(apiRequest('/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
  });

  it('throws an ApiError with code and requestId for an API error response', async () => {
    server.use(
      http.post('/api/v1/bookings', () =>
        HttpResponse.json(
          {
            error: {
              code: 'ROOM_NOT_AVAILABLE',
              message: 'The room is already booked for that time slot.',
              details: {},
              requestId: 'b6f1c2e0',
            },
          },
          { status: 409 },
        ),
      ),
    );

    const error = await apiRequest('/bookings', { method: 'POST', body: {} }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'ROOM_NOT_AVAILABLE', requestId: 'b6f1c2e0' });
  });

  it('throws an ApiError without code for a response outside the error format', async () => {
    server.use(
      http.get(
        '/api/v1/rooms/r1',
        () =>
          new HttpResponse('<html>Bad Gateway</html>', {
            status: 502,
            headers: { 'content-type': 'text/html' },
          }),
      ),
    );

    const error = await apiRequest('/rooms/r1', { schema: roomSchema }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, code: null, requestId: null });
  });

  it('throws an ApiError without code for a successful response that does not match the schema', async () => {
    server.use(http.get('/api/v1/rooms/r1', () => HttpResponse.json({ id: 1 })));

    const error = await apiRequest('/rooms/r1', { schema: roomSchema }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 200, code: null });
  });

  it('throws a NetworkError when the request cannot reach the server', async () => {
    server.use(http.get('/api/v1/rooms/r1', () => HttpResponse.error()));

    await expect(apiRequest('/rooms/r1', { schema: roomSchema })).rejects.toBeInstanceOf(
      NetworkError,
    );
  });
});
