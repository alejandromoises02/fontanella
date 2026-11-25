import { z } from 'zod';

export const SLOT_STATUSES = ['free', 'occupied', 'blocked', 'own', 'past'] as const;

export const slotStatusSchema = z.enum(SLOT_STATUSES);

export type SlotStatus = z.infer<typeof slotStatusSchema>;

export const availabilityQuerySchema = z.strictObject({
  date: z.iso.date(),
  facilityId: z.uuid(),
});

export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;

export const availabilitySlotSchema = z.object({
  startsAt: z.iso.datetime(),
  status: slotStatusSchema,
});

export const availabilityResponseSchema = z.object({
  date: z.iso.date(),
  facility: z.object({ id: z.uuid(), name: z.string() }),
  rooms: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      capacity: z.number().int().positive(),
      slots: z.array(availabilitySlotSchema),
    }),
  ),
});

export type AvailabilityResponse = z.infer<typeof availabilityResponseSchema>;
