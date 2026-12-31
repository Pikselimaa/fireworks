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
`$DATA_DIR/messages.json` (default `./data`). Any static web server still
works for the show itself; the boards then fall back to ads only.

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
  sounds/         # 9 local .ogg sound effects (public domain / CC0)
  README.md
```

Verified with a headless Chromium screenshot and `node --check` —
zero console errors.

## Visitor messages

Messages appear on the two rooftop billboards (on narrow screens they are
interleaved on the main countdown board). Server-side rules: max 60 chars,
LED font characters only, no links, a Finnish/English blocklist, 1 message
per IP per minute, 30/min globally, queue capped at 200.

Behind a reverse proxy the client IP is the last `X-Forwarded-For` hop. If
another proxy (e.g. Cloudflare) sits in front, set `IP_HEADER` (e.g.
`cf-connecting-ip`) so rate limits are per visitor, not per proxy.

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

Visitor messages are stored in `/data/messages.json` inside the container.
**Mount a volume at `/data`**, otherwise every redeploy (including Watchtower
updates) wipes the messages.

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

The file is small (at most 200 messages) and written atomically.

### Environment variables

| Variable    | Default | Purpose |
|-------------|---------|---------|
| `PORT`      | `80`    | Listen port inside the container. |
| `DATA_DIR`  | `/data` | Where `messages.json` is stored. |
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

### First deploy / migration from the nginx image

1. Add the `/data` volume (and `IP_HEADER` if needed) to the service definition.
2. `docker compose pull && docker compose up -d`
3. Verify:
   ```sh
   curl -fsS https://fireworks.pikselimaa.fi/healthz            # {"ok":true}
   curl -fsS https://fireworks.pikselimaa.fi/api/messages       # {"messages":[...]}
   curl -fsS -X POST -H 'Content-Type: application/json' \
        -d '{"text":"deploy test"}' https://fireworks.pikselimaa.fi/api/messages
   docker compose exec fireworks cat /data/messages.json        # contains "DEPLOY TEST"
   ```
   A second POST within a minute must return `429`. That shows the rate limit
   works. Then remove the test message (below).

### Removing a message (moderation)

The server keeps messages in memory and overwrites the file on every new post,
so **stop the container before editing**:

```sh
docker compose stop fireworks
docker compose run --rm --no-deps --entrypoint vi fireworks /data/messages.json   # delete the entry
docker compose start fireworks
```

To clear everything, write `[]` to the file the same way. Browsers that already
fetched a message keep showing it until they reload.

### Rollback

Pin the previous image by commit SHA and recreate:

```sh
# in docker-compose: image: ghcr.io/pikselimaa/fireworks:<previous-sha>
docker compose up -d
```

The data format is the same in every version, so the volume can stay.

### Local Docker run

```sh
docker build -t fireworks .
docker run -d -p 8080:80 -v fireworks-data:/data --restart unless-stopped --name fireworks fireworks
```
