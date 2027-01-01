# Fireworks! — Turku New Year

A self-contained, never-ending procedural fireworks show over a stylized
night-time Turku skyline (with the Turku Cathedral / Tuomiokirkko and a
New-Year LED dot-matrix building).

Vanilla JavaScript + Canvas 2D. **No build step, no frameworks, no CDN —
fully offline.**

## Run

```sh
cd fireworks
node server.js            # PORT=8000 node server.js for a non-root port
# then open http://localhost/ in a browser
```

`server.js` is a zero-dependency Node server: it serves the static files and
the visitor message API (`GET/POST /api/messages`). Messages are stored in
`$DATA_DIR/fireworks.db` (default `./data`). Any static web server still
works for the show itself; the boards then show only generated confessions.

## Controls

| Input        | Action                                  |
|--------------|-----------------------------------------|
| Click / tap  | Launch a rocket toward that height      |
| `M`          | Toggle sound on/off                     |
| `F`          | Fullscreen                              |
| `+` / `-`    | Raise / lower baseline intensity        |
| `T` / `Enter`, long-press, ✎ | Write a message to the city LED signs |

Sound starts after the first user gesture (browser autoplay policy).

## Features

- **Scene:** flat-vector silhouette skyline with 3 parallax layers, lit
  windows with faint glow, the Turku Cathedral (tower + clock + cross,
  nave, buttresses, gothic windows) and an LED building. Vantage is a
  mid-height (8th-floor) view over rooftops.
- **Apartment life:** every window has an address
  (`building-floor-apartment-window`, e.g. `B7-F2-A1-W0`) and an on/off state.
  A fast **town clock** plays only the dark hours, 15:00 → 09:00, once every
  20 real minutes (54×, derived from real time so all visitors share it).
  Each apartment gets a household schedule per night (workers, families,
  retirees, night owls, party-goers, after-party hosts, TVs/night shifts);
  every night is a party night: midnight peak, after-parties winding down
  02:00–05:00, never completely dark. A smoother keeps it calm (about one
  switch per second citywide, no light shorter than 10 s). Tuning constants
  are at the top of the *APARTMENT LIFE* section in `index.html`. The
  cathedral clock, countdown board and midnight wall keep real time.
