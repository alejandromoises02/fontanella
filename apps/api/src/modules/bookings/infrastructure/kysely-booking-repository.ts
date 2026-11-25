import type { Kysely } from 'kysely';
import type { Database } from '../../../shared/database/schema.js';
import type { Booking, BookingDetail, BookingFilters, NewBooking } from '../domain/booking.js';
import { RoomNotAvailableError, RoomNotFoundError } from '../domain/booking-errors.js';
import type { BookingRepository, CompanyBookingRepository } from '../domain/booking-repository.js';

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

export class KyselyBookingRepository implements BookingRepository, CompanyBookingRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async create(newBooking: NewBooking): Promise<Booking> {
    try {
      const row = await this.db
        .insertInto('bookings')
        .values({
          type: 'booking',
          room_id: newBooking.roomId,
          company_id: newBooking.companyId,
          created_by_user_id: newBooking.createdByUserId,
          starts_at: newBooking.startsAt,
          ends_at: newBooking.endsAt,
        })
        .returning(['id', 'status', 'created_at'])
        .executeTakeFirstOrThrow();
      return { ...newBooking, id: row.id, status: row.status, createdAt: row.created_at };
    } catch (error) {
      throw toDomainError(error);
    }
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
    filters: BookingFilters,
  ): Promise<{ items: BookingDetail[]; total: number }> {
    const [rows, count] = await Promise.all([
      this.selectDetail(companyId, filters)
        .orderBy('bookings.starts_at')
        .orderBy('bookings.id')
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
}
