# AquaDrive

AquaDrive is a multi-tenant car wash operations platform. It brings customer bookings, vehicle check-in, wash-bay queues, staff accounts and owner reporting into a dedicated workspace for each car wash business.

## Product scope

- Customer booking flow for a selected AquaDrive workspace.
- Workspace owner onboarding: create a business account, isolated tenant, main branch and starter service catalogue.
- Staff and owner authentication through Supabase Auth.
- Tenant-scoped staff, booking queues, plate check-in, status transitions and booking deletion.
- Per-workspace wash service prices stored in PostgreSQL and validated by the API.
- Owner dashboard reports only the bookings returned for the signed-in workspace.
- AquaDrive landing page, brand mark, responsive navigation and reduced-motion-aware transitions.

## Stack

- Frontend: React 19, Vite, React Router, Axios, Tailwind CSS 4, Lucide.
- API: Node.js 22+, Express 5.
- Data and identity: Supabase PostgreSQL + Supabase Auth.
- API database access: Supabase REST API from the Express server.

## Local setup

1. Create or use the Supabase project configured for this deployment.
2. Run the SQL migrations in order:
   - `supabase/migrations/202612270001_initial_schema.sql`
   - `supabase/migrations/202612270002_aquadrive_multitenant.sql`
3. Copy `server/.env.example` to `server/.env` and provide:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `CLIENT_ORIGIN`
   - Optional `DEFAULT_TENANT_SLUG` for a preselected public booking page.
4. Keep the service-role key exclusively in server-side secrets. Never prefix it with `VITE_`, expose it to the browser, or commit it.
5. Install and run the API:

```bash
cd server
npm ci
npm run dev
```

6. In a second terminal, install and run the client:

```bash
cd client
npm ci
npm run dev
```

Open `http://localhost:5173`. API health is at `http://localhost:5000/api/health`.

## Create a workspace

Use **Create your workspace** from the landing page or submit `POST /api/auth/workspaces` with:

```json
{
  "name": "Example Car Wash",
  "ownerName": "Business Owner",
  "email": "owner@example.com",
  "phone": "+254700000000",
  "password": "use-a-unique-password"
}
```

The API creates a Supabase Auth user, tenant, main branch, default wash service catalogue and owner profile. It returns a session and the new workspace slug. The public booking page should use `/customer?tenant=<workspace-slug>`.

To provision an additional staff account, set `STAFF_NAME`, `STAFF_EMAIL`, `STAFF_PASSWORD` and `DEFAULT_TENANT_SLUG` in the server environment, then run `node createStaff.js` from the server directory.

## Tenant architecture

- `tenants` is the business boundary.
- `branches` belongs to one tenant; a composite foreign key prevents a booking branch from belonging to another tenant.
- `profiles` is a Supabase Auth identity linked to one tenant and a workspace role (`owner`, `admin`, `staff`).
- `tenant_services` stores a tenant's active service names, prices and durations.
- `bookings` carries both `tenant_id` and `branch_id`.
- Indexes support tenant-first filtering for role lookup, booking recency, branch schedules and queue status.
- The Express authentication middleware verifies the Supabase access token and loads the profile's tenant membership.
- Every protected booking read, check-in, update and delete includes the authenticated tenant ID in the database filter. Public booking resolves the requested active tenant slug before creating a record.

**Security note:** the API uses the Supabase service-role key server-side, which bypasses Row Level Security. Tenant isolation therefore depends on the server's mandatory tenant filters and authorization checks. Do not add an unscoped service-role query. RLS remains enabled and browser clients must not be given service-role credentials. Before production, add tenant-claim-aware RLS policies and automated cross-tenant isolation tests.

## Booking lifecycle

`pending → arrived → in-progress → completed`

Pending or arrived bookings may be cancelled. Completed and cancelled bookings are terminal. Payment status remains pending unless a trusted payment integration confirms settlement; AquaDrive does not claim that a booking is paid just because a wash is completed.

## Current limitations

- M-Pesa payment collection and callback verification are not implemented.
- CCTV check-in is a manual licence-plate workflow, not live camera capture or automatic number-plate recognition.
- Staff dashboard refresh currently polls the API; Supabase Realtime subscriptions are not yet enabled.
- The starter service catalogue is configurable per tenant in the database, but a full owner-facing service editor and branch management screens remain to be built.
- The owner dashboard currently reports booking data; subscription billing, invoices, audit trails, branch-level analytics and SaaS platform administration are future modules.
- Existing records are assigned to a single AquaDrive Workspace by the multitenant migration. Review that tenant assignment before opening the system to new businesses.
- No live production Supabase connection can be confirmed from GitHub source inspection alone. Run both migrations and verify the API health endpoint and a full signup/booking/staff workflow against the target Supabase project.

## CI

GitHub Actions currently checks backend syntax and builds the Vite client. Add integration tests against a disposable Supabase project, browser end-to-end tests, dependency scanning and deployment checks before production.
