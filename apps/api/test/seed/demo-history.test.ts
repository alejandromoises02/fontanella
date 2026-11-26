import { describe, expect, it } from 'vitest';
import { validateBookingSchedule } from '../../src/modules/bookings/domain/booking-rules.js';
import {
  addLocalDays,
  localTimeToInstant,
  toLocalParts,
} from '../../src/modules/bookings/domain/local-time.js';
import { COMPANY, FACILITY, rooms, users } from '../../src/seed/demo-catalog.js';
import { buildDemoHistory, type DemoHistoryRow } from '../../src/seed/demo-history.js';

const RUN_DATES = [
  new Date('2026-11-25T15:00:00-03:00'),
  new Date('2026-12-01T08:00:00-03:00'),
  new Date('2027-03-01T23:30:00-03:00'),
];

const HOUR_MS = 60 * 60 * 1000;

function startOfDay(now: Date, offsetDays = 0) {
  return localTimeToInstant(addLocalDays(toLocalParts(now).date, offsetDays), 0);
}

function userOf(companyId: string) {
  return users.find((user) => user.company_id === companyId)?.id;
}

const ADMIN_ID = users.find((user) => user.role === 'admin')?.id;

function hours(rows: DemoHistoryRow[], companyId: string, from: Date, to: Date) {
  return rows
    .filter(
      (row) =>
        row.type === 'booking' &&
        row.status === 'confirmed' &&
        row.company_id === companyId &&
        row.starts_at >= from &&
        row.starts_at < to,
    )
    .reduce((total, row) => total + (row.ends_at.getTime() - row.starts_at.getTime()) / HOUR_MS, 0);
}

