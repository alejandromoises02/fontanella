import { z } from 'zod';

const isoDateTime = z.iso.datetime({ offset: true });

export const createBookingRequestSchema = z.strictObject({
  roomId: z.uuid(),
  startsAt: isoDateTime,
  endsAt: isoDateTime,
});

export type CreateBookingRequest = z.infer<typeof createBookingRequestSchema>;

export const bookingSchema = z.object({
  id: z.uuid(),
  roomId: z.uuid(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  status: z.enum(['confirmed', 'cancelled']),
  createdAt: z.iso.datetime(),
});

export type BookingResponse = z.infer<typeof bookingSchema>;

export const BOOKING_STATUSES = ['confirmed', 'cancelled'] as const;

export const MAX_LIST_RANGE_DAYS = 366;

const DAY_MS = 24 * 60 * 60 * 1000;

export const listBookingsQuerySchema = z
  .strictObject({
    status: z.enum(BOOKING_STATUSES).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    error: '"from" must not be after "to"',
    path: ['from'],
  })
  .refine(
    (query) =>
      !query.from ||
      !query.to ||
      (Date.parse(query.to) - Date.parse(query.from)) / DAY_MS + 1 <= MAX_LIST_RANGE_DAYS,
    { error: `The date range cannot exceed ${MAX_LIST_RANGE_DAYS} days`, path: ['to'] },
  );

export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>;

export const bookingIdParamsSchema = z.strictObject({ id: z.uuid() });

export const bookingDetailSchema = z.object({
  id: z.uuid(),
  room: z.object({ id: z.uuid(), name: z.string() }),
  facility: z.object({ id: z.uuid(), name: z.string() }),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  status: z.enum(BOOKING_STATUSES),
  createdAt: z.iso.datetime(),
  cancellation: z
    .object({
      cancelledAt: z.iso.datetime(),
      cancelledBy: z.enum(['company', 'admin']),
      reason: z.string().nullable(),
    })
    .nullable(),
});

export type BookingDetailResponse = z.infer<typeof bookingDetailSchema>;

export const bookingListSchema = z.object({
  items: z.array(bookingDetailSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
});

export type BookingListResponse = z.infer<typeof bookingListSchema>;
