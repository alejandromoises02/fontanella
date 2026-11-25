import {
  adminBookingListSchema,
  adminBookingSchema,
  adminCancelBookingRequestSchema,
  adminCreateBlockRequestSchema,
  adminListBookingsQuerySchema,
  bookingIdParamsSchema,
  errorResponseSchema,
} from '@fontanella/shared';
import type { FastifyPluginAsyncZod } from '@fastify/type-provider-zod';
import type { cancelBookingAsAdmin } from '../application/cancel-booking-as-admin.js';
import type { createRoomBlock } from '../application/create-room-block.js';
import type { AdminBookingDetail } from '../domain/booking.js';
import type { AdminBookingRepository } from '../domain/booking-repository.js';
import { addLocalDays, localTimeToInstant } from '../domain/local-time.js';
import { toHttpError } from './booking-errors.http.js';

export interface AdminBookingRoutesOptions {
  adminBookings: Pick<AdminBookingRepository, 'listAll'>;
  cancelBookingAsAdmin: ReturnType<typeof cancelBookingAsAdmin>;
  createRoomBlock: ReturnType<typeof createRoomBlock>;
}

function toAdminResponse(booking: AdminBookingDetail) {
  return {
    ...booking,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    createdAt: booking.createdAt.toISOString(),
    cancellation: booking.cancellation
      ? { ...booking.cancellation, cancelledAt: booking.cancellation.cancelledAt.toISOString() }
      : null,
  };
}

export const adminBookingRoutes: FastifyPluginAsyncZod<AdminBookingRoutesOptions> = async (
  app,
  { adminBookings, cancelBookingAsAdmin, createRoomBlock },
) => {
  app.get(
    '/bookings',
    {
      config: { access: 'admin' },
      schema: {
        summary: 'Bookings and room blocks of every company',
        querystring: adminListBookingsQuerySchema,
        response: { 200: adminBookingListSchema },
      },
    },
    async (request) => {
      const { companyId, roomId, facilityId, status, type, from, to, page, pageSize } =
        request.query;
      const result = await adminBookings.listAll({
        ...(companyId ? { companyId } : {}),
        ...(roomId ? { roomId } : {}),
        ...(facilityId ? { facilityId } : {}),
        ...(status ? { status } : {}),
        ...(type ? { type } : {}),
        ...(from ? { startsFrom: localTimeToInstant(from, 0) } : {}),
        ...(to ? { startsBefore: localTimeToInstant(addLocalDays(to, 1), 0) } : {}),
        page,
        pageSize,
      });
      return { items: result.items.map(toAdminResponse), page, pageSize, total: result.total };
    },
  );

  app.post(
    '/bookings/:id/cancel',
    {
      config: { access: 'admin' },
      schema: {
        summary: 'Cancel any booking or room block with a reason',
        params: bookingIdParamsSchema,
        body: adminCancelBookingRequestSchema,
        response: {
          200: adminBookingSchema,
          400: errorResponseSchema,
          404: errorResponseSchema,
          409: errorResponseSchema,
        },
      },
    },
    async (request) => {
      try {
        const booking = await cancelBookingAsAdmin({
          bookingId: request.params.id,
          adminUserId: request.sessionUser.id,
          reason: request.body?.reason,
        });
        return toAdminResponse(booking);
      } catch (error) {
        throw toHttpError(error);
      }
    },
  );

  app.post(
    '/blocks',
    {
      config: { access: 'admin' },
      schema: {
        summary: 'Block a free room slot for internal reasons',
        body: adminCreateBlockRequestSchema,
        response: {
          201: adminBookingSchema,
          400: errorResponseSchema,
          404: errorResponseSchema,
          409: errorResponseSchema,
          422: errorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const block = await createRoomBlock({
          roomId: request.body.roomId,
          adminUserId: request.sessionUser.id,
          startsAt: new Date(request.body.startsAt),
          endsAt: new Date(request.body.endsAt),
          blockType: request.body.blockType,
          notes: request.body.notes,
        });
        return reply.status(201).send(toAdminResponse(block));
      } catch (error) {
        throw toHttpError(error);
      }
    },
  );
};
