"use strict";
// Run: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const store = require('../db');
const { server, attach } = require('../server');
const DEFAULTS = require('../defaults.json');
const ROOT = path.join(__dirname, '..');
const DAY = 24 * 3600 * 1000;

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fireworks-test-'));
const openFresh = (dir = tmpDir()) => store.open(path.join(dir, 'fireworks.db'));

test('fresh database is seeded with defaults exactly once', () => {
  const dir = tmpDir();
  let db = openFresh(dir);
  const rows = store.listAll(db);
  assert.deepStrictEqual(rows.map(r => r.text), DEFAULTS);
  assert.ok(rows.every(r => r.source === 'default' && r.expires_at === null));
  rows.forEach(r => store.remove(db, r.id));     // moderator deletes every default
  db.close();
  db = openFresh(dir);                           // restart: must not re-seed
  assert.strictEqual(store.listAll(db).length, 0);
  db.close();
});

test('legacy messages.json is imported once as visitor messages', () => {
  const dir = tmpDir();
  const ts = Date.now() - 1000;
  fs.writeFileSync(path.join(dir, 'messages.json'), JSON.stringify([{ id: 1, text: 'OLD ONE', ts }]));
  const db = openFresh(dir);
  const visitor = store.listAll(db).filter(r => r.source === 'visitor');
  assert.deepStrictEqual(visitor.map(r => [r.text, r.created_at]), [['OLD ONE', ts]]);
  assert.ok(fs.existsSync(path.join(dir, 'messages.json.imported')));
  assert.ok(!fs.existsSync(path.join(dir, 'messages.json')));
  db.close();
});

test('retention hides and purges old visitor messages, never defaults', () => {
  const db = openFresh();
  const now = Date.now();
  store.addVisitor(db, 'FRESH', now - DAY);
  store.addVisitor(db, 'STALE', now - 8 * DAY);
  const active = store.listActive(db, now).map(m => m.text);
  assert.ok(active.includes('FRESH') && !active.includes('STALE'));
  assert.strictEqual(store.purgeExpired(db, now), 1);
  assert.strictEqual(store.listAll(db).filter(r => r.source === 'default').length, DEFAULTS.length);
  db.close();
});

test('visitor messages are capped at 200, defaults untouched', () => {
  const db = openFresh();
  for (let i = 0; i < 205; i++) store.addVisitor(db, 'MSG ' + i);
  const visitor = store.listAll(db).filter(r => r.source === 'visitor');
  assert.strictEqual(visitor.length, 200);
  assert.strictEqual(visitor[0].text, 'MSG 5');
  assert.strictEqual(store.listAll(db).length, 200 + DEFAULTS.length);
  db.close();
});

test('API: posted messages are listed, deleted ones disappear, ETag gives 304', async () => {
  const db = openFresh();
  attach(db);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/api/messages`;
  try {
    const post = await fetch(base, { method: 'POST', body: JSON.stringify({ text: 'Moi kaikki' }) });
    assert.strictEqual(post.status, 201);
    const { message } = await post.json();
    assert.strictEqual(message.source, 'visitor');

    let res = await fetch(base);
    const etag = res.headers.get('etag');
    let { messages } = await res.json();
    assert.ok(messages.some(m => m.id === message.id && m.text === 'MOI KAIKKI'));
    assert.strictEqual(messages.filter(m => m.source === 'default').length, DEFAULTS.length);

    res = await fetch(base, { headers: { 'If-None-Match': etag } });
    assert.strictEqual(res.status, 304);

    store.remove(db, message.id);              // what `admin.js delete` does
    res = await fetch(base, { headers: { 'If-None-Match': etag } });
    assert.strictEqual(res.status, 200);
    ({ messages } = await res.json());
    assert.ok(!messages.some(m => m.id === message.id));

    // no admin surface over HTTP
    for (const p of ['/admin.js', '/db.js', '/defaults.json', '/data/fireworks.db']) {
      assert.strictEqual((await fetch(new URL(p, base))).status, 404, p);
    }
  } finally {
    await new Promise(r => server.close(r));
    db.close();
  }
});

test('admin CLI: list, delete, add-default', () => {
  const dir = tmpDir();
  const run = (...args) => spawnSync(process.execPath, ['admin.js', ...args],
    { cwd: ROOT, env: { ...process.env, DATA_DIR: dir }, encoding: 'utf8' });

  let r = run('list');
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /ID\s+SOURCE\s+STATUS/);
  assert.match(r.stdout, /default\s+live, permanent/);
  assert.strictEqual(r.stderr, '');            // no ExperimentalWarning noise

  r = run('add-default', 'LLM.PIKSELIMAA.FI * TESTI');
  assert.strictEqual(r.status, 0, r.stderr);
  const id = r.stdout.match(/Added default (\d+)/)[1];

  r = run('delete', id);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.doesNotMatch(run('list').stdout, /TESTI/);

  assert.strictEqual(run('delete', '99999').status, 1);
  assert.strictEqual(run('delete', 'abc').status, 1);
  assert.strictEqual(run('add-default', 'fuck').status, 1);
  assert.strictEqual(run('bogus').status, 1);
});
