import {
  bookingDetailSchema,
  bookingIdParamsSchema,
  bookingListSchema,
  bookingSchema,
  createBookingRequestSchema,
  errorResponseSchema,
  listBookingsQuerySchema,
} from '@fontanella/shared';
import type { FastifyPluginAsyncZod } from '@fastify/type-provider-zod';
import type { RateLimitOptions } from '../../../shared/http/security.js';
import type { cancelBooking } from '../application/cancel-booking.js';
import type { createBooking } from '../application/create-booking.js';
import type { Booking, BookingDetail } from '../domain/booking.js';
import { BookingNotFoundError } from '../domain/booking-errors.js';
import type { CompanyBookingRepository } from '../domain/booking-repository.js';
import { addLocalDays, localTimeToInstant } from '../domain/local-time.js';
import { toHttpError } from './booking-errors.http.js';

export const DEFAULT_BOOKING_RATE_LIMIT: RateLimitOptions = { max: 30, timeWindow: 60_000 };

export interface BookingRoutesOptions {
  createBooking: ReturnType<typeof createBooking>;
  cancelBooking: ReturnType<typeof cancelBooking>;
  companyBookings: Pick<CompanyBookingRepository, 'findForCompany' | 'listForCompany'>;
  createRateLimit: RateLimitOptions;
}

function toDetailResponse(booking: BookingDetail) {
  return {
    id: booking.id,
    room: booking.room,
    facility: booking.facility,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    status: booking.status,
    createdAt: booking.createdAt.toISOString(),
    cancellation: booking.cancellation
      ? {
          cancelledAt: booking.cancellation.cancelledAt.toISOString(),
          cancelledBy: booking.cancellation.cancelledBy,
          reason: booking.cancellation.reason,
        }
      : null,
  };
}

function sessionCompanyId(company: { id: string } | null): string {
  if (!company) {
    throw new Error('Client session without a company');
  }
  return company.id;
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
  { createBooking, cancelBooking, companyBookings, createRateLimit },
) => {
  app.get(
    '/bookings',
    {
      config: { access: 'client' },
      schema: {
        summary: 'Bookings of the session company',
        querystring: listBookingsQuerySchema,
        response: { 200: bookingListSchema },
      },
    },
    async (request) => {
      const { status, from, to, page, pageSize, order } = request.query;
      const result = await companyBookings.listForCompany(
        sessionCompanyId(request.sessionUser.company),
        {
          ...(status ? { status } : {}),
          ...(from ? { startsFrom: localTimeToInstant(from, 0) } : {}),
          ...(to ? { startsBefore: localTimeToInstant(addLocalDays(to, 1), 0) } : {}),
          page,
          pageSize,
          order,
        },
      );
      return { items: result.items.map(toDetailResponse), page, pageSize, total: result.total };
    },
  );

  app.get(
    '/bookings/:id',
    {
      config: { access: 'client' },
      schema: {
        summary: 'A booking of the session company',
        params: bookingIdParamsSchema,
        response: { 200: bookingDetailSchema, 404: errorResponseSchema },
      },
    },
    async (request) => {
      const booking = await companyBookings.findForCompany(
        sessionCompanyId(request.sessionUser.company),
        request.params.id,
      );
      if (!booking) {
        throw toHttpError(new BookingNotFoundError());
      }
      return toDetailResponse(booking);
    },
  );

  app.post(
    '/bookings/:id/cancel',
    {
      config: { access: 'client' },
      schema: {
        summary: 'Cancel a booking of the session company before it starts',
        params: bookingIdParamsSchema,
        response: {
          200: bookingDetailSchema,
          404: errorResponseSchema,
          409: errorResponseSchema,
          422: errorResponseSchema,
        },
      },
    },
    async (request) => {
      try {
        const booking = await cancelBooking({
          companyId: sessionCompanyId(request.sessionUser.company),
          bookingId: request.params.id,
          userId: request.sessionUser.id,
        });
        return toDetailResponse(booking);
      } catch (error) {
        throw toHttpError(error);
      }
    },
  );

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
      const companyId = sessionCompanyId(request.sessionUser.company);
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
