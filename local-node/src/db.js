const Database = require('better-sqlite3');
const path = require('node:path');
const fs = require('node:fs');

const dataDir = process.env.AQUADRIVE_DATA_DIR || path.resolve(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, 'aquadrive-local.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

db.exec(`
  CREATE TABLE IF NOT EXISTS local_vehicle_visits (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL UNIQUE,
    branch_id TEXT NOT NULL,
    camera_id TEXT,
    booking_id TEXT,
    plate TEXT,
    vehicle_class TEXT NOT NULL DEFAULT 'unknown'
      CHECK (vehicle_class IN ('saloon','suv','pickup','van','motorbike','truck','other','unknown')),
    plate_confidence REAL CHECK (plate_confidence IS NULL OR (plate_confidence >= 0 AND plate_confidence <= 1)),
    entry_detected_at TEXT NOT NULL,
    source TEXT NOT NULL CHECK (source IN ('camera','manual','booking')),
    status TEXT NOT NULL DEFAULT 'inside' CHECK (status IN ('inside','released','needs_review','voided')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sync_outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id TEXT NOT NULL UNIQUE,
    event_type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    synced_at TEXT,
    last_error TEXT
  );

  CREATE TABLE IF NOT EXISTS local_audit_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id TEXT NOT NULL UNIQUE,
    actor_id TEXT,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    reason TEXT,
    payload_json TEXT NOT NULL,
    occurred_at TEXT NOT NULL
  );

  CREATE TRIGGER IF NOT EXISTS local_audit_no_update
  BEFORE UPDATE ON local_audit_events BEGIN
    SELECT RAISE(ABORT, 'Audit events are append-only');
  END;
  CREATE TRIGGER IF NOT EXISTS local_audit_no_delete
  BEFORE DELETE ON local_audit_events BEGIN
    SELECT RAISE(ABORT, 'Audit events are append-only');
  END;
  CREATE TRIGGER IF NOT EXISTS local_visits_no_delete
  BEFORE DELETE ON local_vehicle_visits BEGIN
    SELECT RAISE(ABORT, 'Vehicle visits cannot be deleted');
  END;
`);

const insertVisit = db.prepare(`
  INSERT INTO local_vehicle_visits
  (id,event_id,branch_id,camera_id,booking_id,plate,vehicle_class,plate_confidence,entry_detected_at,source,status)
  VALUES (@id,@event_id,@branch_id,@camera_id,@booking_id,@plate,@vehicle_class,@plate_confidence,@entry_detected_at,@source,@status)
  ON CONFLICT(event_id) DO NOTHING
`);
const insertOutbox = db.prepare(`
  INSERT INTO sync_outbox(event_id,event_type,payload_json)
  VALUES (@event_id,'vehicle.visit.created',@payload_json)
  ON CONFLICT(event_id) DO NOTHING
`);
const insertAudit = db.prepare(`
  INSERT INTO local_audit_events(event_id,actor_id,action,entity_type,entity_id,reason,payload_json,occurred_at)
  VALUES (@event_id,@actor_id,@action,@entity_type,@entity_id,@reason,@payload_json,@occurred_at)
  ON CONFLICT(event_id) DO NOTHING
`);
const createVisit = db.transaction((visit, actorId) => {
  const result = insertVisit.run(visit);
  if (result.changes) {
    const payload = JSON.stringify(visit);
    insertOutbox.run({ event_id: visit.event_id, payload_json: payload });
    insertAudit.run({
      event_id: visit.event_id, actor_id: actorId || null, action: 'vehicle.visit.created',
      entity_type: 'vehicle_visit', entity_id: visit.id, reason: null,
      payload_json: payload, occurred_at: visit.entry_detected_at
    });
  }
  return { created: result.changes === 1, visit: db.prepare('SELECT * FROM local_vehicle_visits WHERE event_id=?').get(visit.event_id) };
});

module.exports = { db, createVisit };
