#!/usr/bin/env node
"use strict";
// Moderation CLI for the visitor messages. Runs next to the database (inside
// the container), never over the network:
//
//   docker compose exec fireworks node admin.js list
//   docker compose exec fireworks node admin.js delete 12 [13 ...]
//   docker compose exec fireworks node admin.js add-default "PIKSELIMAA.FI * ..."
//
// Changes show on the signs at the next client poll (a few seconds).

const store = require('./db');
const { validate } = require('./server');

const USAGE = `Usage:
  node admin.js list                   all messages (defaults and visitor messages)
  node admin.js delete <id> [id ...]   remove messages by ID
  node admin.js add-default "<text>"   add a permanent default message`;

const fmtTime = ms => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');

function list(db) {
  const rows = store.listAll(db);
  if (!rows.length) return console.log('No messages.');
  const now = Date.now();
  const lines = rows.map(r => [
    String(r.id),
    r.source,
    r.expires_at === null ? 'live, permanent'
      : r.expires_at > now ? `live, expires ${fmtTime(r.expires_at)}` : 'expired, purge pending',
    fmtTime(r.created_at),
    r.text,
  ]);
  const head = ['ID', 'SOURCE', 'STATUS', 'CREATED (UTC)', 'TEXT'];
  const widths = head.map((h, i) => Math.max(h.length, ...lines.map(l => i < 4 ? l[i].length : 0)));
  const fmt = cols => cols.map((c, i) => i < 4 ? c.padEnd(widths[i]) : c).join('  ');
  console.log(fmt(head));
  lines.forEach(l => console.log(fmt(l)));
  console.log(`\n${rows.length} message(s); visitor messages expire after ${store.RETENTION_HOURS} h.`);
}

function main(argv) {
  const [cmd, ...args] = argv;
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    console.log(USAGE);
    return cmd ? 0 : 1;
  }
  const db = store.open();
  try {
    if (cmd === 'list') { list(db); return 0; }
    if (cmd === 'delete') {
      if (!args.length) { console.error(USAGE); return 1; }
      let failed = 0;
      for (const arg of args) {
        const id = Number(arg);
        if (!Number.isInteger(id) || id <= 0) { console.error(`Not an ID: ${arg}`); failed++; continue; }
        if (store.remove(db, id)) console.log(`Deleted ${id}.`);
        else { console.error(`No message with ID ${id}.`); failed++; }
      }
      return failed ? 1 : 0;
    }
    if (cmd === 'add-default') {
      const v = validate(args.join(' '), { allowLinks: true });
      if (v.error) { console.error(v.error); return 1; }
      console.log(`Added default ${store.addDefault(db, v.text)}: ${v.text}`);
      return 0;
    }
    console.error(`Unknown command: ${cmd}\n\n${USAGE}`);
    return 1;
  } finally {
    db.close();
  }
}

process.exitCode = main(process.argv.slice(2));
