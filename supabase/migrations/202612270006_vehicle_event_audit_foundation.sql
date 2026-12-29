-- AquaDrive vehicle visit ledger and immutable operational audit foundation.
-- Apply after 202612270005_ai_cctv_smart_checkin.sql.
begin;

create table if not exists public.vehicle_visits (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  branch_id uuid not null,
  camera_id uuid references public.camera_devices(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  license_plate text,
  vehicle_class text not null default 'unknown'
    check (vehicle_class in ('saloon','suv','pickup','van','motorbike','truck','other','unknown')),
  classification_confidence numeric(5,4)
    check (classification_confidence is null or classification_confidence between 0 and 1),
  entry_detected_at timestamptz not null default now(),
  exit_detected_at timestamptz,
  status text not null default 'inside'
    check (status in ('inside','released','needs_review','voided')),
  source text not null default 'camera'
    check (source in ('camera','manual','booking','offline_sync')),
  source_event_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vehicle_visits_branch_tenant_fk
    foreign key (branch_id, tenant_id) references public.branches(id, tenant_id) on delete restrict,
  constraint vehicle_visits_exit_after_entry
    check (exit_detected_at is null or exit_detected_at >= entry_detected_at)
);

create unique index if not exists vehicle_visits_source_event_uidx
  on public.vehicle_visits(tenant_id, source_event_id)
  where source_event_id is not null;
create index if not exists vehicle_visits_tenant_branch_status_idx
  on public.vehicle_visits(tenant_id, branch_id, status, entry_detected_at desc);
create index if not exists vehicle_visits_plate_history_idx
  on public.vehicle_visits(tenant_id, license_plate, entry_detected_at desc);

create table if not exists public.audit_events (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  actor_user_id uuid,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  source text not null default 'api',
  reason text,
  before_data jsonb,
  after_data jsonb,
  occurred_at timestamptz not null default now()
);
create index if not exists audit_events_tenant_time_idx
  on public.audit_events(tenant_id, occurred_at desc);
create index if not exists audit_events_entity_idx
  on public.audit_events(tenant_id, entity_type, entity_id, occurred_at desc);

alter table public.vehicle_visits enable row level security;
alter table public.audit_events enable row level security;

create or replace function public.reject_audit_event_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'Audit events are append-only and cannot be changed or deleted.'
    using errcode = '55000';
end;
$$;

drop trigger if exists audit_events_no_update_delete on public.audit_events;
create trigger audit_events_no_update_delete
before update or delete on public.audit_events
for each row execute function public.reject_audit_event_mutation();

create or replace function public.capture_booking_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  tenant_key uuid;
  entity_key uuid;
  action_key text;
  before_value jsonb;
  after_value jsonb;
begin
  if tg_op = 'DELETE' then
    raise exception 'Bookings cannot be hard-deleted. Cancel or reverse the record instead.'
      using errcode = '55000';
  end if;

  tenant_key := new.tenant_id;
  entity_key := new.id;
  action_key := lower(tg_op);
  if tg_op = 'INSERT' then
    before_value := null;
    after_value := to_jsonb(new);
  else
    before_value := to_jsonb(old);
    after_value := to_jsonb(new);
  end if;

  insert into public.audit_events
    (tenant_id, actor_user_id, action, entity_type, entity_id, source, before_data, after_data)
  values
    (tenant_key, auth.uid(), action_key, 'booking', entity_key, 'database_trigger', before_value, after_value);
  return new;
end;
$$;

drop trigger if exists bookings_capture_audit on public.bookings;
create trigger bookings_capture_audit
before insert or update or delete on public.bookings
for each row execute function public.capture_booking_audit_event();

comment on table public.vehicle_visits is
  'Independent record of each vehicle visit, created by camera, booking or manual/offline source; distinct from employee work jobs.';
comment on table public.audit_events is
  'Append-only tenant operational audit history. Mutations are rejected by a database trigger.';
comment on function public.capture_booking_audit_event() is
  'Captures booking inserts and updates and rejects hard deletion.';

commit;
