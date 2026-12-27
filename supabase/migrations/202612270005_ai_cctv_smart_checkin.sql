-- AI-assisted CCTV vehicle arrival and walk-in intake for AquaDrive Professional.
begin;

alter table public.bookings drop constraint if exists bookings_service_check;

create table if not exists public.camera_devices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid not null,
  name text not null check (char_length(trim(name)) between 2 and 80),
  location text,
  token_hash text not null unique,
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  constraint camera_devices_branch_tenant_fk foreign key (branch_id, tenant_id)
    references public.branches(id, tenant_id) on delete cascade,
  unique (tenant_id, name)
);

create table if not exists public.walk_in_intakes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid not null,
  camera_id uuid references public.camera_devices(id) on delete set null,
  license_plate text not null,
  arrival_date date not null default (now() at time zone 'Africa/Nairobi')::date,
  status text not null default 'needs_details' check (status in ('needs_details','completed','rejected')),
  completed_booking_id uuid references public.bookings(id) on delete set null,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint walk_in_intakes_branch_tenant_fk foreign key (branch_id, tenant_id)
    references public.branches(id, tenant_id) on delete cascade
);

create table if not exists public.vehicle_detections (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  camera_id uuid not null references public.camera_devices(id) on delete cascade,
  license_plate text not null,
  confidence numeric(5,4) not null check (confidence between 0 and 1),
  captured_at timestamptz not null default now(),
  outcome text not null check (outcome in ('matched_booking','walk_in','needs_review')),
  matched_booking_id uuid references public.bookings(id) on delete set null,
  intake_id uuid references public.walk_in_intakes(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists camera_devices_tenant_active_idx on public.camera_devices(tenant_id,is_active);
create index if not exists vehicle_detections_tenant_created_idx on public.vehicle_detections(tenant_id,created_at desc);
create index if not exists vehicle_detections_plate_idx on public.vehicle_detections(tenant_id,license_plate,captured_at desc);
create index if not exists walk_in_intakes_tenant_status_idx on public.walk_in_intakes(tenant_id,status,created_at desc);
create unique index if not exists walk_in_intakes_open_plate_day_idx
  on public.walk_in_intakes(tenant_id,license_plate,arrival_date) where status='needs_details';

alter table public.camera_devices enable row level security;
alter table public.walk_in_intakes enable row level security;
alter table public.vehicle_detections enable row level security;

comment on table public.camera_devices is 'Tenant-owned camera/NVR integrations. Only token hashes are stored.';
comment on table public.vehicle_detections is 'AI or edge-agent plate reads and booking-match outcomes.';
comment on table public.walk_in_intakes is 'Provisional walk-in arrivals completed by the car wash team before washing.';

commit;
