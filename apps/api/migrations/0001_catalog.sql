create table facilities (
  id uuid not null default gen_random_uuid(),
  name text not null,
  address text,
  created_at timestamptz not null default now(),
  constraint facilities_pkey primary key (id),
  constraint facilities_name_key unique (name)
);

create table rooms (
  id uuid not null default gen_random_uuid(),
  facility_id uuid not null,
  name text not null,
  capacity integer not null,
  buffer_minutes integer not null default 0,
  created_at timestamptz not null default now(),
  constraint rooms_pkey primary key (id),
  constraint rooms_facility_id_fkey foreign key (facility_id) references facilities (id),
  constraint rooms_facility_id_name_key unique (facility_id, name),
  constraint rooms_capacity_check check (capacity > 0),
  constraint rooms_buffer_minutes_check check (buffer_minutes >= 0 and buffer_minutes % 30 = 0)
);

create table companies (
  id uuid not null default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint companies_pkey primary key (id)
);

create unique index companies_active_name_key on companies (lower(name)) where deleted_at is null;

create table users (
  id uuid not null default gen_random_uuid(),
  company_id uuid,
  role text not null,
  name text not null,
  email text not null,
  created_at timestamptz not null default now(),
  constraint users_pkey primary key (id),
  constraint users_company_id_fkey foreign key (company_id) references companies (id),
  constraint users_role_check check (role in ('client', 'admin')),
  constraint users_role_company_check check (
    (role = 'admin' and company_id is null) or (role = 'client' and company_id is not null)
  )
);

create unique index users_email_key on users (lower(email));

create index users_company_id_idx on users (company_id);
