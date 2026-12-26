-- AquaDrive platform administration and the two fixed subscription packages.
begin;

alter table public.profiles alter column tenant_id drop not null;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('platform_admin','owner','admin','staff'));
alter table public.profiles add constraint platform_admin_without_tenant_check
  check ((role = 'platform_admin' and tenant_id is null) or (role <> 'platform_admin' and tenant_id is not null));

create table if not exists public.subscription_packages (
  code text primary key check (code in ('standard','professional')),
  name text not null,
  monthly_price_kes integer not null check (monthly_price_kes in (1500,2500)),
  cctv_capture_enabled boolean not null,
  description text not null,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((code='standard' and monthly_price_kes=1500 and cctv_capture_enabled=false)
      or (code='professional' and monthly_price_kes=2500 and cctv_capture_enabled=true))
);

insert into public.subscription_packages(code,name,monthly_price_kes,cctv_capture_enabled,description)
values
 ('standard','Standard',1500,false,'Bookings, vehicle check-in, wash-bay queue, staff workspace and operating reports.'),
 ('professional','Professional',2500,true,'Everything in Standard plus CCTV-assisted vehicle capture.')
on conflict(code) do update set name=excluded.name, monthly_price_kes=excluded.monthly_price_kes,
 cctv_capture_enabled=excluded.cctv_capture_enabled, description=excluded.description;

alter table public.tenants drop constraint if exists tenants_subscription_status_check;
alter table public.tenants add constraint tenants_subscription_status_check check(subscription_status in ('trialing','active','past_due','cancelled','suspended','pending_payment'));
alter table public.tenants add column if not exists package_code text references public.subscription_packages(code);
alter table public.tenants add column if not exists subscription_started_at timestamptz;
alter table public.tenants add column if not exists subscription_renews_at timestamptz;
alter table public.tenants add column if not exists suspended_at timestamptz;
alter table public.tenants add column if not exists deleted_at timestamptz;
alter table public.tenants add column if not exists billing_reference text;

update public.tenants set package_code = case when plan='growth' then 'professional' else 'standard' end
where package_code is null;
alter table public.tenants alter column package_code set default 'standard';
alter table public.tenants alter column package_code set not null;

create table if not exists public.tenant_subscriptions (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete cascade,
 package_code text not null references public.subscription_packages(code),
 status text not null check(status in ('pending','active','past_due','cancelled','suspended')),
 amount_kes integer not null check(amount_kes in (1500,2500)),
 started_at timestamptz,
 current_period_start timestamptz,
 current_period_end timestamptz,
 payment_reference text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists tenant_subscriptions_tenant_created_idx on public.tenant_subscriptions(tenant_id,created_at desc);
create index if not exists tenants_status_package_idx on public.tenants(subscription_status,package_code);

insert into public.tenant_subscriptions(tenant_id,package_code,status,amount_kes,started_at,current_period_start,current_period_end)
select id,package_code,
 case when subscription_status='active' then 'active' else 'pending' end,
 case when package_code='professional' then 2500 else 1500 end,
 case when subscription_status='active' then created_at else null end,
 case when subscription_status='active' then created_at else null end,
 case when subscription_status='active' then created_at + interval '1 month' else null end
from public.tenants t
where not exists(select 1 from public.tenant_subscriptions s where s.tenant_id=t.id);

alter table public.subscription_packages enable row level security;
alter table public.tenant_subscriptions enable row level security;
-- No browser access is granted by this migration. Platform and tenant operations go through
-- the authenticated Express API; add JWT-claim-aware policies before direct client access.
commit;
