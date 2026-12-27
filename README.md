# AquaDrive

AquaDrive is a multi-tenant SaaS platform for car wash businesses. **Each car wash is one tenant.** AquaDrive platform administrators manage the registered car washes and their subscriptions; each car wash owner manages only their own team, branches, bookings and wash operations.

## Subscription packages

There are exactly two subscription packages, charged monthly:

| Package | Monthly price | Entitlements |
|---|---:|---|
| Standard | KSh 1,500 | Dedicated workspace, customer bookings, vehicle check-in, wash queue, staff accounts and operating reports |
| Professional | KSh 2,500 | Everything in Standard plus CCTV capture entitlement |

The Professional package is the only package that includes CCTV capture. The platform administrator assigns or changes a car wash's package. A new registration is created as `pending_payment`; platform staff must verify payment and activate the subscription before the car wash can use protected operational APIs. The current activation action is administrative, not a verified payment callback.

## Roles and boundaries

- `platform_admin`: AquaDrive operator. Has no tenant ID. Can list all car washes, assign either package, activate/suspend subscriptions and archive a business.
- `owner`: business owner, attached to exactly one car wash tenant.
- `admin`: manager inside one car wash tenant.
- `staff`: employee inside one car wash tenant.

A car wash tenant is the data boundary. Branches, profiles, tenant services, bookings and subscription history reference that tenant. Tenant API operations use the authenticated profile's tenant ID. Platform APIs are restricted to the `platform_admin` role.

Archiving a car wash is a soft-delete operation. It prevents normal access while retaining operational records for audit and recovery. It does not hard-delete customer or financial history.

## Stack

- Frontend: React 19, Vite, React Router, Axios, Tailwind CSS 4 and Lucide.
- API: Node.js 22+, Express 5.
- Identity and database: Supabase Auth and PostgreSQL.
- API database access: Supabase REST API from the Express server.

## Supabase setup

Apply migrations in order:

1. `supabase/migrations/202612270001_initial_schema.sql`
2. `supabase/migrations/202612270002_aquadrive_multitenant.sql`
3. `supabase/migrations/202612270003_aquadrive_platform_subscriptions.sql`\n4. `supabase/migrations/202612270004_public_car_wash_discovery.sql`
5. `supabase/migrations/202612270005_ai_cctv_smart_checkin.sql`

Set these values in the backend runtime environment (not in browser-exposed Vite variables):

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `CLIENT_ORIGIN`
- Optional `PORT`

Keep the service-role key exclusively on the server. Never commit it or expose it to the browser.

## Bootstrap the AquaDrive platform administrator

Set `PLATFORM_ADMIN_NAME`, `PLATFORM_ADMIN_EMAIL` and a unique `PLATFORM_ADMIN_PASSWORD` (at least 14 characters) in `server/.env`, then run:

```bash
cd server
npm ci
node createPlatformAdmin.js
```

This creates a Supabase Auth user and a `platform_admin` profile with `tenant_id = null`. Use a dedicated email; do not promote a car wash owner's account.

## Run locally

Backend:

```bash
cd server
npm ci
npm run dev
```

Frontend in another terminal:

```bash
cd client
npm ci
npm run dev
```

Open `http://localhost:5173`. API health is `http://localhost:5000/api/health`.

## Register a car wash

From the AquaDrive landing page, select **Get started**, enter the car wash and owner details, then select Standard or Professional. The API creates:

- Supabase Auth owner identity and tenant-linked owner profile.
- A tenant record with a unique booking slug and selected package.
- A main branch.
- A starter wash-service catalogue.
- A pending subscription record (the platform administrator must activate after payment verification).

After activation, the business team signs in, configures its branch location and service catalogue, and becomes discoverable at `/discover`. Customers can search by car wash name, town or neighbourhood, allow browser location to find nearby businesses, compare actual service prices, view the selected branch on an OpenStreetMap map, open Google Maps directions and book directly through `/customer?tenant=<workspace-slug>`.\n\nCar wash owners and managers can save the main branch address, town, latitude and longitude in the Admin Command Center. Use the device location button or enter the map coordinates manually. The directory lists active subscriptions with an active branch and at least one active service. Location-aware search sorts by distance and applies the selected radius when coordinates are available. Businesses without coordinates remain searchable by name or town but cannot show a precise map pin.

