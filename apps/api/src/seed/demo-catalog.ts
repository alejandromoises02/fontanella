import type { Insertable } from 'kysely';
import type {
  CompaniesTable,
  FacilitiesTable,
  RoomsTable,
  UsersTable,
} from '../shared/database/schema.js';

export const FACILITY = {
  downtown: '10000000-0000-4000-8000-000000000001',
  riverside: '10000000-0000-4000-8000-000000000002',
} as const;

export const COMPANY = {
  atlas: '30000000-0000-4000-8000-000000000001',
  brightline: '30000000-0000-4000-8000-000000000002',
  cedar: '30000000-0000-4000-8000-000000000003',
  driftwood: '30000000-0000-4000-8000-000000000004',
} as const;

export const facilities: Insertable<FacilitiesTable>[] = [
  { id: FACILITY.downtown, name: 'Downtown', address: '1200 Main Street' },
  { id: FACILITY.riverside, name: 'Riverside', address: '45 River Road' },
];

export const rooms: Insertable<RoomsTable>[] = [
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

export const companies: Insertable<CompaniesTable>[] = [
  { id: COMPANY.atlas, name: 'Atlas Consulting' },
  { id: COMPANY.brightline, name: 'Brightline Studio' },
  { id: COMPANY.cedar, name: 'Cedar Legal' },
  { id: COMPANY.driftwood, name: 'Driftwood Logistics' },
];

export const users: Insertable<UsersTable>[] = [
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
