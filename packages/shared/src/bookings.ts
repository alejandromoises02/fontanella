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
