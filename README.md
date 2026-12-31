# Fireworks! — Turku New Year

A self-contained, never-ending procedural fireworks show over a stylized
night-time Turku skyline (with the Turku Cathedral / Tuomiokirkko and a
New-Year LED dot-matrix building).

Vanilla JavaScript + Canvas 2D. **No build step, no frameworks, no CDN —
fully offline.**

## Run

```sh
cd fireworks
python3 -m http.server 8000
# then open http://localhost:8000/ in a browser
```

(Any static web server works. Opening `index.html` via `file://` also works
in most browsers, but a local server is recommended so the audio files load
reliably.)

## Controls

| Input        | Action                                  |
|--------------|-----------------------------------------|
| Click / tap  | Launch a rocket toward that height      |
| `M`          | Toggle sound on/off                     |
| `F`          | Fullscreen                              |
| `+` / `-`    | Raise / lower baseline intensity        |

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
  sounds/         # 9 local .ogg sound effects (public domain / CC0)
  README.md
```

Verified with a headless Chromium screenshot and `node --check` —
zero console errors.

## Docker deployment

```sh
docker build -t fireworks .
docker run -d -p 8080:80 --restart unless-stopped --name fireworks fireworks
```

Pikselimaa production pattern: CI builds `ghcr.io/pikselimaa/fireworks:latest` (staging), manual tag promotes to `:stable`, T430 Watchtower pulls.
