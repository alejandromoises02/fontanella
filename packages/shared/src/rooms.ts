import { z } from 'zod';

export const roomSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  capacity: z.number().int().positive(),
});

export const facilitySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  address: z.string().nullable(),
  rooms: z.array(roomSchema),
});

export const facilitiesResponseSchema = z.array(facilitySchema);

export type Facility = z.infer<typeof facilitySchema>;
