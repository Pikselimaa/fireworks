#!/usr/bin/env node
"use strict";
// One-off script that drew the Trogdor art (#19), after Ville's crayon concept
// drawing: a tall S, a crocodile snout with V teeth, two dot eyes floating
// above the snout under a check-mark V eyebrow, holly-leaf purple wings, a
// lumpy beefy arm hanging from the back, v scales on the chest, three tail
// ridges growing out of the tail and black stick legs with L feet. Crayon
// hatching, black outlines: a gifted kid's drawing.
//
// Drawn at 2x (148x240) on a 74x120 design grid; the game shows it at half
// size, so high-DPI screens get every pixel. sprites/trogdor.json is the
// source of truth; edit it in tools/pixel/editor.html instead of re-running
// this over hand edits.
const fs = require('fs');
const path = require('path');
const PixelSprite = require('../pixel');

const K = 2;                                   // design grid -> sprite pixels
const W = 74 * K, H = 120 * K;
const t = new PixelSprite({
  name: 'trogdor', width: W, height: H, anchor: [35 * K, H - 1],
  palette: {
    k: '#111111', x: '#5a5a5a',                 // crayon black; faint rim for the night sky
    g: '#74c06a', h: '#b4e0a6', G: '#58a450',   // pastel green crayon: fill, paper-light streaks, dark streaks
    S: '#f6f1e2',                               // teeth
    a: '#dc9a58', A: '#b9783c', n: '#f0bb80',   // arm crayon: orange-tan, shade, light
    p: '#6c3f9e', q: '#3f2166', P: '#8b5cc0',   // wings: purple, hatch, light
    f: '#ff8a1f', F: '#ffe14d',
  },
});

// ---- drawing helpers in design-grid units --------------------------------------
const sc = pts => pts.map(([x, y]) => [x * K, y * K]);
const poly = (pts, key) => t.polygon(sc(pts), key);
const disc = (x, y, r, key) => t.ellipse(x * K, y * K, r * K, r * K, key);
function pen(points, width, key) {            // a crayon line of given width
  const p = sc(points);
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i];
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
    for (let k = 0; k <= n; k++) t.ellipse(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, width * K / 2, width * K / 2, key);
  }
}
function smooth(pts, rounds = 3) {
  for (let r = 0; r < rounds; r++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      out.push([x0 * .75 + x1 * .25, y0 * .75 + y1 * .25], [x0 * .25 + x1 * .75, y0 * .25 + y1 * .75]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}
function body(ctrl, radius, key) {            // tapering brush stroke along a smoothed path
  const pts = smooth(ctrl), dense = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4));
    for (let k = 0; k < n; k++) dense.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]);
  }
  dense.push(pts[pts.length - 1]);
  dense.forEach(([x, y], i) => disc(x, y, radius(i / (dense.length - 1)), key));
}
function hatch(key, light, dark, seed) {       // crayon streaks inside an area
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const g = t.grid;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y][x] !== key) continue;
    const stripe = (x + y * 2 + Math.floor(rnd() * 1.4)) % 6;   // wobbly diagonal crayon strokes
    if (stripe === 0 && rnd() < 0.92) g[y][x] = light;
    else if (dark && stripe === 3 && rnd() < 0.22) g[y][x] = dark;
  }
}
// Fill empty pixels that can't be reached from outside the sprite (holes left
// where a polygon outline crosses itself).
function fillHoles(key) {
  const g = t.grid, seen = g.map(r => r.map(() => false)), stack = [];
  for (let x = 0; x < W; x++) stack.push([x, 0], [x, H - 1]);
  for (let y = 0; y < H; y++) stack.push([0, y], [W - 1, y]);
  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= W || y >= H || seen[y][x] || g[y][x] !== '.') continue;
    seen[y][x] = true;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && !seen[y][x]) g[y][x] = key;
}
const isBody = (x, y) => ['g', 'h', 'G'].includes(t.get(Math.round(x), Math.round(y)));
// Top edge of the body at sprite column x, searching down from y0.
function topEdge(x, y0) {
  for (let y = y0; y < H; y++) if (isBody(x, y)) return y;
  return null;
}

