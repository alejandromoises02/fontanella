import { z } from 'zod';

export const MAX_COMPANY_NAME_LENGTH = 100;

export const companySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  createdAt: z.iso.datetime(),
});

export type CompanyResponse = z.infer<typeof companySchema>;

export const companyListSchema = z.object({ items: z.array(companySchema) });

export const createCompanyRequestSchema = z.strictObject({
  name: z.string().trim().min(1).max(MAX_COMPANY_NAME_LENGTH),
});

export type CreateCompanyRequest = z.infer<typeof createCompanyRequestSchema>;

export const companyIdParamsSchema = z.object({ id: z.uuid() });

export const companyDeletionPreviewSchema = z.object({
  company: z.object({ id: z.uuid(), name: z.string() }),
  count: z.number().int(),
  bookings: z.array(
    z.object({
      id: z.uuid(),
      room: z.object({ id: z.uuid(), name: z.string() }),
      startsAt: z.iso.datetime(),
      endsAt: z.iso.datetime(),
    }),
  ),
});

export const deletedCompanySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  deletedAt: z.iso.datetime(),
  cancelledBookings: z.number().int(),
});
