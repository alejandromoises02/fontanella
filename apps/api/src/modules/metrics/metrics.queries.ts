import { type Kysely, sql } from 'kysely';
import type { Database } from '../../shared/database/schema.js';
import { BUSINESS_TIME_ZONE } from '../bookings/domain/local-time.js';
import { BUSINESS_WEEKDAYS, type MetricsPeriod, previousPeriod } from './metrics-period.js';
import type { CompanyUsage, HeatmapCell } from './segments.js';

const OPENING_MINUTES = 8 * 60;
const CLOSING_MINUTES = 20 * 60;
const SLOT_MINUTES = 30;
const BUSINESS_HOURS_PER_DAY = (CLOSING_MINUTES - OPENING_MINUTES) / 60;

export type OccupancyGroup = 'room' | 'facility';

interface OccupancyFigures {
  availableHours: number;
  bookedHours: number;
  blockedHours: number;
  occupancyRate: number;
}

export interface RoomOccupancy extends OccupancyFigures {
  id: string;
  name: string;
  facility: { id: string; name: string };
}

export interface FacilityOccupancy extends OccupancyFigures {
  id: string;
  name: string;
}

export interface CompanyStats {
  id: string;
  name: string;
  active: boolean;
  bookedHours: number;
  bookings: number;
  cancelledBookings: number;
  cancellationRate: number;
}

const hoursOf = sql<string>`extract(epoch from bookings.ends_at - bookings.starts_at) / 3600`;

function rate(part: number, total: number): number {
  return total > 0 ? part / total : 0;
}

function figures(bookedHours: number, blockedHours: number, rooms: number, period: MetricsPeriod) {
  const availableHours = period.businessDays * BUSINESS_HOURS_PER_DAY * rooms - blockedHours;
  return {
    availableHours,
    bookedHours,
    blockedHours,
    occupancyRate: rate(bookedHours, availableHours),
  };
}

export async function findOccupancy(
  db: Kysely<Database>,
  period: MetricsPeriod,
  groupBy: OccupancyGroup,
): Promise<RoomOccupancy[] | FacilityOccupancy[]> {
  const rows = await db
    .selectFrom('rooms')
    .innerJoin('facilities', 'facilities.id', 'rooms.facility_id')
    .leftJoin('bookings', (join) =>
      join
        .onRef('bookings.room_id', '=', 'rooms.id')
        .on('bookings.status', '=', 'confirmed')
        .on('bookings.starts_at', '>=', period.startsAt)
        .on('bookings.starts_at', '<', period.endsBefore),
    )
    .select([
      'rooms.id',
      'rooms.name',
      'facilities.id as facility_id',
      'facilities.name as facility_name',
      sql<string>`coalesce(sum(${hoursOf}) filter (where bookings.type = 'booking'), 0)`.as(
        'booked_hours',
      ),
      sql<string>`coalesce(sum(${hoursOf}) filter (where bookings.type = 'block'), 0)`.as(
        'blocked_hours',
      ),
    ])
    .groupBy(['rooms.id', 'rooms.name', 'facilities.id', 'facilities.name'])
    .orderBy('facilities.name')
    .orderBy('rooms.name')
    .execute();

  const rooms = rows.map((row) => ({
    id: row.id,
    name: row.name,
    facility: { id: row.facility_id, name: row.facility_name },
    ...figures(Number(row.booked_hours), Number(row.blocked_hours), 1, period),
  }));
  if (groupBy === 'room') {
    return rooms;
  }

  const facilities = new Map<
    string,
    { name: string; booked: number; blocked: number; rooms: number }
  >();
  for (const room of rooms) {
    const entry = facilities.get(room.facility.id) ?? {
      name: room.facility.name,
      booked: 0,
      blocked: 0,
      rooms: 0,
    };
    entry.booked += room.bookedHours;
    entry.blocked += room.blockedHours;
    entry.rooms += 1;
    facilities.set(room.facility.id, entry);
  }
  return [...facilities].map(([id, entry]) => ({
    id,
    name: entry.name,
    ...figures(entry.booked, entry.blocked, entry.rooms, period),
  }));
}

function companyTotals(db: Kysely<Database>, period: MetricsPeriod) {
  return db
    .selectFrom('bookings')
    .select([
      'bookings.company_id',
      sql<string>`coalesce(sum(${hoursOf}) filter (where bookings.status = 'confirmed'), 0)`.as(
        'booked_hours',
      ),
      sql<string>`count(*)`.as('bookings'),
      sql<string>`count(*) filter (where bookings.status = 'cancelled')`.as('cancelled_bookings'),
    ])
    .where('bookings.type', '=', 'booking')
    .where('bookings.starts_at', '>=', period.startsAt)
    .where('bookings.starts_at', '<', period.endsBefore)
    .groupBy('bookings.company_id');
}

