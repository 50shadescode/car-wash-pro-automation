-- CarWash Pro: Supabase PostgreSQL schema
-- Apply this migration in the Supabase SQL Editor before starting the API.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  role text not null default 'staff' check (role in ('admin', 'staff')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 100),
  email text not null,
  phone text not null,
  vehicle_type text not null check (vehicle_type in ('Sedan', 'SUV', 'Motorbike')),
  license_plate text not null,
  service text not null check (service in ('Basic Wash', 'Executive Wash', 'Full Detail')),
  booking_date date not null,
  booking_time text not null,
  status text not null default 'pending'
    check (status in ('pending', 'arrived', 'in-progress', 'completed', 'cancelled')),
  total_price integer not null check (total_price >= 0),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_created_at_idx on public.bookings (created_at desc);
create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists bookings_plate_date_time_idx on public.bookings (license_plate, booking_date, booking_time);
create index if not exists bookings_payment_status_idx on public.bookings (payment_status);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at before update on public.bookings
for each row execute function public.set_updated_at();

-- All application data is accessed through the Express API using the service-role key.
-- RLS remains enabled so browser clients cannot read or mutate tables directly.
alter table public.profiles enable row level security;
alter table public.bookings enable row level security;
