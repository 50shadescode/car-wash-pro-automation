-- Public AquaDrive car-wash discovery and map coordinates.
begin;
alter table public.tenants add column if not exists public_listing boolean not null default true;
alter table public.branches add column if not exists city text;
alter table public.branches add column if not exists latitude double precision;
alter table public.branches add column if not exists longitude double precision;
alter table public.branches add constraint branches_latitude_range check(latitude is null or latitude between -90 and 90);
alter table public.branches add constraint branches_longitude_range check(longitude is null or longitude between -180 and 180);
create index if not exists branches_public_location_idx on public.branches(city,latitude,longitude) where is_active=true;
create index if not exists tenants_public_directory_idx on public.tenants(subscription_status,public_listing) where deleted_at is null;
comment on column public.tenants.public_listing is 'Whether this active car wash is discoverable in the public AquaDrive customer directory.';
comment on column public.branches.latitude is 'Latitude entered by the car wash owner or platform administrator for map and nearby search.';
comment on column public.branches.longitude is 'Longitude entered by the car wash owner or platform administrator for map and nearby search.';
commit;
