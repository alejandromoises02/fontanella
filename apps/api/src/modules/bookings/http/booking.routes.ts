import { bookingSchema, createBookingRequestSchema, errorResponseSchema } from '@fontanella/shared';
import type { FastifyPluginAsyncZod } from '@fastify/type-provider-zod';
import type { RateLimitOptions } from '../../../shared/http/security.js';
import type { createBooking } from '../application/create-booking.js';
import type { Booking } from '../domain/booking.js';
import { toHttpError } from './booking-errors.http.js';

export const DEFAULT_BOOKING_RATE_LIMIT: RateLimitOptions = { max: 30, timeWindow: 60_000 };

export interface BookingRoutesOptions {
  createBooking: ReturnType<typeof createBooking>;
  createRateLimit: RateLimitOptions;
}

function toResponse(booking: Booking) {
  return {
    id: booking.id,
    roomId: booking.roomId,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    status: booking.status,
    createdAt: booking.createdAt.toISOString(),
  };
}

export const bookingRoutes: FastifyPluginAsyncZod<BookingRoutesOptions> = async (
  app,
  { createBooking, createRateLimit },
) => {
  app.post(
    '/bookings',
    {
      config: { access: 'client', rateLimit: createRateLimit },
      schema: {
        summary: 'Book a room for the session company',
        body: createBookingRequestSchema,
        response: {
          201: bookingSchema,
          404: errorResponseSchema,
          409: errorResponseSchema,
          422: errorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      const companyId = request.sessionUser.company?.id;
      if (!companyId) {
        throw new Error('Client session without a company');
      }
      try {
        const booking = await createBooking({
          roomId: request.body.roomId,
          companyId,
          userId: request.sessionUser.id,
          startsAt: new Date(request.body.startsAt),
          endsAt: new Date(request.body.endsAt),
        });
        return reply.status(201).send(toResponse(booking));
      } catch (error) {
        throw toHttpError(error);
      }
    },
  );
};
