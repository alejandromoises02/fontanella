import type { Insertable, Kysely } from 'kysely';
import { pathToFileURL } from 'node:url';
import { createDatabase, readDatabaseUrl } from '../shared/database/connection.js';
import type {
  CompaniesTable,
  Database,
  FacilitiesTable,
  RoomsTable,
  UsersTable,
} from '../shared/database/schema.js';

const FACILITY = {
  downtown: '10000000-0000-4000-8000-000000000001',
  riverside: '10000000-0000-4000-8000-000000000002',
} as const;

const COMPANY = {
  atlas: '30000000-0000-4000-8000-000000000001',
  brightline: '30000000-0000-4000-8000-000000000002',
  cedar: '30000000-0000-4000-8000-000000000003',
  driftwood: '30000000-0000-4000-8000-000000000004',
} as const;

const facilities: Insertable<FacilitiesTable>[] = [
  { id: FACILITY.downtown, name: 'Downtown', address: '1200 Main Street' },
  { id: FACILITY.riverside, name: 'Riverside', address: '45 River Road' },
];

const rooms: Insertable<RoomsTable>[] = [
  {
    id: '20000000-0000-4000-8000-000000000001',
    facility_id: FACILITY.downtown,
    name: 'Focus',
    capacity: 4,
  },
  {
    id: '20000000-0000-4000-8000-000000000002',
    facility_id: FACILITY.downtown,
    name: 'Studio',
    capacity: 8,
  },
  {
    id: '20000000-0000-4000-8000-000000000003',
    facility_id: FACILITY.downtown,
    name: 'Boardroom',
    capacity: 16,
  },
  {
    id: '20000000-0000-4000-8000-000000000004',
    facility_id: FACILITY.riverside,
    name: 'Harbor',
    capacity: 6,
  },
  {
    id: '20000000-0000-4000-8000-000000000005',
    facility_id: FACILITY.riverside,
    name: 'Lighthouse',
    capacity: 12,
  },
];

const companies: Insertable<CompaniesTable>[] = [
  { id: COMPANY.atlas, name: 'Atlas Consulting' },
  { id: COMPANY.brightline, name: 'Brightline Studio' },
  { id: COMPANY.cedar, name: 'Cedar Legal' },
  { id: COMPANY.driftwood, name: 'Driftwood Logistics' },
];

const users: Insertable<UsersTable>[] = [
  {
    id: '40000000-0000-4000-8000-000000000001',
    company_id: COMPANY.atlas,
    role: 'client',
    name: 'Ana Torres',
    email: 'ana@atlas.example',
  },
  {
    id: '40000000-0000-4000-8000-000000000002',
    company_id: COMPANY.brightline,
    role: 'client',
    name: 'Bruno Diaz',
    email: 'bruno@brightline.example',
  },
  {
    id: '40000000-0000-4000-8000-000000000003',
    company_id: COMPANY.cedar,
    role: 'client',
    name: 'Carla Ruiz',
    email: 'carla@cedar.example',
  },
  {
    id: '40000000-0000-4000-8000-000000000004',
    company_id: COMPANY.driftwood,
    role: 'client',
    name: 'Diego Paz',
    email: 'diego@driftwood.example',
  },
  {
    id: '40000000-0000-4000-8000-000000000005',
    company_id: null,
    role: 'admin',
    name: 'Admin',
    email: 'admin@fontanella.example',
  },
];

export async function seedDemoData(db: Kysely<Database>): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto('facilities')
      .values(facilities)
      .onConflict((oc) => oc.doNothing())
      .execute();
    await trx
      .insertInto('rooms')
      .values(rooms)
      .onConflict((oc) => oc.doNothing())
      .execute();
    await trx
      .insertInto('companies')
      .values(companies)
      .onConflict((oc) => oc.doNothing())
      .execute();
    await trx
      .insertInto('users')
      .values(users)
      .onConflict((oc) => oc.doNothing())
      .execute();
  });
}

async function main(): Promise<void> {
  const db = createDatabase(readDatabaseUrl());
  try {
    await seedDemoData(db);
    process.stdout.write('Demo data seeded\n');
  } finally {
    await db.destroy();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
  });
}
