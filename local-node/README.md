# AquaDrive Local Node (LAN server)

This is the first local Windows/LAN foundation. One Windows PC hosts the local API and SQLite database; staff computers, tablets and the camera edge adapter communicate with it over the car wash LAN.

## Requirements

- Windows 10/11 (64-bit)
- Node.js 22.12+
- A dedicated PC with reliable disk storage and scheduled backups

## Setup

```powershell
cd local-node
npm install
$env:AQUADRIVE_LOCAL_API_KEY = [guid]::NewGuid().ToString() + [guid]::NewGuid().ToString()
$env:AQUADRIVE_DATA_DIR = "C:\AquaDrive\data"
npm start
```

Keep the API key private. Configure Windows Defender Firewall to allow inbound TCP 4317 only on the trusted Private network profile and only from the car wash LAN. Do not expose this service directly to the public internet.

The API listens on `0.0.0.0:4317` by default. Other LAN clients use the server PC's reserved DHCP address, for example `http://192.168.1.20:4317`.

## API

Health check (no key):

- `GET /health`

All other endpoints require `x-aquadrive-local-key`:

- `POST /api/vehicle-visits`
- `GET /api/vehicle-visits?limit=100`
- `GET /api/sync/status`

Example arrival:

```json
{
  "eventId": "camera-front-20261229-000001",
  "branchId": "branch-id-from-cloud-setup",
  "cameraId": "front-gate",
  "plate": "KDA 123A",
  "plateConfidence": 0.96,
  "vehicleClass": "suv",
  "source": "camera",
  "entryDetectedAt": "2026-12-29T08:30:00+03:00"
}
```

A stable `eventId` (minimum 12 characters) is required. A local transaction writes the visit, audit event and durable sync-outbox row together. Replaying the same `eventId` is idempotent. Database triggers reject deletion of visits and mutation/deletion of local audit events.

## Current limitations — not production-ready yet

- This is a local persistence/API foundation, not the complete offline Windows application or installer.
- The cloud sync worker and authenticated cloud ingestion endpoint are not implemented yet. Outbox rows are retained locally and visible in sync status; they are not yet uploaded.
- User/device enrollment, per-user LAN authorization, HTTPS on the LAN, database encryption, backup/restore automation and Windows service installation remain to be implemented.
- No RTSP/ONVIF camera connector or Kenyan ANPR/classification model is bundled here.
- Branch IDs must currently be provisioned from the cloud workspace.
- Run integration and recovery tests before using this with live customer or financial data.

Do not treat a local visit as a paid booking. Pricing, job assignment, release control and payment records are separate later phases.