// ---- the drawing ------------------------------------------------------------------
// tall S: hump at the top left, chest ~18 units thick, lower bowl swinging out
// under the snout (outer edge x~68), tail sweeping left to a point
const SPINE = [[52, 30], [42, 26], [33, 27], [29, 34], [30, 42], [37, 49], [49, 55], [57, 63], [59, 76], [53, 89], [38, 96], [22, 97], [6, 95]];
// neck 7, chest 9, slimmer middle stroke (opens the lower counter), full bowl, tapering tail
const girth = u => (u < 0.1 ? 7 : u < 0.3 ? 9 : u < 0.46 ? 9 - (u - 0.3) / 0.16 * 2 : u < 0.56 ? 7 + (u - 0.46) / 0.1 * 2 : u < 0.7 ? 9 : 9 - (u - 0.7) / 0.3 * 8);

// Holly-leaf bat wings: an outline that alternates points and dips along
// both edges (design units), plus a couple of dark ribs from the stalk.
const WING_A = [[30, 16], [25.5, 15.2], [21.5, 17.6], [16.5, 12.2], [10, 13.5], [13.5, 10.5], [10.5, 6], [16, 7.2], [18, 2.5], [21.5, 6.5], [26.5, 2], [27, 8.5]];
const WING_B = [[31, 16], [31.5, 9.5], [30, 3], [33.5, 4.2], [36.5, 0.5], [37.6, 4.6], [42.5, 5], [39.5, 8.6], [43.5, 13], [39.8, 10.4], [37, 16.2], [33.5, 13.8]];
// Bat-wing scoops: insert a point pulled towards the wing's middle halfway
// along every edge from a point to a dip, so the edges curve inwards.
function scooped(outline, depth = 1.3) {
  const cx = outline.reduce((a, p) => a + p[0], 0) / outline.length;
  const cy = outline.reduce((a, p) => a + p[1], 0) / outline.length;
  const out = [];
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length];
    out.push(p);
    if (i < 2 || i > outline.length - 3) return;           // keep the edges near the stalk straight
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, d = Math.hypot(cx - mx, cy - my) || 1;
    out.push([mx + (cx - mx) / d * depth, my + (cy - my) / d * depth]);
  });
  return out;
}
const RIBS = [[[30, 16], [10.5, 6]], [[30, 16], [18, 2.5]], [[31, 16], [36.5, 0.5]], [[31, 16], [42.5, 5]]];   // to the upper points, never across a notch

