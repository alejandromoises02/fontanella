import type { Booking } from '../domain/booking.js';
import type { BookingRepository } from '../domain/booking-repository.js';
import { validateBookingSchedule } from '../domain/booking-rules.js';

export type Clock = () => Date;

export interface CreateBookingDependencies {
  repository: BookingRepository;
  clock: Clock;
}

export interface CreateBookingCommand {
  roomId: string;
  companyId: string;
  userId: string;
  startsAt: Date;
  endsAt: Date;
}

export function createBooking({ repository, clock }: CreateBookingDependencies) {
  return async (command: CreateBookingCommand): Promise<Booking> => {
    const { roomId, companyId, userId, startsAt, endsAt } = command;
    validateBookingSchedule({ startsAt, endsAt }, clock());
    return repository.create({ roomId, companyId, createdByUserId: userId, startsAt, endsAt });
  };
}
