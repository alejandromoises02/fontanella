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
const RECENT_WEEK = 8;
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
const MAX_ATTEMPTS = 30;

interface CompanyPlan {
  earlierPerWeek: number;
  recentPerWeek: number;
  minSlots: number;
  maxSlots: number;
}

const WEEKLY_PLAN: [string, CompanyPlan][] = [
  [COMPANY.atlas, { earlierPerWeek: 5, recentPerWeek: 5, minSlots: 4, maxSlots: 6 }],
  [COMPANY.brightline, { earlierPerWeek: 5, recentPerWeek: 2, minSlots: 3, maxSlots: 5 }],
  [COMPANY.cedar, { earlierPerWeek: 3, recentPerWeek: 0, minSlots: 2, maxSlots: 4 }],
  [COMPANY.driftwood, { earlierPerWeek: 4, recentPerWeek: 4, minSlots: 2, maxSlots: 4 }],
];

const EXAMPLE_CANCELLATIONS: Record<string, number[]> = {
  [COMPANY.atlas]: [3, 30],
  [COMPANY.brightline]: [5],
  [COMPANY.cedar]: [4],
};

const ALTERNATE_CANCELLATIONS = new Set<string>([COMPANY.driftwood]);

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

function isCancelled(companyId: string, ordinal: number): boolean {
  if (ALTERNATE_CANCELLATIONS.has(companyId)) {
    return ordinal % 2 === 0;
  }
  return EXAMPLE_CANCELLATIONS[companyId]?.includes(ordinal) ?? false;
}

function overlaps(rows: DemoHistoryRow[], roomId: string, startsAt: Date, endsAt: Date): boolean {
  return rows.some(
    (row) => row.room_id === roomId && row.starts_at < endsAt && startsAt < row.ends_at,
  );
}

export function buildDemoHistory(now: Date): DemoHistoryRow[] {
  const random = mulberry32(RANDOM_SEED);
  const today = toLocalParts(now).date;
  const blockedRooms = firstRoomOfEachFacility();
  const rows: DemoHistoryRow[] = [];
  const nextId = () => `${DEMO_HISTORY_ID_PREFIX}${rows.length.toString(16).padStart(12, '0')}`;
  const ordinals = new Map<string, number>();
  const weeks: { date: string; weekday: number }[][] = [];

  for (let offset = -HISTORY_DAYS; offset < 0; offset += 1) {
    const date = addLocalDays(today, offset);
    const weekday = toLocalParts(localTimeToInstant(date, 12 * 60)).isoWeekday;
    if (weekday > 5) {
      continue;
    }
    const week = Math.floor((offset + HISTORY_DAYS) / 7);
    (weeks[week] ??= []).push({ date, weekday });
  }

  weeks.forEach((days, week) => {
    const blockDay = days.find((day) => day.weekday === BLOCK_WEEKDAY);
    if (week === BLOCK_WEEK && blockDay) {
      for (const roomId of blockedRooms) {
        const startsAt = localTimeToInstant(blockDay.date, FIRST_START_MINUTES);
        rows.push({
          id: nextId(),
          type: 'block',
          room_id: roomId,
          company_id: null,
          block_type: 'maintenance',
          created_by_user_id: userIdOf(null),
          starts_at: startsAt,
          ends_at: localTimeToInstant(blockDay.date, BLOCK_END_MINUTES),
          status: 'confirmed',
          cancelled_at: null,
          cancelled_by_user_id: null,
          created_at: new Date(startsAt.getTime() - 7 * DAY_MS),
        });
      }
    }

    for (const [companyId, plan] of WEEKLY_PLAN) {
      const count = week >= RECENT_WEEK ? plan.recentPerWeek : plan.earlierPerWeek;
      for (let booking = 0; booking < count; booking += 1) {
        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
          const day = days[randomInt(random, 0, days.length - 1)];
          const room = rooms[randomInt(random, 0, rooms.length - 1)];
          if (!day || !room?.id) {
            continue;
          }
          const closing = day.weekday === 5 ? FRIDAY_CLOSING_MINUTES : CLOSING_MINUTES;
          const duration = randomInt(random, plan.minSlots, plan.maxSlots) * SLOT_MINUTES;
          const latestStart = closing - duration;
          if (latestStart < FIRST_START_MINUTES) {
            continue;
          }
          const start =
            FIRST_START_MINUTES +
            randomInt(random, 0, (latestStart - FIRST_START_MINUTES) / SLOT_MINUTES) * SLOT_MINUTES;
          const startsAt = localTimeToInstant(day.date, start);
          const endsAt = localTimeToInstant(day.date, start + duration);
          if (overlaps(rows, room.id, startsAt, endsAt)) {
            continue;
          }
          const ordinal = (ordinals.get(companyId) ?? 0) + 1;
          ordinals.set(companyId, ordinal);
          const cancelled = isCancelled(companyId, ordinal);
          const authorId = userIdOf(companyId);
          rows.push({
            id: nextId(),
            type: 'booking',
            room_id: room.id,
            company_id: companyId,
            block_type: null,
            created_by_user_id: authorId,
            starts_at: startsAt,
            ends_at: endsAt,
            status: cancelled ? 'cancelled' : 'confirmed',
            cancelled_at: cancelled ? new Date(startsAt.getTime() - DAY_MS) : null,
            cancelled_by_user_id: cancelled ? authorId : null,
            created_at: new Date(startsAt.getTime() - 3 * DAY_MS),
          });
          break;
        }
      }
    }
  });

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
