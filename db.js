"use strict";
// Message store shared by server.js and admin.js: SQLite in DATA_DIR via
// Node's built-in node:sqlite (no npm dependencies).
//
// Rows are either visitor messages (expire after MSG_RETENTION_HOURS) or
// defaults seeded from defaults.json on a fresh database (never expire,
// removable with `node admin.js delete <id>`).

const fs = require('fs');
const path = require('path');

// node:sqlite prints an ExperimentalWarning on load in Node 22; keep the
// logs (and the admin CLI output) clean.
const emitWarning = process.emitWarning;
process.emitWarning = (w, ...rest) =>
  /SQLite/i.test(String(w && w.message || w)) ? undefined : emitWarning.call(process, w, ...rest);
const { DatabaseSync } = require('node:sqlite');
process.emitWarning = emitWarning;

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'fireworks.db');
const DEFAULTS_FILE = path.join(__dirname, 'defaults.json');
const RETENTION_HOURS = Number(process.env.MSG_RETENTION_HOURS) > 0
  ? Number(process.env.MSG_RETENTION_HOURS) : 7 * 24;
const RETENTION_MS = RETENTION_HOURS * 3600 * 1000;
const MAX_VISITOR_MESSAGES = 200;   // oldest visitor messages are dropped

function open(file = DB_FILE) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;        -- server and admin CLI use it concurrently
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS messages (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      text       TEXT    NOT NULL,
      source     TEXT    NOT NULL CHECK (source IN ('visitor', 'default')),
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  init(db, path.dirname(file));
  return db;
}

// First boot: seed defaults and import the pre-SQLite messages.json once.
function init(db, dir) {
  const has = key => db.prepare('SELECT 1 FROM meta WHERE key = ?').get(key);
  const mark = key => db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)')
    .run(key, String(Date.now()));

  if (!has('seeded')) {
    const empty = !db.prepare('SELECT 1 FROM messages LIMIT 1').get();
    if (empty) {
      const insert = db.prepare("INSERT INTO messages (text, source, created_at) VALUES (?, 'default', ?)");
      const now = Date.now();
      for (const text of JSON.parse(fs.readFileSync(DEFAULTS_FILE, 'utf8'))) insert.run(text, now);
    }
    mark('seeded');
  }

  const legacy = path.join(dir, 'messages.json');
  if (!has('legacy_json_imported') && fs.existsSync(legacy)) {
    try {
      const insert = db.prepare("INSERT INTO messages (text, source, created_at) VALUES (?, 'visitor', ?)");
      for (const m of JSON.parse(fs.readFileSync(legacy, 'utf8'))) {
        if (m && typeof m.text === 'string') insert.run(m.text, Number(m.ts) || Date.now());
      }
      fs.renameSync(legacy, legacy + '.imported');
    } catch (e) {
      console.error('Could not import', legacy, e.message);
    }
    mark('legacy_json_imported');
  }
}

const expiresAt = row => row.source === 'visitor' ? row.created_at + RETENTION_MS : null;

// Messages the signs may show right now (expired visitor rows are hidden
// even before the purge timer removes them).
function listActive(db, now = Date.now()) {
  return db.prepare(`SELECT id, text, source FROM messages
    WHERE source = 'default' OR created_at >= ? ORDER BY id`).all(now - RETENTION_MS);
}

function listAll(db) {
  return db.prepare('SELECT id, text, source, created_at FROM messages ORDER BY id').all()
    .map(row => ({ ...row, expires_at: expiresAt(row) }));
}

function addVisitor(db, text, now = Date.now()) {
  const { lastInsertRowid } = db.prepare(
    "INSERT INTO messages (text, source, created_at) VALUES (?, 'visitor', ?)").run(text, now);
  db.prepare(`DELETE FROM messages WHERE source = 'visitor' AND id NOT IN (
    SELECT id FROM messages WHERE source = 'visitor' ORDER BY id DESC LIMIT ?)`)
    .run(MAX_VISITOR_MESSAGES);
  return { id: Number(lastInsertRowid), text, source: 'visitor' };
}

function addDefault(db, text) {
  const { lastInsertRowid } = db.prepare(
    "INSERT INTO messages (text, source, created_at) VALUES (?, 'default', ?)").run(text, Date.now());
  return Number(lastInsertRowid);
}

function recentVisitorTexts(db, n = 20) {
  return db.prepare("SELECT text FROM messages WHERE source = 'visitor' ORDER BY id DESC LIMIT ?")
    .all(n).map(r => r.text);
}

function remove(db, id) {
  return Number(db.prepare('DELETE FROM messages WHERE id = ?').run(id).changes) > 0;
}

function purgeExpired(db, now = Date.now()) {
  return Number(db.prepare("DELETE FROM messages WHERE source = 'visitor' AND created_at < ?")
    .run(now - RETENTION_MS).changes);
}

module.exports = { open, listActive, listAll, addVisitor, addDefault, recentVisitorTexts,
  remove, purgeExpired, DB_FILE, RETENTION_HOURS };
