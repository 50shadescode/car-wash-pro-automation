# AquaDrive operational platform build plan

## Product objective

AquaDrive is a Kenyan car-wash operating platform that records every vehicle visit independently of employee actions, controls wash jobs and payments, preserves a trustworthy audit trail, and gives owners remote visibility. Amounts are stored and displayed in Kenyan shillings (KES).

## Agreed product rules

- A camera or trusted edge agent can create an arrival event without an employee account or prior booking.
- A vehicle detection is not automatically a new visit. Repeated frames/detections must be grouped into one visit; every visit remains independently traceable.
- A visit can match a booking, be recorded as a walk-in, or remain under review when recognition confidence is low.
- Vehicle class and plate recognition are probabilistic inputs. Staff must be able to correct them through an audited correction, never by overwriting the original evidence.
- Pricing is resolved from the tenant's active service and vehicle class. The charged amount is snapshotted on the job/visit so later catalogue changes do not rewrite history.
- Employees cannot hard-delete visits, jobs, payments or audit events. Corrections use voids, reversals and reasoned adjustments.
- Cash and M-Pesa are separate payment methods. M-Pesa references must be unique and callback processing idempotent.
- Offline writes receive globally unique event IDs and sync through a durable outbox. Cloud sync must be idempotent and preserve original event time and device identity.
- Tenant and branch boundaries apply to all local and cloud operations.

## Implementation phases

1. **Vehicle event and audit foundation** — independent visit ledger, camera event IDs, audit trail, block hard deletion of bookings. (This branch.)
2. **Camera/AI edge integration** — RTSP/ONVIF adapter, configurable camera profiles, Kenyan plate OCR, vehicle-class inference, confidence review and duplicate-frame grouping.
3. **Offline Windows node** — local API and SQLite store, durable outbox, retry/backoff, conflict policy, Windows service/installer and local-network clients.
4. **Employee and job lifecycle** — staff identities, explicit assignment, work start/finish, quality checks and owner-authorized release.
5. **Pricing and payments** — vehicle/service price matrix, price snapshots, cash receipts, Daraja STK Push/callback verification and reconciliation.
6. **Loss prevention and reporting** — unregistered-vehicle alerts, immutable action history, expenses, daily/weekly/monthly sales and profit reports.
7. **Owner command and production hardening** — remote dashboards, alerts, monitoring, backups, security, integration and recovery tests.

## Architecture direction

Keep Supabase/PostgreSQL as the cloud system of record and the existing React/Express application as the cloud web platform. Add an on-premise Windows node with SQLite and a durable outbox in phase 3. A camera edge agent should communicate with that local node over a documented authenticated API; the local node synchronizes signed/identified events to the cloud. Do not expose camera RTSP credentials or service-role secrets to browsers.

## Confirmed offline deployment topology

**One Windows PC is the local server; employee computers/tablets and the camera edge adapter connect over the car wash LAN.** The server hosts the local API, SQLite database and durable outbox. Client devices use the server's reserved LAN address. The server later synchronizes events to Supabase when internet connectivity returns.

The first local-node scaffold is in `local-node/`. It includes SQLite persistence, an authenticated LAN API, stable event-ID idempotency, a durable sync outbox and append-only local audit records. Cloud synchronization, user/device enrollment, Windows service installation and secure LAN TLS remain subsequent work.

## Phase 1 database changes

Migration `202612270006_vehicle_event_audit_foundation.sql` introduces:
- `vehicle_visits`: one independent visit record, with source, vehicle class, plate, camera/booking links and entry/release lifecycle.
- `audit_events`: append-only tenant event history.
- Database protection that rejects audit-event mutation and booking hard deletion.
- Booking insert/update audit capture.

The migration is not applied to any Supabase project by this repository change. Run it only after reviewing and backing up the target database.
