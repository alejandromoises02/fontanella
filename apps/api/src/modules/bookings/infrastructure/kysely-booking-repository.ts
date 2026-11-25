import type { Kysely } from 'kysely';
import type { Database } from '../../../shared/database/schema.js';
import type { Booking, NewBooking } from '../domain/booking.js';
import { RoomNotAvailableError, RoomNotFoundError } from '../domain/booking-errors.js';
import type { BookingRepository } from '../domain/booking-repository.js';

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

export class KyselyBookingRepository implements BookingRepository {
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
}
