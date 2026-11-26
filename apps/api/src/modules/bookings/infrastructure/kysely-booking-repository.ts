import { type Kysely, sql } from 'kysely';
import type { Database } from '../../../shared/database/schema.js';
import type {
  AdminBookingDetail,
  AdminBookingFilters,
  Booking,
  BookingDetail,
  BookingFilters,
  CompanyBookingFilters,
  NewBooking,
  NewRoomBlock,
} from '../domain/booking.js';
import {
  CompanyInactiveError,
  RoomNotAvailableError,
  RoomNotFoundError,
} from '../domain/booking-errors.js';
import type {
  AdminBookingRepository,
  BookingRepository,
  CompanyBookingRepository,
  RoomBlockRepository,
} from '../domain/booking-repository.js';

interface PostgresError {
  code?: string;
  constraint?: string;
}

function toDomainError(error: unknown): unknown {
  const { code, constraint } = (error ?? {}) as PostgresError;
  if (code === '23P01' && constraint === 'bookings_no_overlap') {
    return new RoomNotAvailableError();
  }
  if (code === '23503' && constraint === 'bookings_room_id_fkey') {
    return new RoomNotFoundError();
  }
  return error;
}

export class KyselyBookingRepository
  implements
    BookingRepository,
    CompanyBookingRepository,
    AdminBookingRepository,
    RoomBlockRepository
{
  constructor(private readonly db: Kysely<Database>) {}

  async create(newBooking: NewBooking): Promise<Booking> {
    const row = await this.db
      .insertInto('bookings')
      .columns(['type', 'room_id', 'company_id', 'created_by_user_id', 'starts_at', 'ends_at'])
      .expression(
        this.db
          .selectFrom('companies')
          .select([
            sql.lit('booking').as('type'),
            sql`${newBooking.roomId}::uuid`.as('room_id'),
            'companies.id',
            sql`${newBooking.createdByUserId}::uuid`.as('created_by_user_id'),
            sql`${newBooking.startsAt}::timestamptz`.as('starts_at'),
            sql`${newBooking.endsAt}::timestamptz`.as('ends_at'),
          ])
          .where('companies.id', '=', newBooking.companyId)
          .where('companies.deleted_at', 'is', null)
          .forShare(),
      )
      .returning(['id', 'status', 'created_at'])
      .executeTakeFirst()
      .catch((error: unknown) => {
        throw toDomainError(error);
      });
    if (!row) {
      throw new CompanyInactiveError();
    }
    return { ...newBooking, id: row.id, status: row.status, createdAt: row.created_at };
  }

  private detailQuery(companyId: string, filters: Partial<BookingFilters> = {}) {
    let query = this.db
      .selectFrom('bookings')
      .innerJoin('rooms', 'rooms.id', 'bookings.room_id')
      .innerJoin('facilities', 'facilities.id', 'rooms.facility_id')
      .leftJoin('users as canceller', 'canceller.id', 'bookings.cancelled_by_user_id')
      .where('bookings.company_id', '=', companyId)
      .where('bookings.type', '=', 'booking');
    if (filters.status) {
      query = query.where('bookings.status', '=', filters.status);
    }
    if (filters.startsFrom) {
      query = query.where('bookings.starts_at', '>=', filters.startsFrom);
    }
    if (filters.startsBefore) {
      query = query.where('bookings.starts_at', '<', filters.startsBefore);
    }
    return query;
  }

  private selectDetail(companyId: string, filters: Partial<BookingFilters> = {}) {
    return this.detailQuery(companyId, filters).select([
      'bookings.id',
      'bookings.room_id',
      'bookings.created_by_user_id',
      'bookings.starts_at',
      'bookings.ends_at',
      'bookings.status',
      'bookings.created_at',
      'bookings.cancelled_at',
      'bookings.cancellation_reason',
      'canceller.role as canceller_role',
      'rooms.name as room_name',
      'facilities.id as facility_id',
      'facilities.name as facility_name',
    ]);
  }

  private toDetail(
    companyId: string,
    row: Awaited<
      ReturnType<ReturnType<KyselyBookingRepository['selectDetail']>['executeTakeFirstOrThrow']>
    >,
  ): BookingDetail {
    return {
      id: row.id,
      roomId: row.room_id,
      companyId,
      createdByUserId: row.created_by_user_id,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      status: row.status,
      createdAt: row.created_at,
      room: { id: row.room_id, name: row.room_name },
      facility: { id: row.facility_id, name: row.facility_name },
      cancellation: row.cancelled_at
        ? {
            cancelledAt: row.cancelled_at,
            cancelledBy: row.canceller_role === 'admin' ? 'admin' : 'company',
            reason: row.cancellation_reason,
          }
        : null,
    };
  }

  async findForCompany(companyId: string, bookingId: string): Promise<BookingDetail | undefined> {
    const row = await this.selectDetail(companyId)
      .where('bookings.id', '=', bookingId)
      .executeTakeFirst();
    return row ? this.toDetail(companyId, row) : undefined;
  }

  async listForCompany(
    companyId: string,
    filters: CompanyBookingFilters,
  ): Promise<{ items: BookingDetail[]; total: number }> {
    const [rows, count] = await Promise.all([
      this.selectDetail(companyId, filters)
        .orderBy('bookings.starts_at', filters.order ?? 'asc')
        .orderBy('bookings.id', filters.order ?? 'asc')
        .limit(filters.pageSize)
        .offset((filters.page - 1) * filters.pageSize)
        .execute(),
      this.detailQuery(companyId, filters)
        .select((eb) => eb.fn.countAll<string>().as('total'))
        .executeTakeFirstOrThrow(),
    ]);

    return { items: rows.map((row) => this.toDetail(companyId, row)), total: Number(count.total) };
  }

  async cancelForCompany(
    companyId: string,
    bookingId: string,
    cancelledByUserId: string,
    now: Date,
  ): Promise<BookingDetail | undefined> {
    const updated = await this.db
      .updateTable('bookings')
      .set({ status: 'cancelled', cancelled_at: now, cancelled_by_user_id: cancelledByUserId })
      .where('id', '=', bookingId)
      .where('company_id', '=', companyId)
      .where('type', '=', 'booking')
      .where('status', '=', 'confirmed')
      .where('starts_at', '>', now)
      .returning('id')
      .executeTakeFirst();
    return updated ? this.findForCompany(companyId, bookingId) : undefined;
  }

  private adminQuery(filters: Partial<AdminBookingFilters> = {}) {
    let query = this.db
      .selectFrom('bookings')
      .innerJoin('rooms', 'rooms.id', 'bookings.room_id')
      .innerJoin('facilities', 'facilities.id', 'rooms.facility_id')
      .leftJoin('companies', 'companies.id', 'bookings.company_id')
      .innerJoin('users as creator', 'creator.id', 'bookings.created_by_user_id')
      .leftJoin('users as canceller', 'canceller.id', 'bookings.cancelled_by_user_id');
    if (filters.companyId) {
      query = query.where('bookings.company_id', '=', filters.companyId);
    }
    if (filters.roomId) {
      query = query.where('bookings.room_id', '=', filters.roomId);
    }
    if (filters.facilityId) {
      query = query.where('rooms.facility_id', '=', filters.facilityId);
    }
    if (filters.status) {
      query = query.where('bookings.status', '=', filters.status);
    }
    if (filters.type) {
      query = query.where('bookings.type', '=', filters.type);
    }
    if (filters.startsFrom) {
      query = query.where('bookings.starts_at', '>=', filters.startsFrom);
    }
    if (filters.startsBefore) {
      query = query.where('bookings.starts_at', '<', filters.startsBefore);
    }
    return query;
  }

  private selectAdmin(filters: Partial<AdminBookingFilters> = {}) {
    return this.adminQuery(filters).select([
      'bookings.id',
      'bookings.type',
      'bookings.block_type',
      'bookings.notes',
      'bookings.starts_at',
      'bookings.ends_at',
      'bookings.status',
      'bookings.created_at',
      'bookings.cancelled_at',
      'bookings.cancellation_reason',
      'companies.id as company_id',
      'companies.name as company_name',
      'rooms.id as room_id',
      'rooms.name as room_name',
      'facilities.id as facility_id',
      'facilities.name as facility_name',
      'creator.id as creator_id',
      'creator.name as creator_name',
      'canceller.id as canceller_id',
      'canceller.name as canceller_name',
      'canceller.role as canceller_role',
    ]);
  }

  private toAdminDetail(
    row: Awaited<
      ReturnType<ReturnType<KyselyBookingRepository['selectAdmin']>['executeTakeFirstOrThrow']>
    >,
  ): AdminBookingDetail {
    return {
      id: row.id,
      type: row.type,
      company:
        row.company_id && row.company_name ? { id: row.company_id, name: row.company_name } : null,
      room: { id: row.room_id, name: row.room_name },
      facility: { id: row.facility_id, name: row.facility_name },
      blockType: row.block_type,
      notes: row.notes,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      status: row.status,
      createdBy: { id: row.creator_id, name: row.creator_name },
      createdAt: row.created_at,
      cancellation:
        row.cancelled_at && row.canceller_id && row.canceller_name && row.canceller_role
          ? {
              cancelledAt: row.cancelled_at,
              cancelledBy: {
                id: row.canceller_id,
                name: row.canceller_name,
                role: row.canceller_role,
              },
              reason: row.cancellation_reason,
            }
          : null,
    };
  }

  async createBlock(block: NewRoomBlock): Promise<AdminBookingDetail> {
    const { id } = await this.db
      .insertInto('bookings')
      .values({
        type: 'block',
        room_id: block.roomId,
        company_id: null,
        created_by_user_id: block.createdByUserId,
        starts_at: block.startsAt,
        ends_at: block.endsAt,
        block_type: block.blockType,
        notes: block.notes,
      })
      .returning('id')
      .executeTakeFirstOrThrow()
      .catch((error: unknown) => {
        throw toDomainError(error);
      });
    const created = await this.findById(id);
    if (!created) {
      throw new Error('Room block could not be read after insert');
    }
    return created;
  }

  async findById(bookingId: string): Promise<AdminBookingDetail | undefined> {
    const row = await this.selectAdmin().where('bookings.id', '=', bookingId).executeTakeFirst();
    return row ? this.toAdminDetail(row) : undefined;
  }

  async listAll(
    filters: AdminBookingFilters,
  ): Promise<{ items: AdminBookingDetail[]; total: number }> {
    const [rows, count] = await Promise.all([
      this.selectAdmin(filters)
        .orderBy('bookings.starts_at')
        .orderBy('bookings.id')
        .limit(filters.pageSize)
        .offset((filters.page - 1) * filters.pageSize)
        .execute(),
      this.adminQuery(filters)
        .select((eb) => eb.fn.countAll<string>().as('total'))
        .executeTakeFirstOrThrow(),
    ]);
    return { items: rows.map((row) => this.toAdminDetail(row)), total: Number(count.total) };
  }

  async cancelAsAdmin(
    bookingId: string,
    adminUserId: string,
    reason: string,
    now: Date,
  ): Promise<AdminBookingDetail | undefined> {
    const updated = await this.db
      .updateTable('bookings')
      .set({
        status: 'cancelled',
        cancelled_at: now,
        cancelled_by_user_id: adminUserId,
        cancellation_reason: reason,
      })
      .where('id', '=', bookingId)
      .where('status', '=', 'confirmed')
      .where('starts_at', '>', now)
      .returning('id')
      .executeTakeFirst();
    return updated ? this.findById(bookingId) : undefined;
  }
}
