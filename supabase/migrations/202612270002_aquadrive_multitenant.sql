-- AquaDrive multi-tenant foundation. Apply after 202612270001_initial_schema.sql.
begin;

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  owner_email text not null,
  phone text,
  timezone text not null default 'Africa/Nairobi',
  currency text not null default 'KES' check (currency in ('KES','USD','UGX','TZS')),
  plan text not null default 'starter' check (plan in ('starter','growth','multi_location','enterprise')),
  subscription_status text not null default 'trialing' check (subscription_status in ('trialing','active','past_due','cancelled','suspended')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  code text not null,
  address text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tenant_id, code),
  unique (id, tenant_id)
);

-- Existing records are assigned to a single migrated workspace, not discarded.
insert into public.tenants (name, slug, owner_email)
select 'AquaDrive Workspace', 'aquadrive-workspace', coalesce((select email from public.profiles where role = 'admin' order by created_at limit 1), 'owner@aquadrive.local')
where not exists (select 1 from public.tenants);

insert into public.branches (tenant_id, name, code)
select t.id, 'Main Branch', 'MAIN' from public.tenants t
where t.slug = 'aquadrive-workspace'
and not exists (select 1 from public.branches b where b.tenant_id = t.id);

alter table public.profiles add column if not exists tenant_id uuid references public.tenants(id) on delete cascade;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('owner','admin','staff'));
update public.profiles set tenant_id = (select id from public.tenants where slug='aquadrive-workspace') where tenant_id is null;
alter table public.profiles alter column tenant_id set not null;

alter table public.bookings add column if not exists tenant_id uuid references public.tenants(id) on delete cascade;
alter table public.bookings add column if not exists branch_id uuid;
update public.bookings set tenant_id = (select id from public.tenants where slug='aquadrive-workspace') where tenant_id is null;
update public.bookings set branch_id = (select id from public.branches where code='MAIN' and tenant_id=bookings.tenant_id limit 1) where branch_id is null;
alter table public.bookings alter column tenant_id set not null;
alter table public.bookings add constraint bookings_branch_tenant_fk foreign key (branch_id, tenant_id) references public.branches(id, tenant_id);

create table if not exists public.tenant_services (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  description text,
  vehicle_types text[] not null default array['Sedan','SUV','Motorbike']::text[],
  price_kes integer not null check (price_kes >= 0),
  duration_minutes integer not null check (duration_minutes between 5 and 600),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (id, tenant_id),
  unique (tenant_id, name)
);

insert into public.tenant_services (tenant_id, name, description, price_kes, duration_minutes, sort_order)
select t.id, s.name, s.description, s.price_kes, s.duration_minutes, s.sort_order
from public.tenants t
cross join (values
  ('Basic Wash', 'Exterior pre-rinse, foam wash, wheel clean and streak-free dry.', 800, 25, 1),
  ('Executive Wash', 'Exterior wash, cabin vacuum, dashboard wipe-down, glass and tyre finish.', 1500, 50, 2),
  ('Full Detail', 'Deep interior and exterior refresh for cabin surfaces and vehicle finish.', 3000, 120, 3)
) as s(name, description, price_kes, duration_minutes, sort_order)
on conflict (tenant_id, name) do nothing;

create index if not exists profiles_tenant_role_idx on public.profiles(tenant_id, role);
create index if not exists bookings_tenant_created_idx on public.bookings(tenant_id, created_at desc);
create index if not exists bookings_tenant_branch_date_idx on public.bookings(tenant_id, branch_id, booking_date, booking_time);
create index if not exists bookings_tenant_status_idx on public.bookings(tenant_id, status);
create index if not exists branches_tenant_active_idx on public.branches(tenant_id, is_active);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists tenants_set_updated_at on public.tenants;
create trigger tenants_set_updated_at before update on public.tenants for each row execute function public.set_updated_at();

alter table public.tenants enable row level security;
alter table public.branches enable row level security;
alter table public.tenant_services enable row level security;
alter table public.profiles enable row level security;
alter table public.bookings enable row level security;

-- Fail closed for browser sessions until tenant claims and membership policies are explicitly configured.
-- Current Express API uses the server-only service key and must scope every query by req.user.tenant_id.
commit;
