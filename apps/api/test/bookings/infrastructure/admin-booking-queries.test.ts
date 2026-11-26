import { describe, expect, it } from 'vitest';
import { KyselyBookingRepository } from '../../../src/modules/bookings/infrastructure/kysely-booking-repository.js';
import { useTestDatabase } from '../../database.js';
import {
  insertBooking,
  insertCompany,
  insertFacility,
  insertRoom,
  insertUser,
} from '../../fixtures.js';

const NOW = new Date('2026-12-01T10:30:00-03:00');

function at(date: string, time: string) {
  return new Date(`${date}T${time}:00-03:00`);
}

describe('KyselyBookingRepository admin queries', () => {
  const getDb = useTestDatabase();

  async function seed() {
    const downtown = await insertFacility(getDb(), { name: 'Downtown' });
    const riverside = await insertFacility(getDb(), { name: 'Riverside' });
    const focus = await insertRoom(getDb(), { facility_id: downtown.id, name: 'Focus' });
    const harbor = await insertRoom(getDb(), { facility_id: riverside.id, name: 'Harbor' });
    const companyA = await insertCompany(getDb(), { name: 'A' });
    const companyB = await insertCompany(getDb(), { name: 'B' });
    const userA = await insertUser(getDb(), {
      role: 'client',
      company_id: companyA.id,
      name: 'Ana',
      email: 'a@example.com',
    });
    const userB = await insertUser(getDb(), {
      role: 'client',
      company_id: companyB.id,
      name: 'Bruno',
      email: 'b@example.com',
    });
    const admin = await insertUser(getDb(), {
      role: 'admin',
      company_id: null,
      name: 'Admin',
      email: 'admin@example.com',
    });
    const bookingA = await insertBooking(getDb(), {
      room_id: focus.id,
      company_id: companyA.id,
      created_by_user_id: userA.id,
      starts_at: at('2026-12-01', '10:00'),
      ends_at: at('2026-12-01', '11:00'),
    });
    const bookingB = await insertBooking(getDb(), {
      room_id: harbor.id,
      company_id: companyB.id,
      created_by_user_id: userB.id,
      starts_at: at('2026-12-02', '10:00'),
      ends_at: at('2026-12-02', '11:00'),
      status: 'cancelled',
      cancelled_at: NOW,
      cancelled_by_user_id: userB.id,
    });
    const block = await insertBooking(getDb(), {
      room_id: harbor.id,
      company_id: null,
      created_by_user_id: admin.id,
      type: 'block',
      block_type: 'maintenance',
      notes: 'Aire acondicionado',
      starts_at: at('2026-12-03', '14:00'),
      ends_at: at('2026-12-03', '15:00'),
    });
    return {
      repository: new KyselyBookingRepository(getDb()),
      downtown,
      riverside,
      focus,
      harbor,
      companyA,
      userA,
      userB,
      admin,
      bookingA,
      bookingB,
      block,
    };
  }

  it('lists bookings and blocks of every company ordered by start', async () => {
    const { repository, bookingA, bookingB, block } = await seed();

    const result = await repository.listAll({ page: 1, pageSize: 20 });

    expect(result.total).toBe(3);
    expect(result.items.map((item) => item.id)).toEqual([bookingA.id, bookingB.id, block.id]);
  });

  it('returns the company, creator, block data and canceller of each record', async () => {
    const { repository, companyA, userA, userB, bookingA, bookingB, block } = await seed();

    const { items } = await repository.listAll({ page: 1, pageSize: 20 });
    const byId = new Map(items.map((item) => [item.id, item]));

    expect(byId.get(bookingA.id)).toMatchObject({
      type: 'booking',
      company: { id: companyA.id, name: 'A' },
      room: { name: 'Focus' },
      facility: { name: 'Downtown' },
      createdBy: { id: userA.id, name: 'Ana' },
      blockType: null,
      cancellation: null,
    });
    expect(byId.get(bookingB.id)?.cancellation).toMatchObject({
      cancelledBy: { id: userB.id, name: 'Bruno', role: 'client' },
      reason: null,
    });
    expect(byId.get(block.id)).toMatchObject({
      type: 'block',
      company: null,
      blockType: 'maintenance',
      notes: 'Aire acondicionado',
    });
  });

  it('filters by company', async () => {
    const { repository, companyA, bookingA } = await seed();

    const { items } = await repository.listAll({ companyId: companyA.id, page: 1, pageSize: 20 });

    expect(items.map((item) => item.id)).toEqual([bookingA.id]);
  });

  it('filters by room', async () => {
    const { repository, focus, bookingA } = await seed();

    const { items } = await repository.listAll({ roomId: focus.id, page: 1, pageSize: 20 });

    expect(items.map((item) => item.id)).toEqual([bookingA.id]);
  });

  it('filters by status', async () => {
    const { repository, bookingB } = await seed();

    const { items } = await repository.listAll({ status: 'cancelled', page: 1, pageSize: 20 });

    expect(items.map((item) => item.id)).toEqual([bookingB.id]);
  });

  it('filters by type', async () => {
    const { repository, block } = await seed();

    const { items } = await repository.listAll({ type: 'block', page: 1, pageSize: 20 });

    expect(items.map((item) => item.id)).toEqual([block.id]);
  });

  it('filters by start range', async () => {
    const { repository, bookingB } = await seed();

    const { items } = await repository.listAll({
      startsFrom: at('2026-12-02', '00:00'),
      startsBefore: at('2026-12-03', '00:00'),
      page: 1,
      pageSize: 20,
    });

    expect(items.map((item) => item.id)).toEqual([bookingB.id]);
  });

  it('filters by facility and paginates', async () => {
    const { repository, riverside, bookingB } = await seed();

    const page = await repository.listAll({ facilityId: riverside.id, page: 1, pageSize: 1 });

    expect(page.total).toBe(2);
    expect(page.items.map((item) => item.id)).toEqual([bookingB.id]);
  });

  it('finds any record by id', async () => {
    const { repository, block } = await seed();

    expect(await repository.findById(block.id)).toMatchObject({ id: block.id, type: 'block' });
  });

  it('cancels a record that has not started with the admin and reason', async () => {
    const { repository, admin, block } = await seed();

    const cancelled = await repository.cancelAsAdmin(
      block.id,
      admin.id,
      'Mantenimiento de urgencia',
      NOW,
    );

    expect(cancelled).toMatchObject({
      status: 'cancelled',
      cancellation: {
        cancelledAt: NOW,
        cancelledBy: { id: admin.id, name: 'Admin', role: 'admin' },
        reason: 'Mantenimiento de urgencia',
      },
    });
  });

  it('does not cancel a booking that already started', async () => {
    const { repository, admin, bookingA } = await seed();

    expect(
      await repository.cancelAsAdmin(bookingA.id, admin.id, 'Emergencia', NOW),
    ).toBeUndefined();
    expect(await repository.findById(bookingA.id)).toMatchObject({
      status: 'confirmed',
      cancellation: null,
    });
  });

  it('does not cancel a record that is already cancelled', async () => {
    const { repository, admin, bookingB } = await seed();

    expect(await repository.cancelAsAdmin(bookingB.id, admin.id, 'Motivo', NOW)).toBeUndefined();
  });
});
