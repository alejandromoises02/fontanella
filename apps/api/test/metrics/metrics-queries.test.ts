import { describe, expect, it } from 'vitest';
import { buildPeriod } from '../../src/modules/metrics/metrics-period.js';
import {
  findCompanyStats,
  findCompanyUsage,
  findHeatmap,
  findOccupancy,
} from '../../src/modules/metrics/metrics.queries.js';
import { useTestDatabase } from '../database.js';
import {
  insertBooking,
  insertCompany,
  insertFacility,
  insertRoom,
  insertUser,
} from '../fixtures.js';

const PERIOD = buildPeriod('2026-11-30', '2026-12-06');

function at(date: string, time: string) {
  return new Date(`${date}T${time}:00-03:00`);
}

describe('metrics queries', () => {
  const getDb = useTestDatabase();

  async function seed() {
    const db = getDb();
    const downtown = await insertFacility(db, { name: 'Downtown' });
    const riverside = await insertFacility(db, { name: 'Riverside' });
    const focus = await insertRoom(db, { facility_id: downtown.id, name: 'Focus' });
    const studio = await insertRoom(db, { facility_id: downtown.id, name: 'Studio' });
    const harbor = await insertRoom(db, { facility_id: riverside.id, name: 'Harbor' });
    const acme = await insertCompany(db, { name: 'Acme' });
    const gone = await insertCompany(db, { name: 'Gone' });
    const idle = await insertCompany(db, { name: 'Idle' });
    const acmeUser = await insertUser(db, { role: 'client', company_id: acme.id });
    const goneUser = await insertUser(db, {
      role: 'client',
      company_id: gone.id,
      email: 'gone@example.com',
    });
    const admin = await insertUser(db, {
      role: 'admin',
      company_id: null,
      email: 'admin@example.com',
    });
    const book = (roomId: string, date: string, start: string, end: string, extra = {}) =>
      insertBooking(db, {
        room_id: roomId,
        company_id: acme.id,
        created_by_user_id: acmeUser.id,
        starts_at: at(date, start),
        ends_at: at(date, end),
        ...extra,
      });

    await book(focus.id, '2026-11-30', '10:00', '14:00');
    await book(focus.id, '2026-12-01', '10:00', '18:00');
    await book(focus.id, '2026-12-03', '10:00', '12:00', {
      status: 'cancelled',
      cancelled_at: at('2026-12-02', '10:00'),
      cancelled_by_user_id: acmeUser.id,
    });
    await book(focus.id, '2026-12-07', '10:00', '11:00');
    await book(focus.id, '2026-11-24', '10:00', '12:00');
    await insertBooking(db, {
      room_id: focus.id,
      company_id: null,
      created_by_user_id: admin.id,
      type: 'block',
      block_type: 'maintenance',
      starts_at: at('2026-12-02', '09:00'),
      ends_at: at('2026-12-02', '13:00'),
    });
    await insertBooking(db, {
      room_id: harbor.id,
      company_id: gone.id,
      created_by_user_id: goneUser.id,
      starts_at: at('2026-11-30', '10:00'),
      ends_at: at('2026-11-30', '11:00'),
    });
    await db
      .updateTable('companies')
      .set({ deleted_at: at('2026-12-05', '10:00') })
      .where('id', '=', gone.id)
      .execute();

    return { downtown, riverside, focus, studio, harbor, acme, gone, idle };
  }

  describe('findOccupancy', () => {
    it('reports each room discounting blocked hours and ignoring cancelled or outside bookings', async () => {
      const { focus, studio, harbor, downtown, riverside } = await seed();

      const items = await findOccupancy(getDb(), PERIOD, 'room');

      expect(items).toEqual([
        {
          id: focus.id,
          name: 'Focus',
          facility: { id: downtown.id, name: 'Downtown' },
          availableHours: 56,
          bookedHours: 12,
          blockedHours: 4,
          occupancyRate: 12 / 56,
        },
        {
          id: studio.id,
          name: 'Studio',
          facility: { id: downtown.id, name: 'Downtown' },
          availableHours: 60,
          bookedHours: 0,
          blockedHours: 0,
          occupancyRate: 0,
        },
        {
          id: harbor.id,
          name: 'Harbor',
          facility: { id: riverside.id, name: 'Riverside' },
          availableHours: 60,
          bookedHours: 1,
          blockedHours: 0,
          occupancyRate: 1 / 60,
        },
      ]);
    });

    it('adds up the rooms of each facility', async () => {
      const { downtown, riverside } = await seed();

      const items = await findOccupancy(getDb(), PERIOD, 'facility');

      expect(items).toEqual([
        {
          id: downtown.id,
          name: 'Downtown',
          availableHours: 116,
          bookedHours: 12,
          blockedHours: 4,
          occupancyRate: 12 / 116,
        },
        {
          id: riverside.id,
          name: 'Riverside',
          availableHours: 60,
          bookedHours: 1,
          blockedHours: 0,
          occupancyRate: 1 / 60,
        },
      ]);
    });

    it('reports no available time for a weekend period', async () => {
      await seed();

      const items = await findOccupancy(getDb(), buildPeriod('2026-12-05', '2026-12-06'), 'room');

      expect(items.every((item) => item.availableHours === 0 && item.occupancyRate === 0)).toBe(
        true,
      );
    });
  });

  describe('findCompanyStats', () => {
    it('reports companies with bookings in the period ordered by hours', async () => {
      const { acme, gone } = await seed();

      const stats = await findCompanyStats(getDb(), PERIOD);

      expect(stats).toEqual([
        {
          id: acme.id,
          name: 'Acme',
          active: true,
          bookedHours: 12,
          bookings: 3,
          cancelledBookings: 1,
          cancellationRate: 1 / 3,
        },
        {
          id: gone.id,
          name: 'Gone',
          active: false,
          bookedHours: 1,
          bookings: 1,
          cancelledBookings: 0,
          cancellationRate: 0,
        },
      ]);
    });
  });

  describe('findHeatmap', () => {
    it('returns 120 cells with booked over available room slots, discounting blocks', async () => {
      await seed();

      const cells = await findHeatmap(getDb(), PERIOD);
      const cell = (weekday: number, startTime: string) =>
        cells.find((entry) => entry.weekday === weekday && entry.startTime === startTime)
          ?.occupancyRate;

      expect(cells).toHaveLength(120);
      expect(cells[0]).toEqual({ weekday: 1, startTime: '08:00', occupancyRate: 0 });
      expect(cells.at(-1)).toEqual({ weekday: 5, startTime: '19:30', occupancyRate: 0 });
      expect(cell(1, '10:00')).toBeCloseTo(2 / 3);
      expect(cell(1, '13:30')).toBeCloseTo(1 / 3);
      expect(cell(2, '17:30')).toBeCloseTo(1 / 3);
      expect(cell(3, '09:00')).toBe(0);
      expect(cell(4, '10:00')).toBe(0);
    });

    it('filters by facility', async () => {
      const { downtown } = await seed();

      const cells = await findHeatmap(getDb(), PERIOD, downtown.id);
      const cell = (weekday: number, startTime: string) =>
        cells.find((entry) => entry.weekday === weekday && entry.startTime === startTime)
          ?.occupancyRate;

      expect(cell(1, '10:00')).toBeCloseTo(1 / 2);
      expect(cell(3, '09:00')).toBe(0);
    });

    it('discounts blocked slots from the available ones', async () => {
      const { downtown, studio, acme } = await seed();
      const user = await getDb()
        .selectFrom('users')
        .select('id')
        .where('company_id', '=', acme.id)
        .executeTakeFirstOrThrow();
      await insertBooking(getDb(), {
        room_id: studio.id,
        company_id: acme.id,
        created_by_user_id: user.id,
        starts_at: at('2026-12-02', '09:00'),
        ends_at: at('2026-12-02', '09:30'),
      });

      const cells = await findHeatmap(getDb(), PERIOD, downtown.id);

      expect(
        cells.find((entry) => entry.weekday === 3 && entry.startTime === '09:00')?.occupancyRate,
      ).toBe(1);
    });
  });

  describe('findCompanyUsage', () => {
    it('reports every active company with current and previous hours', async () => {
      const { acme, idle } = await seed();

      const usage = await findCompanyUsage(getDb(), PERIOD);

      expect(usage).toEqual([
        {
          id: acme.id,
          name: 'Acme',
          bookedHours: 12,
          previousBookedHours: 2,
          bookings: 3,
          cancelledBookings: 1,
        },
        {
          id: idle.id,
          name: 'Idle',
          bookedHours: 0,
          previousBookedHours: 0,
          bookings: 0,
          cancelledBookings: 0,
        },
      ]);
    });
  });
});
