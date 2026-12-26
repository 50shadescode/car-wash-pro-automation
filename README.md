# CarWash Pro

A React + Express application for customer wash bookings, staff queue management, administrator oversight and a simulated licence-plate check-in workflow. Supabase provides PostgreSQL storage and managed staff authentication.

## Current capabilities

- Public multi-step booking form for customer, vehicle, service and appointment details.
- Server-side service pricing and validation (KES 800 / 1,500 / 3,000).
- Supabase Auth for staff/admin login and refreshable sessions.
- PostgreSQL profiles and booking records hosted by Supabase.
- Role-protected staff queue, manual CCTV plate check-in, booking status updates and admin booking management.
- Booking lifecycle: pending → arrived → in-progress → completed; pending/arrived bookings may also be cancelled.
- Admin revenue counts only records marked paid; payment integration is not yet active.
- CI checks backend syntax and creates a frontend production build.

## Technology

- Client: React 19, Vite, React Router, Axios, Tailwind CSS 4, Lucide.
- API: Node.js 22+, Express 5.
- Database: Supabase PostgreSQL.
- Authentication: Supabase Auth.
- Database access: Supabase REST API through the Express server.

MongoDB, Mongoose, application-managed password hashes and custom JWT signing have been removed.

## Supabase setup

1. Create a Supabase project.
2. Open **SQL Editor** and run the complete migration in `supabase/migrations/202612270001_initial_schema.sql`.
3. In **Project Settings → API**, copy the Project URL, anon/public key and service-role key.
4. Create `server/.env` from `server/.env.example` and set:
   - `SUPABASE_URL`: your project URL.
   - `SUPABASE_ANON_KEY`: your project's anon/public key.
   - `SUPABASE_SERVICE_ROLE_KEY`: your project's service-role key. Keep this secret on the server only; never put it in frontend variables or commit it.
   - `CLIENT_ORIGIN`: the exact frontend origin, normally `http://localhost:5173`.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: the first administrator's credentials (minimum 10 characters).
5. Create the first administrator from the server folder:

```bash
cd server
npm ci
node seedAdmin.js
```

6. To create a staff account, set `STAFF_NAME`, `STAFF_EMAIL` and `STAFF_PASSWORD` in `server/.env`, then run:

```bash
node createStaff.js
```

7. Start the API and frontend in separate terminals:

```bash
# Terminal 1
cd server && npm run dev

# Terminal 2
cd client && npm ci && npm run dev
```

Open `http://localhost:5173`. API health is available at `http://localhost:5000/api/health`.

## Security model

- Browser traffic goes through the Express API. The service-role key is only used by the server.
- Row Level Security is enabled on `profiles` and `bookings`; there are no public table policies. The Express API performs role checks before privileged operations.
- Supabase Auth verifies credentials and issues access/refresh tokens. The client refreshes sessions when an access token expires.
- Staff/admin profiles are separate from Supabase's managed `auth.users` records. The profile role is checked on each protected API request.
- Never commit `.env`, service-role keys, customer data or production credentials.
- Use HTTPS, backups, monitoring and production-grade rate limiting before launch.

## Main API routes

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Supabase staff/admin login |
| POST | `/api/auth/refresh` | Public | Refresh Supabase session |
| GET | `/api/auth/me` | Authenticated | Current staff profile |
| GET | `/api/auth/users` | Admin | List staff profiles |
| POST | `/api/auth/register` | Admin | Create a staff account |
| POST | `/api/bookings` | Public | Create customer booking |
| GET | `/api/bookings` | Staff/admin | List bookings |
| GET | `/api/bookings/scan/:plate` | Staff/admin | Simulated plate check-in |
| PUT | `/api/bookings/:id` | Staff/admin | Validated status transition |
| DELETE | `/api/bookings/:id` | Admin | Delete booking |

## Important limitations / migration notes

- The Supabase migration creates a new schema; it does not automatically transfer any existing MongoDB records. Export and import existing records separately if the old MongoDB database contains bookings or staff accounts you need to retain.
- Existing MongoDB passwords cannot be copied as usable Supabase Auth passwords. Staff/admin accounts must be recreated or users must complete a secure password-reset/invitation flow.
- CCTV remains a manual plate-entry simulator, not a live camera or automatic number-plate recognition integration.
- M-Pesa is not integrated. New bookings remain payment pending; the interface must not be treated as proof of payment.
- Dashboard refresh uses polling, not realtime subscriptions.
- CI is not a substitute for testing against your own Supabase project. Verify login, roles, bookings, updates, deletion and session refresh before production.

## Development workflow

Work on feature branches and open pull requests into `main`. CI runs backend syntax checks and a frontend production build. Add automated API integration tests, browser end-to-end tests, payment provider verification and a real camera/LPR integration before production.
