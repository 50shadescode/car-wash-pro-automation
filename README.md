# CarWash Pro

A MERN application for customer wash bookings, staff queue management, administrator oversight and a simulated licence-plate check-in workflow.

## Current capabilities

- Public multi-step booking form for customer, vehicle, service and appointment details.
- Server-side service pricing and input validation (KES 800 / 1,500 / 3,000).
- Staff and administrator sign-in using bcrypt password hashes and JWT sessions.
- Role-protected staff queue, CCTV plate check-in, booking status updates and admin booking management.
- Booking lifecycle: pending → arrived → in-progress → completed; pending/arrived bookings may also be cancelled.
- Admin dashboard totals are based on saved booking records.
- CI workflow checks backend JavaScript syntax and builds the frontend.

## Important limitations

- CCTV is a manual plate-entry simulator, not a live camera or production automatic number-plate recognition integration.
- M-Pesa is **not integrated**. A booking is saved with payment status pending; the interface must not be treated as proof of payment.
- Dashboard refresh uses polling, not WebSockets.
- The system has not yet been security-reviewed or tested against a production MongoDB deployment. Do not use real customer data until deployment hardening and end-to-end tests are complete.

## Stack

- Client: React 19, Vite, React Router, Axios, Tailwind CSS 4, Lucide.
- Server: Node.js, Express 5, MongoDB/Mongoose, JWT, bcryptjs.

## Local setup

Requirements: Node.js 22+, npm, and a MongoDB database.

1. Clone the repository and install dependencies:

```bash
git clone https://github.com/50shadescode/car-wash-pro-automation.git
cd car-wash-pro-automation
cd server && npm ci
cd ../client && npm ci
```

2. Create `server/.env` from `server/.env.example`. Set:
   - `MONGO_URI`: your MongoDB connection string.
   - `JWT_SECRET`: a long, unique random secret.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: unique administrator credentials (password must be at least 10 characters).
   - `CLIENT_ORIGIN`: frontend origin, normally `http://localhost:5173`.

3. Create the first administrator:

```bash
cd server
node seedAdmin.js
```

4. Start the API and frontend in separate terminals:

```bash
# Terminal 1
cd server && npm run dev

# Terminal 2
cd client && npm run dev
```

Open `http://localhost:5173`. API health is available at `http://localhost:5000/api/health`.

## Main API routes

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Staff/admin login |
| GET | `/api/auth/me` | Authenticated | Current account |
| GET | `/api/auth/users` | Admin | List users |
| POST | `/api/bookings` | Public | Create customer booking |
| GET | `/api/bookings` | Staff/admin | List bookings |
| GET | `/api/bookings/scan/:plate` | Staff/admin | Simulated plate check-in |
| PUT | `/api/bookings/:id` | Staff/admin | Validated status transition |
| DELETE | `/api/bookings/:id` | Admin | Delete booking |

## Security notes

- Never commit `.env`, database credentials, JWT secrets, or customer data.
- Change all credentials used during local development before deployment.
- The initial admin is created only from environment variables; no default password is embedded in the code.
- Public staff registration is intentionally not exposed in the UI. If enabled later, add an invitation/admin approval flow.
- Configure `CLIENT_ORIGIN` to the exact deployed frontend origin; do not leave permissive CORS in production.
- Use HTTPS, managed secrets, backups, monitoring and a shared rate-limit store before scaling beyond a single API instance.

## Development workflow

Work on feature branches and open pull requests into `main`. CI runs backend syntax checks and a frontend production build. Before production, add automated API integration tests, browser end-to-end tests, payment provider verification and a real camera/LPR integration.
