const express = require('express');
const helmet = require('helmet');
const crypto = require('node:crypto');
const { db, createVisit } = require('./db');

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '64kb' }));

const apiKey = process.env.AQUADRIVE_LOCAL_API_KEY;
if (!apiKey || apiKey.length < 32) {
  throw new Error('Set AQUADRIVE_LOCAL_API_KEY to a random secret of at least 32 characters.');
}
const safeEqual = (a, b) => {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};
const requireLocalKey = (req, res, next) => {
  if (!safeEqual(req.get('x-aquadrive-local-key'), apiKey)) {
    return res.status(401).json({ error: 'Local node authentication failed.' });
  }
  next();
};

app.get('/health', (_req, res) => res.json({ ok: true, service: 'aquadrive-local-node', storage: 'sqlite' }));
app.use('/api', requireLocalKey);

app.post('/api/vehicle-visits', (req, res) => {
  const body = req.body || {};
  const allowedClasses = ['saloon','suv','pickup','van','motorbike','truck','other','unknown'];
  const source = body.source || 'manual';
  const plate = typeof body.plate === 'string' ? body.plate.toUpperCase().replace(/\\s+/g, ' ').trim() : null;
  const capturedAt = body.entryDetectedAt && !Number.isNaN(Date.parse(body.entryDetectedAt))
    ? new Date(body.entryDetectedAt).toISOString() : new Date().toISOString();

  if (typeof body.eventId !== 'string' || body.eventId.trim().length < 12) return res.status(400).json({ error: 'A stable eventId of at least 12 characters is required for safe retries.' });
  if (typeof body.branchId !== 'string' || !body.branchId.trim()) return res.status(400).json({ error: 'branchId is required.' });
  if (!['camera','manual','booking'].includes(source)) return res.status(400).json({ error: 'Invalid source.' });
  if (body.vehicleClass && !allowedClasses.includes(body.vehicleClass)) return res.status(400).json({ error: 'Invalid vehicleClass.' });
  if (body.plateConfidence != null && (!Number.isFinite(Number(body.plateConfidence)) || Number(body.plateConfidence) < 0 || Number(body.plateConfidence) > 1)) return res.status(400).json({ error: 'plateConfidence must be between 0 and 1.' });

  const visit = {
    id: crypto.randomUUID(),
    event_id: body.eventId.trim(),
    branch_id: body.branchId.trim(),
    camera_id: body.cameraId || null,
    booking_id: body.bookingId || null,
    plate,
    vehicle_class: body.vehicleClass || 'unknown',
    plate_confidence: body.plateConfidence == null ? null : Number(body.plateConfidence),
    entry_detected_at: capturedAt,
    source,
    status: body.status === 'needs_review' ? 'needs_review' : 'inside'
  };

  try {
    const result = createVisit(visit, body.actorId);
    return res.status(result.created ? 201 : 200).json({ created: result.created, visit: result.visit });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Event ID already exists.' });
    console.error('Local visit write failed:', error.message);
    return res.status(500).json({ error: 'Could not persist vehicle visit locally.' });
  }
});

app.get('/api/vehicle-visits', (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
  const rows = db.prepare('SELECT * FROM local_vehicle_visits ORDER BY entry_detected_at DESC LIMIT ?').all(limit);
  res.json(rows);
});

app.get('/api/sync/status', (_req, res) => {
  const pending = db.prepare('SELECT COUNT(*) AS count FROM sync_outbox WHERE synced_at IS NULL').get().count;
  const synced = db.prepare('SELECT COUNT(*) AS count FROM sync_outbox WHERE synced_at IS NOT NULL').get().count;
  res.json({ pending, synced, mode: 'durable-outbox-ready' });
});

const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT) || 4317;
app.listen(port, host, () => console.log(`AquaDrive local node listening on http://${host}:${port}`));
