import { describe, expect, it } from 'vitest';
import { COMPANY, rooms, users } from '../../src/seed/demo-catalog.js';
import { buildDemoHistory, seedDemoHistory } from '../../src/seed/demo-history.js';
import { seedDemoData } from '../../src/seed/demo-seed.js';
import { useTestDatabase } from '../database.js';
import { insertBooking } from '../fixtures.js';

const NOW = new Date('2026-11-25T15:00:00-03:00');

describe('seedDemoHistory', () => {
  const getDb = useTestDatabase();

  function storedHistory() {
    return getDb()
      .selectFrom('bookings')
      .select(['id', 'room_id', 'company_id', 'type', 'status', 'starts_at', 'ends_at'])
      .orderBy('id')
      .execute();
  }

  it('inserts the whole generated history', async () => {
    await seedDemoData(getDb());

    await seedDemoHistory(getDb(), NOW);
    const stored = await storedHistory();

    expect(stored.map((row) => row.id)).toEqual(
      buildDemoHistory(NOW)
        .map((row) => row.id)
        .sort(),
    );
  });

  it('leaves the same records when run twice on the same day', async () => {
    await seedDemoData(getDb());
    await seedDemoHistory(getDb(), NOW);
    const first = await storedHistory();

    await expect(seedDemoHistory(getDb(), NOW)).resolves.toBeUndefined();

    expect(await storedHistory()).toEqual(first);
  });

  it('replaces the history when run on another day', async () => {
    await seedDemoData(getDb());
    await seedDemoHistory(getDb(), NOW);
    const later = new Date('2026-12-10T15:00:00-03:00');

    await seedDemoHistory(getDb(), later);
    const stored = await storedHistory();
    const expected = buildDemoHistory(later);

    expect(stored).toHaveLength(expected.length);
    expect(stored.map((row) => row.starts_at)).toEqual(
      expect.arrayContaining(expected.map((row) => row.starts_at)),
    );
  });

  it('keeps a finished user booking and skips history that overlaps it', async () => {
    await seedDemoData(getDb());
    const history = buildDemoHistory(NOW);
    const target = history.find((row) => row.type === 'booking' && row.status === 'confirmed');
    if (!target) {
      throw new Error('History has no confirmed booking');
    }
    const author = users.find((user) => user.company_id === COMPANY.atlas);
    const userBooking = await insertBooking(getDb(), {
      room_id: target.room_id,
      company_id: COMPANY.atlas,
      created_by_user_id: author?.id ?? '',
      starts_at: target.starts_at,
      ends_at: target.ends_at,
    });

    await seedDemoHistory(getDb(), NOW);
    await seedDemoHistory(getDb(), NOW);
    const kept = await getDb()
      .selectFrom('bookings')
      .selectAll()
      .where('id', '=', userBooking.id)
      .executeTakeFirst();
    const overlapping = await getDb()
      .selectFrom('bookings')
      .select('id')
      .where('room_id', '=', target.room_id)
      .where('status', '=', 'confirmed')
      .where('id', '<>', userBooking.id)
      .where('starts_at', '<', target.ends_at)
      .where('ends_at', '>', target.starts_at)
      .execute();

    expect(kept).toEqual(userBooking);
    expect(overlapping).toEqual([]);
    expect(rooms.some((room) => room.id === target.room_id)).toBe(true);
  });
});
