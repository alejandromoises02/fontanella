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

const listQueryFields = {
  status: z.enum(BOOKING_STATUSES).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};

export function withDateRangeChecks<
  S extends z.ZodType<{ from?: string | undefined; to?: string | undefined }>,
>(schema: S): S {
  return schema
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
}

export const SORT_ORDERS = ['asc', 'desc'] as const;

export const listBookingsQuerySchema = withDateRangeChecks(
  z.strictObject({ ...listQueryFields, order: z.enum(SORT_ORDERS).default('asc') }),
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

export const BOOKING_TYPES = ['booking', 'block'] as const;

export const BLOCK_TYPES = ['internal_meeting', 'maintenance', 'repair', 'other'] as const;

export const MAX_BLOCK_NOTES_LENGTH = 500;

export const adminCreateBlockRequestSchema = z.strictObject({
  roomId: z.uuid(),
  startsAt: isoDateTime,
  endsAt: isoDateTime,
  blockType: z.enum(BLOCK_TYPES),
  notes: z.string().max(MAX_BLOCK_NOTES_LENGTH).optional(),
});

export type AdminCreateBlockRequest = z.infer<typeof adminCreateBlockRequestSchema>;

export const adminListBookingsQuerySchema = withDateRangeChecks(
  z.strictObject({
    ...listQueryFields,
    companyId: z.uuid().optional(),
    roomId: z.uuid().optional(),
    facilityId: z.uuid().optional(),
    type: z.enum(BOOKING_TYPES).optional(),
  }),
);

export type AdminListBookingsQuery = z.infer<typeof adminListBookingsQuerySchema>;

export const MAX_CANCELLATION_REASON_LENGTH = 500;

export const adminCancelBookingRequestSchema = z
  .strictObject({ reason: z.string().max(MAX_CANCELLATION_REASON_LENGTH).optional() })
  .optional();

const namedSchema = z.object({ id: z.uuid(), name: z.string() });

export const adminBookingSchema = z.object({
  id: z.uuid(),
  type: z.enum(BOOKING_TYPES),
  company: namedSchema.nullable(),
  room: namedSchema,
  facility: namedSchema,
  blockType: z.enum(BLOCK_TYPES).nullable(),
  notes: z.string().nullable(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  status: z.enum(BOOKING_STATUSES),
  createdBy: namedSchema,
  createdAt: z.iso.datetime(),
  cancellation: z
    .object({
      cancelledAt: z.iso.datetime(),
      cancelledBy: namedSchema.extend({ role: z.enum(['client', 'admin']) }),
      reason: z.string().nullable(),
    })
    .nullable(),
});

export type AdminBookingResponse = z.infer<typeof adminBookingSchema>;

export const adminBookingListSchema = z.object({
  items: z.array(adminBookingSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
});

export const bookingRulesResponseSchema = z.object({
  maxDurationMinutes: z.number().int().positive().nullable(),
});

export type BookingRulesResponse = z.infer<typeof bookingRulesResponseSchema>;
