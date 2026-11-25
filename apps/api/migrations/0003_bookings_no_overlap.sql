create extension if not exists btree_gist;

alter table bookings
  add constraint bookings_no_overlap
  exclude using gist (room_id with =, blocked_period with &&)
  where (status = 'confirmed');
