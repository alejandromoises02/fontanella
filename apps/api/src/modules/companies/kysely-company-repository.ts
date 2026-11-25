import type { Kysely } from 'kysely';
import type { Database } from '../../shared/database/schema.js';
import { CompanyNameTakenError, CompanyNotFoundError } from './company-errors.js';

export const DELETION_CANCELLATION_REASON = 'Baja del cliente';

export interface Company {
  id: string;
  name: string;
  createdAt: Date;
}

export interface DeletionPreview {
  company: { id: string; name: string };
  count: number;
  bookings: {
    id: string;
    room: { id: string; name: string };
    startsAt: Date;
    endsAt: Date;
  }[];
}

export interface DeletedCompany {
  id: string;
  name: string;
  deletedAt: Date;
  cancelledBookings: number;
}

interface PostgresError {
  code?: string;
  constraint?: string;
}

function isNameTaken(error: unknown): boolean {
  const { code, constraint } = (error ?? {}) as PostgresError;
  return code === '23505' && constraint === 'companies_active_name_key';
}

export class KyselyCompanyRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async listActive(): Promise<Company[]> {
    const rows = await this.db
      .selectFrom('companies')
      .select(['id', 'name', 'created_at'])
      .where('deleted_at', 'is', null)
      .orderBy('name')
      .execute();
    return rows.map((row) => ({ id: row.id, name: row.name, createdAt: row.created_at }));
  }

  async create(name: string): Promise<Company> {
    try {
      return await this.db.transaction().execute(async (trx) => {
        const company = await trx
          .insertInto('companies')
          .values({ name })
          .returning(['id', 'name', 'created_at'])
          .executeTakeFirstOrThrow();
        await trx
          .insertInto('users')
          .values({
            role: 'client',
            company_id: company.id,
            name: company.name,
            email: `demo+${company.id}@fontanella.local`,
          })
          .execute();
        return { id: company.id, name: company.name, createdAt: company.created_at };
      });
    } catch (error) {
      throw isNameTaken(error) ? new CompanyNameTakenError() : error;
    }
  }

  async deletionPreview(companyId: string, now: Date): Promise<DeletionPreview> {
    const company = await this.db
      .selectFrom('companies')
      .select(['id', 'name'])
      .where('id', '=', companyId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    if (!company) {
      throw new CompanyNotFoundError();
    }
    const rows = await this.db
      .selectFrom('bookings')
      .innerJoin('rooms', 'rooms.id', 'bookings.room_id')
      .select([
        'bookings.id',
        'bookings.starts_at',
        'bookings.ends_at',
        'rooms.id as room_id',
        'rooms.name as room_name',
      ])
      .where('bookings.company_id', '=', companyId)
      .where('bookings.status', '=', 'confirmed')
      .where('bookings.starts_at', '>', now)
      .orderBy('bookings.starts_at')
      .orderBy('bookings.id')
      .execute();
    return {
      company,
      count: rows.length,
      bookings: rows.map((row) => ({
        id: row.id,
        room: { id: row.room_id, name: row.room_name },
        startsAt: row.starts_at,
        endsAt: row.ends_at,
      })),
    };
  }

  async delete(companyId: string, adminUserId: string, now: Date): Promise<DeletedCompany> {
    return this.db.transaction().execute(async (trx) => {
      const company = await trx
        .updateTable('companies')
        .set({ deleted_at: now })
        .where('id', '=', companyId)
        .where('deleted_at', 'is', null)
        .returning(['id', 'name'])
        .executeTakeFirst();
      if (!company) {
        throw new CompanyNotFoundError();
      }
      const cancelled = await trx
        .updateTable('bookings')
        .set({
          status: 'cancelled',
          cancelled_at: now,
          cancelled_by_user_id: adminUserId,
          cancellation_reason: DELETION_CANCELLATION_REASON,
        })
        .where('company_id', '=', companyId)
        .where('status', '=', 'confirmed')
        .where('starts_at', '>', now)
        .executeTakeFirst();
      return {
        id: company.id,
        name: company.name,
        deletedAt: now,
        cancelledBookings: Number(cancelled.numUpdatedRows),
      };
    });
  }
}