function draw(talking) {
  t.clear();
  // wings on a short stalk from the shoulder near the hump
  pen([[31, 21], [30.5, 15]], 1.2, 'q');
  poly(scooped(WING_A), 'p'); poly(scooped(WING_B), 'p');
  fillHoles('p');
  hatch('p', 'P', 'q', 7);
  for (const rib of RIBS) pen(rib, 0.55, 'q');
  // the S body and the long crocodile head (upper jaw to x 72, slimmer lower jaw to x 70)
  body(SPINE, girth, 'g');
  poly([[44, 23], [54, 22], [70, 26], [72.5, 28.5], [72.5, 30], [58, 32], [70.5, 36], [70.5, 38.2], [66, 39.6], [52, 40.8], [45, 38]], 'g');
  disc(68.5, 25.2, 2.6, 'g');                               // nostril bump
  // tail ridges grow out of the tail's measured top edge: graduated, leaning right
  for (const [cx, h] of [[19, 6], [30, 7], [40, 9]]) {
    const bx = cx * K, edge = topEdge(bx, 80 * K);
    t.polygon([[bx - 4.6 * K, edge + 3 * K], [bx + 1.8 * K, edge - h * K], [bx + 4.4 * K, edge + 3 * K]], 'g');
  }
  // the beefy arm: a lumpy cloud, upper arm running back, forearm hanging to a fist
  // upper arm runs back horizontally (y 28-40); the forearm (x 1-13) hangs from it,
  // leaving an armpit notch at x 14-21, y 40-52
  poly([[4, 30], [22, 29.5], [23, 37.5], [15, 39.5], [13.2, 41], [13, 51], [3, 51.5], [2.2, 38]], 'a');
  for (const [x, y, r] of [[6, 29.5, 2.9], [11.5, 28.2, 3.1], [17, 28.6, 2.9], [21.6, 31, 2.6], [22, 35.6, 2.3],
                           [17.5, 38.4, 1.8], [3.6, 34.5, 2.4], [3.2, 40.5, 2.4], [3.6, 46.2, 2.3], [12, 44, 1.7], [12.2, 48, 1.6]]) disc(x, y, r, 'a');
  for (const x of [4, 7, 10, 12.6]) disc(x, 51.6, 1.6, 'a');        // four round finger bumps
  hatch('a', 'n', 'A', 3);
  // the mouth: a wedge open toward the front; he's a flat cut-out, so the
  // cavity is a real hole and the sky/city behind him shows through
  const drop = talking ? 2.5 : 0;
  const UP = [[58, 32], [72.5, 29.6]], LO = [[58, 33.4], [70.5, 36.4 + drop]];   // jaw edges of the wedge
  poly([UP[0], UP[1], [72.5, 30.6], LO[1], LO[0]], '.');
  hatch('g', 'h', 'G', 11);
  // thin crayon outline around everything
  t.outline('k');
  // jaw lines on both sides of the mouth wedge
  const px = ([x, y]) => [Math.round(x * K), Math.round(y * K)];
  const along = (edge, x) => edge[0][1] + (edge[1][1] - edge[0][1]) * (x - edge[0][0]) / (edge[1][0] - edge[0][0]);
  t.line(...px(UP[0]), ...px(UP[1]), 'k'); t.line(...px(LO[0]), ...px(LO[1]), 'k');
  // teeth: thin outlined V's, three hanging from the top jaw, three up from the bottom
  // ivory V's with a black crayon edge, so they read against whatever is
  // behind the (see-through) mouth
  // At this size a tooth is a hand-made pixel pattern (ivory V, black edge),
  // stamped just inside its jaw line; flipped for the lower jaw.
  const TOOTH = ['SSSSS', 'kSSSk', '.kSk.', '..k..'];   // ivory V (5-3-1), black edge outside it
  const tooth = (edge, x, dir) => {
    const [cx, cy] = px([x, along(edge, x)]);
    TOOTH.forEach((row, r) => [...row].forEach((k, c) => {
      if (k !== '.') t.set(cx - 2 + c, cy + dir * (1 + r), k);
    }));
  };
  for (const x of [63, 66, 69]) tooth(UP, x, 1);
  for (const x of [64, 67, 70]) tooth(LO, x, -1);
  // arm: muscle creases and the gaps between the fingers
  pen([[7, 33], [10.5, 35], [14, 34]], 0.45, 'A'); pen([[4, 40], [7, 42]], 0.45, 'A'); pen([[13, 37], [17, 36]], 0.45, 'A');
  for (const x of [5.5, 8.5, 11.3]) t.line(Math.round(x * K), Math.round(51 * K), Math.round(x * K), Math.round(53.2 * K), 'k');   // finger gaps
  // consummate v scales: thin, sparse, a little irregular
  for (const [x, y] of [[27, 37.5], [32.5, 38], [36, 41.8], [25.5, 43], [31, 44.2], [34.5, 47.5], [28.5, 49.5], [33, 50.5], [37, 52.8], [30, 54]]) {
    if (!isBody(x * K, y * K)) continue;
    pen([[x - 1, y - 1.1], [x, y], [x + 1.1, y - 1.2]], 0.4, 'k');
  }
  // eyes: two tiny dots just above the head, and a compact check-mark V over them
  for (const [x, y] of [[61, 19.2], [65, 20.2]]) { disc(x, y, 1.35, 'x'); disc(x, y, 0.95, 'k'); }
  pen([[62, 12], [64, 17], [69.5, 10.5]], 1.2, 'x');
  pen([[62, 12], [64, 17], [69.5, 10.5]], 0.6, 'k');
  // black stick legs with L feet pointing right
  for (const x of [25, 45]) {
    pen([[x, 102], [x, 118.3], [x + 13, 118.3]], 1.5, 'x');
    pen([[x, 102], [x, 118.3], [x + 13, 118.3]], 0.5, 'k');
  }
}

draw(false); t.frames[0].name = 'idle';
t.use(t.addFrame('talk')); draw(true);
fs.writeFileSync(path.join(__dirname, '../../../sprites/trogdor.json'), t.stringify());
console.log('wrote sprites/trogdor.json', W + 'x' + H);
