import type { AdminBookingDetail, BlockType } from '../domain/booking.js';
import type { RoomBlockRepository } from '../domain/booking-repository.js';
import { validateBookingSchedule } from '../domain/booking-rules.js';
import type { Clock } from './create-booking.js';

const MAX_BLOCK_DURATION_MINUTES = 12 * 60;

export interface CreateRoomBlockDependencies {
  repository: RoomBlockRepository;
  clock: Clock;
}

export interface CreateRoomBlockCommand {
  roomId: string;
  adminUserId: string;
  startsAt: Date;
  endsAt: Date;
  blockType: BlockType;
  notes: string | undefined;
}

export function createRoomBlock({ repository, clock }: CreateRoomBlockDependencies) {
  return async (command: CreateRoomBlockCommand): Promise<AdminBookingDetail> => {
    const { roomId, adminUserId, startsAt, endsAt, blockType, notes } = command;
    validateBookingSchedule({ startsAt, endsAt }, clock(), {
      maxDurationMinutes: MAX_BLOCK_DURATION_MINUTES,
    });
    return repository.createBlock({
      roomId,
      createdByUserId: adminUserId,
      startsAt,
      endsAt,
      blockType,
      notes: notes?.trim() || null,
    });
  };
}
