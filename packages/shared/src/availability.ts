import { z } from 'zod';

export const SLOT_STATUSES = ['free', 'occupied', 'blocked', 'own', 'past'] as const;

export const slotStatusSchema = z.enum(SLOT_STATUSES);

export type SlotStatus = z.infer<typeof slotStatusSchema>;
