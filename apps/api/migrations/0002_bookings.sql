create table bookings (
  id uuid not null default gen_random_uuid(),
  room_id uuid not null,
  type text not null,
  company_id uuid,
  block_type text,
  notes text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  blocked_until timestamptz not null,
  period tstzrange not null generated always as (tstzrange(starts_at, ends_at, '[)')) stored,
  blocked_period tstzrange not null generated always as (tstzrange(starts_at, blocked_until, '[)')) stored,
  status text not null default 'confirmed',
  created_by_user_id uuid not null,
  cancelled_at timestamptz,
  cancelled_by_user_id uuid,
  cancellation_reason text,
  created_at timestamptz not null default now(),
  constraint bookings_pkey primary key (id),
  constraint bookings_room_id_fkey foreign key (room_id) references rooms (id),
  constraint bookings_company_id_fkey foreign key (company_id) references companies (id),
  constraint bookings_created_by_user_id_fkey foreign key (created_by_user_id) references users (id),
  constraint bookings_cancelled_by_user_id_fkey foreign key (cancelled_by_user_id) references users (id),
  constraint bookings_type_check check (type in ('booking', 'block')),
  constraint bookings_block_type_check check (
    block_type in ('internal_meeting', 'maintenance', 'repair', 'other')
  ),
  constraint bookings_type_company_check check (
    (type = 'booking' and company_id is not null and block_type is null)
    or (type = 'block' and company_id is null and block_type is not null)
  ),
  constraint bookings_status_check check (status in ('confirmed', 'cancelled')),
  constraint bookings_cancellation_check check (
    (status <> 'cancelled' or (cancelled_at is not null and cancelled_by_user_id is not null))
    and (status = 'cancelled' or (cancelled_at is null and cancelled_by_user_id is null))
  ),
  constraint bookings_period_check check (ends_at > starts_at),
  constraint bookings_blocked_until_check check (blocked_until >= ends_at)
);

create function bookings_set_blocked_until() returns trigger
language plpgsql
as $$
begin
  new.blocked_until := new.ends_at + make_interval(
    mins => coalesce((select buffer_minutes from rooms where id = new.room_id), 0)
  );
  return new;
end;
$$;

create trigger bookings_set_blocked_until
before insert or update of room_id, ends_at on bookings
for each row execute function bookings_set_blocked_until();

create index bookings_company_id_starts_at_idx on bookings (company_id, starts_at);

create index bookings_metrics_starts_at_idx on bookings (starts_at)
where status = 'confirmed' and type = 'booking';
