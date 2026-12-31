"use strict";
// Fireworks server: static files + a tiny New Year message queue API.
// Zero dependencies. Queue is persisted to DATA_DIR/messages.json.
//
//   GET  /api/messages?since=<id>  -> { messages: [{ id, text, ts }] }
//   POST /api/messages { text }    -> 201 { message } | 4xx { error }

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = +process.env.PORT || 80;
const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'messages.json');

const MAX_LEN = 60;
const MAX_QUEUE = 200;            // oldest messages are dropped
const IP_COOLDOWN_MS = 60 * 1000; // 1 message / IP / minute
const GLOBAL_MAX_PER_MIN = 30;    // flood guard across all clients

// Characters the LED font can draw (see FONT in index.html).
const ALLOWED = /^[A-Z0-9ÅÄÖ .,:!?*<>'+\-#&@()/=]*$/;

// Finnish + English words that never go on a public sign. Matched per word
// (and on runs of single letters, so "V I T T U" is caught), with leetspeak
// folded. Kept deliberately short and obvious.
const BLOCKLIST = [
  'vittu', 'vitu', 'perkele', 'saatana', 'helvet', 'paska', 'kusipaa', 'mulkku',
  'kyrpa', 'huora', 'homo', 'neekeri', 'nekru', 'runkk', 'pillu', 'perse',
  'hintti', 'lutka', 'natsi', 'hitler', 'sieg',
  'fuck', 'fuk', 'shit', 'cunt', 'bitch', 'whore', 'slut', 'nigg', 'fag',
  'dick', 'cock', 'pussy', 'penis', 'nazi', 'kkk', 'porn',
];
const WHOLE_WORDS = ['rape', 'sex', 'anal', 'cum'];

function normalizeText(raw) {
  return String(raw || '')
    .normalize('NFC')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function isOffensive(text) {
  const folded = text.toLowerCase()
    .replace(/[äå]/g, 'a').replace(/ö/g, 'o')
    .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e')
    .replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't').replace(/@/g, 'a');
  const words = folded.split(/[^a-z]+/).filter(Boolean);
  // Join runs of single letters: "v i t t u" -> "vittu".
  const spaced = (folded.match(/\b[a-z](?:[^a-z]+[a-z]\b)+/g) || [])
    .map(r => r.replace(/[^a-z]/g, ''));
  return words.concat(spaced).some(w =>
    BLOCKLIST.some(b => w.includes(b)) || WHOLE_WORDS.includes(w));
}

function validate(raw) {
  const text = normalizeText(raw);
  if (!text) return { error: 'Message is empty.' };
  if (text.length > MAX_LEN) return { error: `Max ${MAX_LEN} characters.` };
  if (!ALLOWED.test(text)) return { error: 'Only letters A–Ö, digits and basic punctuation.' };
  if (/https?:|www\.|\.(com|fi|net|org|io)\b/i.test(text)) return { error: 'No links, please.' };
  if (isOffensive(text)) return { error: 'Keep it friendly, please.' };
  return { text };
}

// ---------------------------------------------------------------- storage --
let messages = [];
let nextId = 1;
function load() {
  try {
    messages = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    nextId = messages.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('Could not read', DATA_FILE, e.message);
    messages = [];
  }
}
let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(messages));
    fs.renameSync(tmp, DATA_FILE);
  }, 200);
}

// ------------------------------------------------------------ rate limits --
const lastByIp = new Map();
let recent = []; // timestamps of accepted posts, for the global flood guard
// Set IP_HEADER (e.g. cf-connecting-ip, x-real-ip) if a proxy in front puts
// the client address there; otherwise the last X-Forwarded-For hop is used.
const IP_HEADER = (process.env.IP_HEADER || '').toLowerCase();
function clientIp(req) {
  if (IP_HEADER && req.headers[IP_HEADER]) return String(req.headers[IP_HEADER]).trim();
  // Behind a reverse proxy the real client is the last hop it appended.
  const xff = req.headers['x-forwarded-for'];
  if (xff) return xff.split(',').pop().trim();
  return req.socket.remoteAddress || '?';
}
setInterval(() => {
  const cutoff = Date.now() - IP_COOLDOWN_MS;
  for (const [ip, t] of lastByIp) if (t < cutoff) lastByIp.delete(ip);
}, 5 * 60 * 1000).unref();

// ------------------------------------------------------------------- http --
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.ogg': 'audio/ogg', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json',
};
const PUBLIC = new Set(['/index.html', '/godzilla.png']);
const PUBLIC_DIRS = ['/sounds/'];

function sendJson(res, status, body, extra) {
  res.writeHead(status, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  }, extra));
  res.end(JSON.stringify(body));
}

function serveStatic(req, res, pathname) {
  if (pathname === '/') pathname = '/index.html';
  const allowed = PUBLIC.has(pathname) ||
    PUBLIC_DIRS.some(d => pathname.startsWith(d) && !pathname.includes('..'));
  if (!allowed) { res.writeHead(404); return res.end('Not found'); }
  const file = path.join(ROOT, pathname);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': pathname === '/index.html' ? 'no-cache' : 'public, max-age=3600',
    });
    if (req.method === 'HEAD') return res.end();
    res.end(data);
  });
}

function handlePost(req, res) {
  let body = '';
  let tooBig = false;
  req.on('data', chunk => {
    body += chunk;
    if (body.length > 2048) { tooBig = true; req.destroy(); }
  });
  req.on('end', () => {
    if (tooBig) return;
    let raw;
    try { raw = JSON.parse(body).text; } catch { return sendJson(res, 400, { error: 'Bad request.' }); }

    const now = Date.now();
    const ip = clientIp(req);
    const last = lastByIp.get(ip) || 0;
    if (now - last < IP_COOLDOWN_MS) {
      const wait = Math.ceil((IP_COOLDOWN_MS - (now - last)) / 1000);
      return sendJson(res, 429, { error: `One message per minute. Try again in ${wait} s.` },
        { 'Retry-After': String(wait) });
    }
    recent = recent.filter(t => now - t < 60 * 1000);
    if (recent.length >= GLOBAL_MAX_PER_MIN) {
      return sendJson(res, 429, { error: 'The signs are busy, try again in a minute.' });
    }

    const v = validate(raw);
    if (v.error) return sendJson(res, 422, { error: v.error });
    if (messages.slice(-20).some(m => m.text === v.text)) {
      return sendJson(res, 409, { error: 'That one is already on the signs!' });
    }

    const message = { id: nextId++, text: v.text, ts: now };
    messages.push(message);
    if (messages.length > MAX_QUEUE) messages = messages.slice(-MAX_QUEUE);
    lastByIp.set(ip, now);
    recent.push(now);
    save();
    sendJson(res, 201, { message });
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/messages') {
    if (req.method === 'GET') {
      const since = +url.searchParams.get('since') || 0;
      return sendJson(res, 200, { messages: messages.filter(m => m.id > since).slice(-50) });
    }
    if (req.method === 'POST') return handlePost(req, res);
    return sendJson(res, 405, { error: 'Method not allowed.' }, { Allow: 'GET, POST' });
  }
  if (url.pathname === '/healthz') return sendJson(res, 200, { ok: true });
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  serveStatic(req, res, decodeURIComponent(url.pathname));
});

if (require.main === module) {
  load();
  server.listen(PORT, () => console.log(`fireworks listening on :${PORT}`));
  const stop = () => { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(messages)); } process.exit(0); };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

module.exports = { validate, isOffensive, server };
