import { z } from 'zod';

export const USER_ROLES = ['client', 'admin'] as const;

export const sessionUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  role: z.enum(USER_ROLES),
  company: z.object({ id: z.uuid(), name: z.string() }).nullable(),
});

export type SessionUser = z.infer<typeof sessionUserSchema>;

export const loginRequestSchema = z.strictObject({
  userId: z.uuid(),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;
