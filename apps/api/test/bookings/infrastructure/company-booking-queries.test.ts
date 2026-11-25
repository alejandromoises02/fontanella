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

const NOW = new Date('2026-11-30T09:00:00-03:00');

function at(date: string, time: string) {
  return new Date(`${date}T${time}:00-03:00`);
}

describe('KyselyBookingRepository company scoped queries', () => {
  const getDb = useTestDatabase();

  async function seed() {
    const facility = await insertFacility(getDb(), { name: 'Downtown' });
    const room = await insertRoom(getDb(), { facility_id: facility.id, name: 'Focus' });
    const companyA = await insertCompany(getDb(), { name: 'A' });
    const companyB = await insertCompany(getDb(), { name: 'B' });
    const userA = await insertUser(getDb(), {
      role: 'client',
      company_id: companyA.id,
      email: 'a@example.com',
    });
    const userB = await insertUser(getDb(), {
      role: 'client',
      company_id: companyB.id,
      email: 'b@example.com',
    });
    const admin = await insertUser(getDb(), {
      role: 'admin',
      company_id: null,
      email: 'admin@example.com',
    });
    const book = (companyId: string, userId: string, date: string, start: string, end: string) =>
      insertBooking(getDb(), {
        room_id: room.id,
        company_id: companyId,
        created_by_user_id: userId,
        starts_at: at(date, start),
        ends_at: at(date, end),
      });
    return {
      repository: new KyselyBookingRepository(getDb()),
      facility,
      room,
      companyA,
      companyB,
      userA,
      userB,
      admin,
      book,
    };
  }

  it('finds a booking of the company with its room and facility', async () => {
    const { repository, facility, room, companyA, userA, book } = await seed();
    const booking = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');

    expect(await repository.findForCompany(companyA.id, booking.id)).toMatchObject({
      id: booking.id,
      companyId: companyA.id,
      status: 'confirmed',
      room: { id: room.id, name: 'Focus' },
      facility: { id: facility.id, name: 'Downtown' },
      cancellation: null,
    });
  });

  it('does not find a booking of another company', async () => {
    const { repository, companyA, companyB, userB, book } = await seed();
    const booking = await book(companyB.id, userB.id, '2026-12-01', '10:00', '11:00');

    expect(await repository.findForCompany(companyA.id, booking.id)).toBeUndefined();
  });

  it('lists only company bookings, ordered by start, without blocks', async () => {
    const { repository, room, companyA, companyB, userA, userB, admin, book } = await seed();
    const later = await book(companyA.id, userA.id, '2026-12-02', '10:00', '11:00');
    const earlier = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');
    await book(companyB.id, userB.id, '2026-12-01', '12:00', '13:00');
    await insertBooking(getDb(), {
      room_id: room.id,
      company_id: null,
      created_by_user_id: admin.id,
      type: 'block',
      block_type: 'maintenance',
      starts_at: at('2026-12-01', '14:00'),
      ends_at: at('2026-12-01', '15:00'),
    });

    const result = await repository.listForCompany(companyA.id, { page: 1, pageSize: 20 });

    expect(result.total).toBe(2);
    expect(result.items.map((item) => item.id)).toEqual([earlier.id, later.id]);
  });

  it('filters by status and start range, and paginates', async () => {
    const { repository, companyA, userA, book } = await seed();
    await book(companyA.id, userA.id, '2026-12-01', '08:00', '09:00');
    await book(companyA.id, userA.id, '2026-12-01', '09:00', '10:00');
    const third = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');
    await book(companyA.id, userA.id, '2026-12-02', '10:00', '11:00');

    const page = await repository.listForCompany(companyA.id, {
      startsFrom: at('2026-12-01', '00:00'),
      startsBefore: at('2026-12-02', '00:00'),
      status: 'confirmed',
      page: 2,
      pageSize: 2,
    });

    expect(page.total).toBe(3);
    expect(page.items.map((item) => item.id)).toEqual([third.id]);
  });

  it('cancels a future booking of the company', async () => {
    const { repository, companyA, userA, book } = await seed();
    const booking = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');

    const cancelled = await repository.cancelForCompany(companyA.id, booking.id, userA.id, NOW);

    expect(cancelled).toMatchObject({
      status: 'cancelled',
      cancellation: { cancelledAt: NOW, cancelledBy: 'company', reason: null },
    });
  });

  it('does not cancel a booking of another company or one that already started', async () => {
    const { repository, companyA, companyB, userA, userB, book } = await seed();
    const foreign = await book(companyB.id, userB.id, '2026-12-01', '10:00', '11:00');
    const started = await book(companyA.id, userA.id, '2026-11-30', '08:00', '09:00');

    expect(
      await repository.cancelForCompany(companyA.id, foreign.id, userA.id, NOW),
    ).toBeUndefined();
    expect(
      await repository.cancelForCompany(companyA.id, started.id, userA.id, NOW),
    ).toBeUndefined();
    const statuses = await getDb().selectFrom('bookings').select('status').execute();
    expect(statuses.every((row) => row.status === 'confirmed')).toBe(true);
  });

  it('cancels only once under two simultaneous requests', async () => {
    const { repository, companyA, userA, book } = await seed();
    const booking = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');

    const results = await Promise.all([
      repository.cancelForCompany(companyA.id, booking.id, userA.id, NOW),
      repository.cancelForCompany(companyA.id, booking.id, userA.id, NOW),
    ]);

    expect(results.filter((result) => result !== undefined)).toHaveLength(1);
  });

  it('reports a cancellation made by the admin with its reason', async () => {
    const { repository, companyA, userA, admin, book } = await seed();
    const booking = await book(companyA.id, userA.id, '2026-12-01', '10:00', '11:00');
    await getDb()
      .updateTable('bookings')
      .set({
        status: 'cancelled',
        cancelled_at: NOW,
        cancelled_by_user_id: admin.id,
        cancellation_reason: 'Mantenimiento de urgencia',
      })
      .where('id', '=', booking.id)
      .execute();

    expect(await repository.findForCompany(companyA.id, booking.id)).toMatchObject({
      cancellation: { cancelledBy: 'admin', reason: 'Mantenimiento de urgencia' },
    });
  });
});