## Public customer discovery\n\n- `GET /api/discovery/car-washes?q=<name-or-area>&lat=<latitude>&lng=<longitude>&radius=25` — public directory, actual active services, starting price and nearest branch distance.\n- `GET /api/bookings/services?tenant=<workspace-slug>` — the selected car wash's active service menu and main branch location.\n- `GET /api/discovery/my-branch` — authenticated owner/manager branch location.\n- `PATCH /api/discovery/my-branch` — authenticated owner/manager update of address, city, latitude and longitude.\n- Browser location is requested only after the customer taps **Use my location**. The map uses OpenStreetMap tiles and Google Maps directions links; no Google Maps API key is required.\n\n## Platform administration API

All endpoints below require a valid platform administrator access token:

- `GET /api/platform/overview` — car wash directory, package catalog and subscription summary.
- `PATCH /api/platform/car-washes/:id/package` with `{"packageCode":"standard"}` or `{"packageCode":"professional"}`.
- `PATCH /api/platform/car-washes/:id/status` with `{"status":"active"}`, `{"status":"suspended"}`, `{"status":"past_due"}` or `{"status":"cancelled"}`.
- `POST /api/platform/car-washes/:id/archive` with `{"confirmName":"Exact Car Wash Name"}`.

The catalog is constrained to two package codes and prices in the database. The Professional plan sets `cctv_capture_enabled=true`; Standard sets it false. The frontend checks this entitlement before showing the CCTV capture workspace.

## Tenant operations

- `profiles` maps each Supabase Auth identity to a tenant and role.
- `branches` stores locations within a car wash.
- `tenant_services` stores a tenant's active wash names, prices and durations.
- `bookings` carries tenant and branch IDs.
- Booking listing, check-in, updates and deletion are filtered by the authenticated tenant.
- Public booking resolves an active tenant slug and uses that tenant's configured service price.
- Protected tenant requests verify the subscription is active. Pending, suspended and cancelled businesses cannot use the protected operational API.

## CCTV smart check-in API

The Professional-only owner workspace is available at `/simulator` (also linked as **Check-in**). Apply migration `202612270005_ai_cctv_smart_checkin.sql` before using it.

- `GET /api/cctv/overview` — tenant-scoped cameras, recent detections, pending walk-in intakes and active services.
- `POST /api/cctv/cameras` — owner/admin registers a camera; the returned device token is shown once and only its SHA-256 hash is stored.
- `PATCH /api/cctv/cameras/:id` — owner/admin enables or disables a camera.
- `POST /api/cctv/ingest/:cameraId` — camera edge agent sends `{ "plate": "KDA 123A", "confidence": 0.98, "capturedAt": "2026-12-27T08:30:00Z" }` with the `x-camera-token` header.
- `POST /api/cctv/intakes/:id/complete` — staff completes customer and wash details; AquaDrive creates an arrived booking in that tenant's wash queue.
- `POST /api/cctv/test-detection` — authenticated development-only simulation for testing the workflow without hardware.

Plate reads below 82% confidence are sent to manual review. Booking matching is restricted to the camera's tenant, branch, plate, current Nairobi date and pending status. Camera video and RTSP credentials stay on-site; the API receives plate metadata only.

## Important production gaps

- **Payment processing is not integrated.** Do not treat manual activation as payment verification. Add M-Pesa STK Push, callback signature/validation, idempotent transaction records, reconciliation and automated renewals before production billing.
- **CCTV smart check-in foundation:** Professional workspaces can register cameras, issue one-time device tokens, receive plate reads from a trusted on-premise edge agent, match same-day bookings and create provisional walk-in records for staff completion. The camera/NVR edge agent and ANPR model still need to be deployed at each site; never expose RTSP credentials or camera tokens in browser code.
- Supabase service-role calls bypass RLS. Current tenant isolation depends on API authorization and tenant filters. Add tenant-claim-aware RLS policies and automated cross-tenant isolation tests before production.
- The platform administrator dashboard supports package assignment and subscription status control. Add audit logging for every administrative change.
- Staff dashboard currently polls the API; Supabase Realtime subscriptions are not enabled.
- Verify migrations, platform admin bootstrap, signup, payment activation, tenant A/B isolation, role access and backup/restore against the target Supabase project before launch.

## Security

Never put the Supabase service-role key in `VITE_*` variables. Use HTTPS in production, secure secret storage, strong unique administrator credentials, database backups, audit trails, rate limiting and tenant isolation tests.
