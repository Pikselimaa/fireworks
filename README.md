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

## Docker deployment

```sh
docker build -t fireworks .
docker run -d -p 8080:80 -v fireworks-data:/data --restart unless-stopped --name fireworks fireworks
```

CI pushes `ghcr.io/pikselimaa/fireworks:latest` on every push to `main`.
