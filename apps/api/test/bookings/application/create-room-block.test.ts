import { describe, expect, it } from 'vitest';
import { createRoomBlock } from '../../../src/modules/bookings/application/create-room-block.js';
import type {
  AdminBookingDetail,
  NewRoomBlock,
} from '../../../src/modules/bookings/domain/booking.js';
import { BookingRuleError } from '../../../src/modules/bookings/domain/booking-rule-error.js';
import type { RoomBlockRepository } from '../../../src/modules/bookings/domain/booking-repository.js';

const NOW = new Date('2026-11-30T09:00:00-03:00');

class InMemoryBlockRepository implements RoomBlockRepository {
  created: NewRoomBlock[] = [];

  async createBlock(block: NewRoomBlock): Promise<AdminBookingDetail> {
    this.created.push(block);
    return {
      id: 'block-1',
      type: 'block',
      company: null,
      room: { id: block.roomId, name: 'Focus' },
      facility: { id: 'facility-1', name: 'Downtown' },
      blockType: block.blockType,
      notes: block.notes,
      startsAt: block.startsAt,
      endsAt: block.endsAt,
      status: 'confirmed',
      createdBy: { id: block.createdByUserId, name: 'Admin' },
      createdAt: NOW,
      cancellation: null,
    };
  }
}

function setup() {
  const repository = new InMemoryBlockRepository();
  const create = createRoomBlock({ repository, clock: () => NOW });
  return { repository, create };
}

const command = {
  roomId: 'room-1',
  adminUserId: 'admin-1',
  startsAt: new Date('2026-12-01T08:00:00-03:00'),
  endsAt: new Date('2026-12-01T20:00:00-03:00'),
  blockType: 'maintenance' as const,
  notes: '  Projector replacement  ',
};

describe('createRoomBlock', () => {
  it('creates a full day block registering the admin as creator', async () => {
    const { repository, create } = setup();

    const block = await create(command);

    expect(block.type).toBe('block');
    expect(repository.created).toEqual([
      {
        roomId: 'room-1',
        createdByUserId: 'admin-1',
        startsAt: command.startsAt,
        endsAt: command.endsAt,
        blockType: 'maintenance',
        notes: 'Projector replacement',
      },
    ]);
  });

  it.each([
    ['blank', '   '],
    ['missing', undefined],
  ])('stores %s notes as null', async (_label, notes) => {
    const { repository, create } = setup();

    await create({ ...command, notes });

    expect(repository.created[0]?.notes).toBeNull();
  });

  it('validates the schedule before inserting', async () => {
    const { repository, create } = setup();

    await expect(
      create({ ...command, startsAt: new Date('2026-12-01T10:15:00-03:00') }),
    ).rejects.toThrow(BookingRuleError);
    expect(repository.created).toEqual([]);
  });

  it('rejects a block longer than 12 hours', async () => {
    const { create } = setup();

    await expect(
      create({ ...command, startsAt: new Date('2026-12-01T07:30:00-03:00') }),
    ).rejects.toMatchObject({ code: 'INVALID_DURATION' });
  });
});