export async function findCompanyStats(
  db: Kysely<Database>,
  period: MetricsPeriod,
): Promise<CompanyStats[]> {
  const rows = await db
    .with('totals', () => companyTotals(db, period))
    .selectFrom('totals')
    .innerJoin('companies', 'companies.id', 'totals.company_id')
    .select([
      'companies.id',
      'companies.name',
      'companies.deleted_at',
      'totals.booked_hours',
      'totals.bookings',
      'totals.cancelled_bookings',
    ])
    .execute();

  return rows
    .map((row) => {
      const bookings = Number(row.bookings);
      const cancelledBookings = Number(row.cancelled_bookings);
      return {
        id: row.id,
        name: row.name,
        active: row.deleted_at === null,
        bookedHours: Number(row.booked_hours),
        bookings,
        cancelledBookings,
        cancellationRate: rate(cancelledBookings, bookings),
      };
    })
    .sort((a, b) => b.bookedHours - a.bookedHours || a.name.localeCompare(b.name));
}

export async function findCompanyUsage(
  db: Kysely<Database>,
  period: MetricsPeriod,
): Promise<CompanyUsage[]> {
  const previous = previousPeriod(period);
  const rows = await db
    .with('current', () => companyTotals(db, period))
    .with('previous', () => companyTotals(db, previous))
    .selectFrom('companies')
    .leftJoin('current', 'current.company_id', 'companies.id')
    .leftJoin('previous', 'previous.company_id', 'companies.id')
    .select([
      'companies.id',
      'companies.name',
      'current.booked_hours',
      'current.bookings',
      'current.cancelled_bookings',
      'previous.booked_hours as previous_booked_hours',
    ])
    .where('companies.deleted_at', 'is', null)
    .execute();

  return rows
    .map((row) => ({
      id: row.id,
      name: row.name,
      bookedHours: Number(row.booked_hours ?? 0),
      previousBookedHours: Number(row.previous_booked_hours ?? 0),
      bookings: Number(row.bookings ?? 0),
      cancelledBookings: Number(row.cancelled_bookings ?? 0),
    }))
    .sort((a, b) => b.bookedHours - a.bookedHours || a.name.localeCompare(b.name));
}

interface SlotCountRow {
  weekday: number;
  start_time: string;
  booked: string;
  blocked: string;
}

function slotStartTimes(): string[] {
  const times: string[] = [];
  for (let minutes = OPENING_MINUTES; minutes < CLOSING_MINUTES; minutes += SLOT_MINUTES) {
    const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
    times.push(`${hours}:${String(minutes % 60).padStart(2, '0')}`);
  }
  return times;
}

export async function findHeatmap(
  db: Kysely<Database>,
  period: MetricsPeriod,
  facilityId?: string,
): Promise<HeatmapCell[]> {
  const facilityFilter = facilityId ? sql`and rooms.facility_id = ${facilityId}` : sql``;
  const [{ rows }, roomCount] = await Promise.all([
    sql<SlotCountRow>`
      select extract(isodow from slot at time zone ${BUSINESS_TIME_ZONE})::int as weekday,
             to_char(slot at time zone ${BUSINESS_TIME_ZONE}, 'HH24:MI') as start_time,
             count(*) filter (where bookings.type = 'booking') as booked,
             count(*) filter (where bookings.type = 'block') as blocked
      from bookings
      join rooms on rooms.id = bookings.room_id
      cross join lateral generate_series(
        bookings.starts_at,
        bookings.ends_at - interval '30 minutes',
        interval '30 minutes'
      ) as slot
      where bookings.status = 'confirmed'
        and bookings.starts_at >= ${period.startsAt}
        and bookings.starts_at < ${period.endsBefore}
        ${facilityFilter}
      group by 1, 2
    `.execute(db),
    db
      .selectFrom('rooms')
      .select((eb) => eb.fn.countAll<string>().as('total'))
      .$if(Boolean(facilityId), (query) => query.where('rooms.facility_id', '=', facilityId ?? ''))
      .executeTakeFirstOrThrow(),
  ]);

  const counts = new Map(rows.map((row) => [`${row.weekday} ${row.start_time}`, row]));
  const rooms = Number(roomCount.total);
  return BUSINESS_WEEKDAYS.flatMap((weekday) =>
    slotStartTimes().map((startTime) => {
      const row = counts.get(`${weekday} ${startTime}`);
      const available = period.weekdayCounts[weekday] * rooms - Number(row?.blocked ?? 0);
      return { weekday, startTime, occupancyRate: rate(Number(row?.booked ?? 0), available) };
    }),
  );
}
