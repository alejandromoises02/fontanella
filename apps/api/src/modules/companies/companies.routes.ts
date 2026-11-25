import {
  companyDeletionPreviewSchema,
  companyIdParamsSchema,
  companyListSchema,
  companySchema,
  createCompanyRequestSchema,
  deletedCompanySchema,
  ERROR_CODES,
  errorResponseSchema,
} from '@fontanella/shared';
import type { FastifyPluginAsyncZod } from '@fastify/type-provider-zod';
import { AppError } from '../../shared/http/api-error.js';
import { CompanyNameTakenError, CompanyNotFoundError } from './company-errors.js';
import type { Company, KyselyCompanyRepository } from './kysely-company-repository.js';

export interface CompaniesRoutesOptions {
  companies: KyselyCompanyRepository;
  clock: () => Date;
}

function toHttpError(error: unknown): unknown {
  if (error instanceof CompanyNotFoundError) {
    return new AppError(404, ERROR_CODES.COMPANY_NOT_FOUND, error.message);
  }
  if (error instanceof CompanyNameTakenError) {
    return new AppError(409, ERROR_CODES.COMPANY_NAME_TAKEN, error.message);
  }
  return error;
}

function toResponse(company: Company) {
  return { ...company, createdAt: company.createdAt.toISOString() };
}

export const companiesRoutes: FastifyPluginAsyncZod<CompaniesRoutesOptions> = async (
  app,
  { companies, clock },
) => {
  app.get(
    '/companies',
    {
      config: { access: 'admin' },
      schema: {
        summary: 'Active client companies',
        response: { 200: companyListSchema },
      },
    },
    async () => ({ items: (await companies.listActive()).map(toResponse) }),
  );

  app.post(
    '/companies',
    {
      config: { access: 'admin' },
      schema: {
        summary: 'Create a client company with a demo user',
        body: createCompanyRequestSchema,
        response: { 201: companySchema, 400: errorResponseSchema, 409: errorResponseSchema },
      },
    },
    async (request, reply) => {
      try {
        const company = await companies.create(request.body.name);
        return reply.status(201).send(toResponse(company));
      } catch (error) {
        throw toHttpError(error);
      }
    },
  );

  app.get(
    '/companies/:id/deletion-preview',
    {
      config: { access: 'admin' },
      schema: {
        summary: 'Future bookings that a company deletion would cancel',
        params: companyIdParamsSchema,
        response: { 200: companyDeletionPreviewSchema, 404: errorResponseSchema },
      },
    },
    async (request) => {
      try {
        const preview = await companies.deletionPreview(request.params.id, clock());
        return {
          ...preview,
          bookings: preview.bookings.map((booking) => ({
            ...booking,
            startsAt: booking.startsAt.toISOString(),
            endsAt: booking.endsAt.toISOString(),
          })),
        };
      } catch (error) {
        throw toHttpError(error);
      }
    },
  );

  app.delete(
    '/companies/:id',
    {
      config: { access: 'admin' },
      schema: {
        summary: 'Delete a company and cancel its future bookings',
        params: companyIdParamsSchema,
        response: { 200: deletedCompanySchema, 404: errorResponseSchema },
      },
    },
    async (request) => {
      try {
        const deleted = await companies.delete(request.params.id, request.sessionUser.id, clock());
        return { ...deleted, deletedAt: deleted.deletedAt.toISOString() };
      } catch (error) {
        throw toHttpError(error);
      }
    },
  );
};