- **Easter eggs** share **one cooldown** so the city never gets crowded:
  the first event comes 30–90 s after the page opens; after any event ends
  the town waits a random 2–7 min, then plays one
  random event; only one at a time. Events: Godzilla's random visits,
  rooftop ninja duels, Trogdor (#19), the DeLorean time jump (#20). Typed
  words play as soon as the stage is free: `GODZILLA`, `BURNINATE`,
  `OUTATIME`. Godzilla's Helsinki-midnight crossing
  stays scheduled at 00:00.
- **14 classic firework patterns**, all procedurally varied (burst radius,
  gravity, drag, palette, flicker, trail length, star count):
  peony, chrysanthemum, willow, palm, crossette, ring,
  chrysanthemum-with-crackle, double-break, fish/butterfly, strobe/glitter,
  heart, comet tail, multi-color shells, plus ground **mines** and
  **fanned/viuhka** ground fans.
- **Pacing:** a director varies rockets/min with natural lulls and surges;
  never fully silent for long.
- **New Year LED building** (real Europe/Helsinki system time):
  - Dec 31: live `HH:MM:SS` countdown to midnight.
  - Jan 1: scrolling `HAPPY NEW YEAR <year>`.
  - Afterwards: rotating fake Finnish ads and `<name> loves <name> <3`
    confessions (dot-matrix `<3` heart glyph).
- **Midnight mode:** automatically 100% intensity (wall of fireworks) for
  5 minutes before and after the Dec 31 → Jan 1 transition. Works correctly
  whenever the demo is opened.
- **Never-ending & stable:** fixed particle pool (2600) + rocket cap (40),
  additive trail canvas with fade, `dt` clamping, and `visibilitychange`
  pause (no performance degradation over hours).

## Sound

Sound is played with plain `HTMLAudioElement` from a small pooled set of
local `.ogg` files (voice-limited, random pitch/volume, distance-based
level). **No Web Audio API synthesis** — these are real recordings,
trimmed/normalized/re-encoded at build time.

All sounds are **Public Domain / CC0** and are < 200 KB each
(~104 KB total, whole demo < 2 MB).

| File            | Source & license |
|-----------------|------------------|
| `bang1.ogg`–`bang4.ogg` | Excerpted from **"Part of fireworks.ogg"** by *stephan* (pdsounds.org), via Wikimedia Commons — **Public Domain**. https://commons.wikimedia.org/wiki/File:Part_of_fireworks.ogg |
| `bang5.ogg`     | "Gunshot 5" from the **"Impacts"** SFX pack, OpenGameArt — **CC0**. https://opengameart.org/content/impactsgunsfx |
| `boom_far.ogg`  | Excerpted from **"Fireworks in distance 1.ogg"** by *ezwa*, Wikimedia Commons — **Public Domain**. https://commons.wikimedia.org/wiki/File:Fireworks_in_distance_1.ogg |
| `crackle.ogg`   | Excerpted from **"Silvester fireworks from the street 02 cool stuff.ogg"**, Wikimedia Commons — **Public Domain**. https://commons.wikimedia.org/wiki/File:Silvester_fireworks_from_the_street_02_cool_stuff.ogg |
| `whoosh.ogg`    | Same source as `crackle.ogg` (different segment) — **Public Domain**. |
| `whistle.ogg`   | Same recording, band-passed & pitch-shifted launch segment — **Public Domain**. |

Processing: segments decoded with ffmpeg, RMS-normalized, faded, and
re-encoded to mono Ogg Vorbis (~22 kHz). The whistle is a filtered launch
whoosh (high-pass/low-pass + slight upward pitch shift).

## Files

```
fireworks/
  index.html      # the whole demo (markup + CSS + JS, self-contained)
  server.js       # static files + visitor message API (no dependencies)
  db.js           # SQLite message store: seed, legacy import, retention
  admin.js        # moderation CLI (list / delete / add-default)
  defaults.json   # default ad texts, seeded into a fresh DB only
  test/           # node --test
  sounds/         # 9 local .ogg sound effects (public domain / CC0)
  README.md
```

Verified with a headless Chromium screenshot and `node --check` —
zero console errors.

## Pixel art tool (`tools/pixel/`)

Sprites for events live in `sprites/*.json`: a palette of single characters →
colours and one string per pixel row, so a diff shows exactly which pixels
changed. `.` is always transparent. Max size 320×256 (Amiga PAL low-res).

```json
{ "name": "trogdor", "width": 64, "height": 48, "anchor": [32, 47],
  "palette": { ".": null, "k": "#10140c", "g": "#3f9b3a" },
  "frames": [ { "name": "idle", "rows": ["..kk..", "..."] } ] }
```

- **API**, `tools/pixel/pixel.js` (Node + browser, no deps): `set/get`, `line`,
  `polyline`, `rect`, `fillRect`, `ellipse`, `polygon`, `fill`, `mirrorX`,
  `flipX`, `shift`, `outline`, `replace`, frames, `stringify()`.
- **Preview**: `node tools/pixel/render.js sprites/x.json /tmp/x.png --scale 8 --frame all --grid`
- **Editor**: open `tools/pixel/editor.html` straight from disk, then *Open…* a
  sprite or drop it on the page. Pencil / eraser (right-click) / fill /
  picker / line, mirror drawing, frames, palette, undo, animated preview.
  **Select** (S): drag a box, drag inside it to move the pixels, Ctrl+C / X / V
  to copy, cut and paste (also into another frame), arrows nudge (Shift =
  10 px), H flips, Enter drops, Esc cancels, Delete clears.
  *Save* downloads the JSON; replace the file in `sprites/` and commit.
- The JSON is the source of truth. Scripts that drew the initial art are
  one-off; do not re-run them over hand edits.
- `tools/` is never served or copied into the Docker image.

## Visitor messages

Messages appear on the two rooftop billboards (on narrow screens they are
interleaved on the main countdown board). Server-side rules: max 60 chars,
LED font characters only, no links, a Finnish/English blocklist, 1 message
per IP per minute, 30/min globally, at most 200 visitor messages kept.

- **Storage:** SQLite (`/data/fireworks.db`) through Node's built-in
  `node:sqlite`. Still no npm dependencies.
- **Retention:** visitor messages expire after `MSG_RETENTION_HOURS` (default
  168 = 7 days). The server purges them every 10 minutes; expired messages
  are hidden from the signs immediately.
- **Defaults:** the ad texts (pikselimaa.fi services) are not in the code.
  `defaults.json` seeds them into a **fresh** database once; after that they
  live only in the DB, never expire, and are moderated with the same CLI
  (below). Editing `defaults.json` later has no effect on an existing DB. Use
  `admin.js add-default` / `delete` instead.
- **Moderation:** `admin.js` CLI inside the container (see *Moderation* below).
  Deletions reach every open browser on its next poll (within ~8 s) and cut
  the message off any board showing it. There is no admin HTTP endpoint.

Behind a reverse proxy the client IP is the last `X-Forwarded-For` hop. If
another proxy (e.g. Cloudflare) sits in front, set `IP_HEADER` (e.g.
`cf-connecting-ip`) so rate limits are per visitor, not per proxy.

Tests: `node --test` (Node 22+).

## Deployment (production)

Read this section in full before deploying. It is written so it can be followed
without other context.

### What runs

- **Image:** `ghcr.io/pikselimaa/fireworks:latest` (also tagged with the commit
  SHA). GitHub Actions (`.github/workflows/publish.yml`) builds and pushes it on
  every push to `main`.
- **Process:** `node server.js` (Node 22, no npm dependencies). Since the
  visitor-message feature this is **no longer nginx**: the container
  serves the static files *and* the `/api/messages` API.
- **Port:** the container listens on **80** (same as the old nginx image), so an
  existing reverse-proxy target does not change.
- **Health:** `GET /healthz` returns `{"ok":true}`. The image has a Docker
  `HEALTHCHECK` using it.

### Required: persistent volume

All messages (visitor messages and the seeded defaults) are stored in
`/data/fireworks.db` (SQLite, WAL mode, so `fireworks.db-wal` / `-shm` files
next to it are normal). **Mount a volume at `/data`**, otherwise every
redeploy (including Watchtower updates) wipes the messages and re-seeds the
defaults.

```yaml
services:
  fireworks:
    image: ghcr.io/pikselimaa/fireworks:latest
    restart: unless-stopped
    volumes:
      - fireworks-data:/data
volumes:
  fireworks-data:
```

**Upgrading from the JSON-file version:** on first start the server imports an
existing `/data/messages.json` as visitor messages (timestamps kept) and
renames it to `messages.json.imported`. Nothing to do by hand.

### Environment variables

| Variable    | Default | Purpose |
|-------------|---------|---------|
| `PORT`      | `80`    | Listen port inside the container. |
| `DATA_DIR`  | `/data` | Where `fireworks.db` is stored. |
| `MSG_RETENTION_HOURS` | `168` | Visitor messages older than this are hidden and purged (defaults never expire). |
| `IP_HEADER` | *(unset)* | Request header holding the real visitor IP, e.g. `cf-connecting-ip` (Cloudflare) or `x-real-ip`. |

**Choosing `IP_HEADER`:** the server rate-limits 1 message per visitor IP per
minute. Without `IP_HEADER` it uses the **last** entry of `X-Forwarded-For`,
which is correct when exactly one reverse proxy (Traefik, nginx, Caddy, NPM...)
sits in front of the container.

- **One reverse proxy, no CDN in front:** leave `IP_HEADER` unset. Make sure
  the proxy sets `X-Forwarded-For` (Traefik, Caddy and NPM do by default; plain
  nginx needs `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`).
- **Cloudflare (proxied/orange cloud) in front of the reverse proxy:** set
  `IP_HEADER=cf-connecting-ip`. Otherwise the last hop is a Cloudflare edge IP
  and all visitors share one rate limit.
- **Only set `IP_HEADER` if the proxy in front always sets or overwrites that
  header.** Otherwise visitors can spoof it to bypass the rate limit.

If the rate limit seems shared by everyone ("One message per minute" right
after someone else posted), the IP setting is wrong.

### Reverse proxy requirements

- Route all paths (`/`, `/sounds/*`, `/api/messages`, `/healthz`) to the
  container on port 80. No path rewriting.
- Allow `GET` and `POST` (`POST /api/messages`, JSON body under 2 KB).
- No caching of `/api/*` (the server already sends `Cache-Control: no-store`).

### Watchtower (auto-deploy)

The flow is: push to `main` → CI pushes `:latest` to GHCR → Watchtower pulls it
and recreates the container (volume and env are kept).

- If Watchtower runs with `--label-enable`, add the label
  `com.centurylinklabs.watchtower.enable=true` to the service.
- If the GHCR package is **private**, the host needs `docker login ghcr.io`
  (PAT with `read:packages`) and Watchtower needs that `config.json` mounted.
  If it is **public**, no login is needed.

### First deploy / upgrade

1. Make sure the `/data` volume (and `IP_HEADER` if needed) is in the service
   definition.
2. `docker compose pull && docker compose up -d`
3. Verify:
   ```sh
   docker compose logs fireworks | tail -3     # "fireworks listening on :80 (db /data/fireworks.db, retention 168 h)"
   curl -fsS https://fireworks.pikselimaa.fi/healthz            # {"ok":true}
   curl -fsS https://fireworks.pikselimaa.fi/api/messages       # {"messages":[...]} incl. "source":"default" rows
   curl -fsS -X POST -H 'Content-Type: application/json' \
        -d '{"text":"deploy test"}' https://fireworks.pikselimaa.fi/api/messages
   docker compose exec fireworks node admin.js list              # shows DEPLOY TEST as a visitor message
   ```
   A second POST within a minute must return `429`. That shows the rate limit
   works. Then delete the test message: `docker compose exec fireworks node admin.js delete <id>`.

### Moderation (admin CLI)

Run inside the container. It opens the same database as the running server,
so no stop/restart is needed:

```sh
docker compose exec fireworks node admin.js list                 # ID, source, status, created, text
docker compose exec fireworks node admin.js delete 12 [13 ...]   # remove messages by ID
docker compose exec fireworks node admin.js add-default "LLM.PIKSELIMAA.FI * KYSY TEKOÄLYLTÄ"
```

- `list` shows visitor messages (with their expiry time) and defaults
  (`live, permanent`).
- `delete` works for both. A deleted message disappears from all signs
  within one poll (~8 s).
- `add-default` applies the same charset/length/blocklist checks as visitor
  messages, but allows pikselimaa.fi domain names.
- The CLI is not reachable over HTTP; access to it is access to the Docker host.

### Rollback

Pin the previous image by commit SHA and recreate:

```sh
# in docker-compose: image: ghcr.io/pikselimaa/fireworks:<previous-sha>
docker compose up -d
```

**Rolling back to before the SQLite version** (before issue #11): older images
read `/data/messages.json`, which was renamed to `messages.json.imported` on
upgrade, so they start with an empty message list. To keep visitor messages,
rename it back before starting the old image
(`docker compose run --rm --no-deps --entrypoint mv fireworks /data/messages.json.imported /data/messages.json`).
Messages posted after the upgrade live only in `fireworks.db`. Rollbacks between
SQLite versions need no data changes.

### Local Docker run

```sh
docker build -t fireworks .
docker run -d -p 8080:80 -v fireworks-data:/data --restart unless-stopped --name fireworks fireworks
```
