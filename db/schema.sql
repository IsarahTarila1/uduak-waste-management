-- Schema for the waste management app.
-- Safe to re-run: it drops and recreates everything.

drop table if exists pickups, deposits, bins, customers cascade;
drop sequence if exists customer_seq, bin_seq, deposit_seq, pickup_seq;

-- Ids stay human-readable (C001, B002, …) so they can be quoted in the UI.
create sequence customer_seq;
create sequence bin_seq;
create sequence deposit_seq;
create sequence pickup_seq;

do $$ begin
  create type waste_type as enum ('general', 'recyclable', 'organic', 'hazardous');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type pickup_status as enum ('requested', 'completed', 'cancelled');
exception when duplicate_object then null;
end $$;

create table customers (
  id      text primary key default 'C' || lpad(nextval('customer_seq')::text, 3, '0'),
  name    text not null check (length(trim(name)) > 0),
  address text not null check (length(trim(address)) > 0),
  phone   text not null default ''
);

create table bins (
  id          text primary key default 'B' || lpad(nextval('bin_seq')::text, 3, '0'),
  customer_id text not null references customers (id) on delete cascade,
  waste_type  waste_type not null,
  capacity_kg double precision not null check (capacity_kg > 0),
  current_kg  double precision not null default 0 check (current_kg >= 0),
  check (current_kg <= capacity_kg)
);

create index bins_customer_id_idx on bins (customer_id);

create table deposits (
  id          text primary key default 'D' || lpad(nextval('deposit_seq')::text, 3, '0'),
  bin_id      text not null references bins (id) on delete cascade,
  waste_type  waste_type not null,
  weight_kg   double precision not null check (weight_kg > 0),
  recorded_at timestamptz not null default now()
);

create index deposits_recorded_at_idx on deposits (recorded_at);

create table pickups (
  id           text primary key default 'P' || lpad(nextval('pickup_seq')::text, 3, '0'),
  bin_id       text not null references bins (id) on delete cascade,
  status       pickup_status not null default 'requested',
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  collected_kg double precision not null default 0
);

-- A bin can only have one pickup pending at a time.
create unique index pickups_one_pending_per_bin
  on pickups (bin_id)
  where status = 'requested';
