import type { Kysely } from 'kysely';
import {
  addLocalDays,
  localTimeToInstant,
  toLocalParts,
} from '../modules/bookings/domain/local-time.js';
import type { BlockType, BookingStatus, BookingType, Database } from '../shared/database/schema.js';
import { COMPANY, FACILITY, rooms, users } from './demo-catalog.js';

export const DEMO_HISTORY_ID_PREFIX = '60000000-0000-4000-8000-';

export interface DemoHistoryRow {
  id: string;
  type: BookingType;
  room_id: string;
  company_id: string | null;
  block_type: BlockType | null;
  created_by_user_id: string;
  starts_at: Date;
  ends_at: Date;
  status: BookingStatus;
  cancelled_at: Date | null;
  cancelled_by_user_id: string | null;
  created_at: Date;
}

const HISTORY_DAYS = 84;
const RECENT_DAYS = 28;
const SLOT_MINUTES = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const FIRST_START_MINUTES = 9 * 60;
const CLOSING_MINUTES = 20 * 60;
const FRIDAY_CLOSING_MINUTES = 16 * 60;
const BLOCK_WEEK = 5;
const BLOCK_WEEKDAY = 2;
const BLOCK_END_MINUTES = 13 * 60;
const RANDOM_SEED = 20261125;
const INSERT_BATCH_SIZE = 500;

const WEIGHTS = {
  earlier: [
    [COMPANY.atlas, 0.4],
    [COMPANY.brightline, 0.3],
    [COMPANY.cedar, 0.15],
    [COMPANY.driftwood, 0.15],
  ],
  recent: [
    [COMPANY.atlas, 0.55],
    [COMPANY.brightline, 0.08],
    [COMPANY.cedar, 0],
    [COMPANY.driftwood, 0.37],
  ],
} as const;

const CANCELLATION_RATE: Record<string, number> = {
  [COMPANY.driftwood]: 0.45,
};
const DEFAULT_CANCELLATION_RATE = 0.05;

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(random: () => number, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

function pickCompany(random: () => number, recent: boolean): string {
  const weights = recent ? WEIGHTS.recent : WEIGHTS.earlier;
  let target = random();
  for (const [companyId, weight] of weights) {
    target -= weight;
    if (target < 0) {
      return companyId;
    }
  }
  return COMPANY.atlas;
}

function userIdOf(companyId: string | null): string {
  const user = users.find((candidate) =>
    companyId === null ? candidate.role === 'admin' : candidate.company_id === companyId,
  );
  if (!user?.id) {
    throw new Error('Demo catalog is missing a user');
  }
  return user.id;
}

function firstRoomOfEachFacility(): Set<string> {
  return new Set(
    Object.values(FACILITY).map((facilityId) => {
      const room = rooms.find((candidate) => candidate.facility_id === facilityId);
      if (!room?.id) {
        throw new Error('Demo catalog is missing a room');
      }
      return room.id;
    }),
  );
}

export function buildDemoHistory(now: Date): DemoHistoryRow[] {
  const random = mulberry32(RANDOM_SEED);
  const today = toLocalParts(now).date;
  const blockedRooms = firstRoomOfEachFacility();
  const rows: DemoHistoryRow[] = [];
  const nextId = () => `${DEMO_HISTORY_ID_PREFIX}${rows.length.toString(16).padStart(12, '0')}`;

  for (let offset = -HISTORY_DAYS; offset < 0; offset += 1) {
    const date = addLocalDays(today, offset);
    const weekday = toLocalParts(localTimeToInstant(date, 12 * 60)).isoWeekday;
    if (weekday > 5) {
      continue;
    }
    const week = Math.floor((offset + HISTORY_DAYS) / 7);
    const recent = offset >= -RECENT_DAYS;
    const closing = weekday === 5 ? FRIDAY_CLOSING_MINUTES : CLOSING_MINUTES;

    for (const room of rooms) {
      const roomId = room.id ?? '';
      let cursor = FIRST_START_MINUTES;

      if (week === BLOCK_WEEK && weekday === BLOCK_WEEKDAY && blockedRooms.has(roomId)) {
        const startsAt = localTimeToInstant(date, FIRST_START_MINUTES);
        rows.push({
          id: nextId(),
          type: 'block',
          room_id: roomId,
          company_id: null,
          block_type: 'maintenance',
          created_by_user_id: userIdOf(null),
          starts_at: startsAt,
          ends_at: localTimeToInstant(date, BLOCK_END_MINUTES),
          status: 'confirmed',
          cancelled_at: null,
          cancelled_by_user_id: null,
          created_at: new Date(startsAt.getTime() - 7 * DAY_MS),
        });
        cursor = BLOCK_END_MINUTES;
      }

      for (;;) {
        cursor += randomInt(random, 0, 4) * SLOT_MINUTES;
        const end = Math.min(cursor + randomInt(random, 2, 6) * SLOT_MINUTES, closing);
        if (end - cursor < SLOT_MINUTES) {
          break;
        }
        const companyId = pickCompany(random, recent);
        const authorId = userIdOf(companyId);
        const cancelled = random() < (CANCELLATION_RATE[companyId] ?? DEFAULT_CANCELLATION_RATE);
        const startsAt = localTimeToInstant(date, cursor);
        rows.push({
          id: nextId(),
          type: 'booking',
          room_id: roomId,
          company_id: companyId,
          block_type: null,
          created_by_user_id: authorId,
          starts_at: startsAt,
          ends_at: localTimeToInstant(date, end),
          status: cancelled ? 'cancelled' : 'confirmed',
          cancelled_at: cancelled ? new Date(startsAt.getTime() - DAY_MS) : null,
          cancelled_by_user_id: cancelled ? authorId : null,
          created_at: new Date(startsAt.getTime() - 3 * DAY_MS),
        });
        cursor = end;
      }
    }
  }
  return rows;
}

export async function seedDemoHistory(db: Kysely<Database>, now: Date): Promise<void> {
  const rows = buildDemoHistory(now);
  await db.transaction().execute(async (trx) => {
    await trx
      .deleteFrom('bookings')
      .where('id', '>=', `${DEMO_HISTORY_ID_PREFIX}000000000000`)
      .where('id', '<=', `${DEMO_HISTORY_ID_PREFIX}ffffffffffff`)
      .execute();
    for (let index = 0; index < rows.length; index += INSERT_BATCH_SIZE) {
      await trx
        .insertInto('bookings')
        .values(rows.slice(index, index + INSERT_BATCH_SIZE))
        .onConflict((oc) => oc.doNothing())
        .execute();
    }
  });
}
