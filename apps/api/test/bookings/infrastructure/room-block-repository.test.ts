import { describe, expect, it } from 'vitest';
import {
  RoomNotAvailableError,
  RoomNotFoundError,
} from '../../../src/modules/bookings/domain/booking-errors.js';
import { KyselyBookingRepository } from '../../../src/modules/bookings/infrastructure/kysely-booking-repository.js';
import { useTestDatabase } from '../../database.js';
import { insertCompany, insertFacility, insertRoom, insertUser } from '../../fixtures.js';

const MISSING_ROOM_ID = '00000000-0000-4000-8000-000000000000';

function at(time: string) {
  return new Date(`2026-12-01T${time}:00-03:00`);
}

describe('KyselyBookingRepository room blocks', () => {
  const getDb = useTestDatabase();

  async function seed(bufferMinutes = 0) {
    const facility = await insertFacility(getDb(), { name: 'Downtown' });
    const room = await insertRoom(getDb(), {
      facility_id: facility.id,
      name: 'Focus',
      buffer_minutes: bufferMinutes,
    });
    const company = await insertCompany(getDb());
    const client = await insertUser(getDb(), { role: 'client', company_id: company.id });
    const admin = await insertUser(getDb(), {
      role: 'admin',
      company_id: null,
      name: 'Admin',
      email: 'admin@example.com',
    });
    const repository = new KyselyBookingRepository(getDb());
    const newBlock = (start: string, end: string, roomId = room.id) => ({
      roomId,
      createdByUserId: admin.id,
      startsAt: at(start),
      endsAt: at(end),
      blockType: 'maintenance' as const,
      notes: 'Projector replacement',
    });
    const newBooking = (start: string, end: string) => ({
      roomId: room.id,
      companyId: company.id,
      createdByUserId: client.id,
      startsAt: at(start),
      endsAt: at(end),
    });
    return { repository, newBlock, newBooking, room, facility, admin };
  }

  it('stores a confirmed block without company and returns its detail', async () => {
    const { repository, newBlock, room, facility, admin } = await seed();

    const block = await repository.createBlock(newBlock('10:00', '12:00'));
    const row = await getDb()
      .selectFrom('bookings')
      .select(['type', 'company_id', 'block_type'])
      .where('id', '=', block.id)
      .executeTakeFirstOrThrow();

    expect(row).toEqual({ type: 'block', company_id: null, block_type: 'maintenance' });
    expect(block).toMatchObject({
      type: 'block',
      company: null,
      room: { id: room.id, name: 'Focus' },
      facility: { id: facility.id, name: 'Downtown' },
      blockType: 'maintenance',
      notes: 'Projector replacement',
      startsAt: at('10:00'),
      endsAt: at('12:00'),
      status: 'confirmed',
      createdBy: { id: admin.id, name: 'Admin' },
      cancellation: null,
    });
  });

  it('translates a missing room into RoomNotFoundError', async () => {
    const { repository, newBlock } = await seed();

    await expect(
      repository.createBlock(newBlock('10:00', '12:00', MISSING_ROOM_ID)),
    ).rejects.toBeInstanceOf(RoomNotFoundError);
  });

  it('rejects a block over a confirmed booking', async () => {
    const { repository, newBlock, newBooking } = await seed();
    await repository.create(newBooking('10:00', '11:00'));

    await expect(repository.createBlock(newBlock('10:30', '12:00'))).rejects.toBeInstanceOf(
      RoomNotAvailableError,
    );
  });

  it('rejects a booking over a confirmed block', async () => {
    const { repository, newBlock, newBooking } = await seed();
    await repository.createBlock(newBlock('10:00', '12:00'));

    await expect(repository.create(newBooking('11:00', '11:30'))).rejects.toBeInstanceOf(
      RoomNotAvailableError,
    );
  });

  it('applies the room buffer after a block', async () => {
    const { repository, newBlock, newBooking } = await seed(30);
    await repository.createBlock(newBlock('10:00', '12:00'));

    await expect(repository.create(newBooking('12:00', '13:00'))).rejects.toBeInstanceOf(
      RoomNotAvailableError,
    );
    await expect(repository.create(newBooking('12:30', '13:00'))).resolves.toMatchObject({
      status: 'confirmed',
    });
  });

  it('frees the slot once the block is cancelled', async () => {
    const { repository, newBlock, newBooking, admin } = await seed();
    const block = await repository.createBlock(newBlock('10:00', '12:00'));
    await repository.cancelAsAdmin(block.id, admin.id, 'Repair finished', at('09:00'));

    await expect(repository.create(newBooking('10:00', '11:00'))).resolves.toMatchObject({
      status: 'confirmed',
    });
  });

  it('accepts exactly one of a block and nine bookings sent at once', async () => {
    const { repository, newBlock, newBooking, room } = await seed();

    const results = await Promise.allSettled([
      repository.createBlock(newBlock('10:00', '11:00')),
      ...Array.from({ length: 9 }, () => repository.create(newBooking('10:00', '11:00'))),
    ]);
    const rejected = results.filter((result) => result.status === 'rejected');
    const stored = await getDb()
      .selectFrom('bookings')
      .select('id')
      .where('room_id', '=', room.id)
      .where('status', '=', 'confirmed')
      .execute();

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(
      rejected.every(
        (result) => result.status === 'rejected' && result.reason instanceof RoomNotAvailableError,
      ),
    ).toBe(true);
    expect(stored).toHaveLength(1);
  });
});