describe.each(RUN_DATES)('buildDemoHistory on %s', (now) => {
  const rows = buildDemoHistory(now);
  const bookings = rows.filter((row) => row.type === 'booking');
  const today = startOfDay(now);
  const fourWeeksAgo = startOfDay(now, -28);
  const eightWeeksAgo = startOfDay(now, -56);
  const twelveWeeksAgo = startOfDay(now, -84);

  it('covers each of the 12 previous weeks and nothing from today on', () => {
    for (let week = 0; week < 12; week += 1) {
      const from = startOfDay(now, -84 + week * 7);
      const to = startOfDay(now, -84 + (week + 1) * 7);
      expect(bookings.some((row) => row.starts_at >= from && row.starts_at < to)).toBe(true);
    }
    expect(rows.every((row) => row.starts_at >= twelveWeeksAgo && row.ends_at <= today)).toBe(true);
  });

  it('follows the booking schedule rules except the past one', () => {
    for (const row of rows) {
      expect(() =>
        validateBookingSchedule({ startsAt: row.starts_at, endsAt: row.ends_at }, row.starts_at),
      ).not.toThrow();
    }
  });

  it('never overlaps confirmed records of the same room', () => {
    for (const room of rooms) {
      const confirmed = rows
        .filter((row) => row.room_id === room.id && row.status === 'confirmed')
        .sort((a, b) => a.starts_at.getTime() - b.starts_at.getTime());
      for (let index = 1; index < confirmed.length; index += 1) {
        const previous = confirmed[index - 1];
        const current = confirmed[index];
        expect(previous && current && previous.ends_at <= current.starts_at).toBe(true);
      }
    }
  });

  it('includes a confirmed maintenance block per facility', () => {
    for (const facilityId of Object.values(FACILITY)) {
      const roomIds = rooms
        .filter((room) => room.facility_id === facilityId)
        .map((room) => room.id);
      expect(
        rows.some(
          (row) =>
            row.type === 'block' &&
            row.block_type === 'maintenance' &&
            row.status === 'confirmed' &&
            roomIds.includes(row.room_id),
        ),
      ).toBe(true);
    }
  });

  it('assigns authors and cancellations coherently', () => {
    for (const row of rows) {
      if (row.type === 'block') {
        expect(row).toMatchObject({ company_id: null, created_by_user_id: ADMIN_ID });
        continue;
      }
      const author = userOf(row.company_id ?? '');
      expect(row.created_by_user_id).toBe(author);
      expect(row.created_at < row.starts_at).toBe(true);
      if (row.status === 'cancelled') {
        expect(row.cancelled_by_user_id).toBe(author);
        expect(row.cancelled_at && row.cancelled_at < row.starts_at).toBe(true);
      } else {
        expect(row).toMatchObject({ cancelled_at: null, cancelled_by_user_id: null });
      }
    }
  });

  it('makes Atlas the top company overall and in the last four weeks', () => {
    for (const [from, to] of [
      [twelveWeeksAgo, today],
      [fourWeeksAgo, today],
    ] as const) {
      const atlas = hours(rows, COMPANY.atlas, from, to);
      for (const other of [COMPANY.brightline, COMPANY.cedar, COMPANY.driftwood]) {
        expect(atlas).toBeGreaterThan(hours(rows, other, from, to));
      }
    }
  });

  it('halves Brightline in the last four weeks', () => {
    const recent = hours(rows, COMPANY.brightline, fourWeeksAgo, today);
    const previous = hours(rows, COMPANY.brightline, eightWeeksAgo, fourWeeksAgo);

    expect(previous).toBeGreaterThan(0);
    expect(recent).toBeLessThanOrEqual(previous / 2);
  });

  it('leaves Cedar without bookings in the last four weeks', () => {
    const cedar = bookings.filter((row) => row.company_id === COMPANY.cedar);

    expect(cedar.some((row) => row.starts_at < fourWeeksAgo)).toBe(true);
    expect(cedar.some((row) => row.starts_at >= fourWeeksAgo)).toBe(false);
  });

  it('cancels at least 30 % of Driftwood bookings', () => {
    const driftwood = bookings.filter((row) => row.company_id === COMPANY.driftwood);
    const cancelled = driftwood.filter((row) => row.status === 'cancelled');

    expect(cancelled.length / driftwood.length).toBeGreaterThanOrEqual(0.3);
  });

  it('keeps 08:00 to 09:00 and Friday afternoons free of confirmed bookings', () => {
    for (const row of bookings.filter((booking) => booking.status === 'confirmed')) {
      const start = toLocalParts(row.starts_at);
      const end = toLocalParts(row.ends_at);
      expect(start.minutesOfDay).toBeGreaterThanOrEqual(9 * 60);
      if (start.isoWeekday === 5) {
        expect(end.minutesOfDay).toBeLessThanOrEqual(16 * 60);
      }
    }
  });

  it('keeps each company within five bookings per week', () => {
    for (let week = 0; week < 12; week += 1) {
      const from = startOfDay(now, -84 + week * 7);
      const to = startOfDay(now, -84 + (week + 1) * 7);
      for (const companyId of Object.values(COMPANY)) {
        const count = bookings.filter(
          (row) => row.company_id === companyId && row.starts_at >= from && row.starts_at < to,
        ).length;
        expect(count, `${companyId} in week ${week}`).toBeLessThanOrEqual(5);
      }
      const atlas = bookings.filter(
        (row) => row.company_id === COMPANY.atlas && row.starts_at >= from && row.starts_at < to,
      ).length;
      expect(atlas, `Atlas in week ${week}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('keeps one or two example cancellations for companies without a cancellation pattern', () => {
    const cancelled = (companyId: string) =>
      bookings.filter((row) => row.company_id === companyId && row.status === 'cancelled').length;
    const examples = [COMPANY.atlas, COMPANY.brightline, COMPANY.cedar].map(cancelled);

    expect(examples.every((count) => count <= 2)).toBe(true);
    expect(examples.reduce((total, count) => total + count, 0)).toBeGreaterThanOrEqual(1);
  });

  it('builds the same history for the same day with unique prefixed ids', () => {
    const again = buildDemoHistory(new Date(now.getTime() + 60_000));
    const ids = rows.map((row) => row.id);

    expect(again).toEqual(rows);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith('60000000-0000-4000-8000-'))).toBe(true);
  });
});
