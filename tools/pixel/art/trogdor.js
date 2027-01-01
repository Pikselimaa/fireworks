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
  name: 'trogdor', width: W, height: H, anchor: [29 * K, H - 1],
  palette: {
    k: '#111111', x: '#5a5a5a',                 // crayon black; faint rim for the night sky
    g: '#4fae4a', h: '#7ccf6e', G: '#3d8f3a',   // green crayon: fill, light streaks, dark streaks
    S: '#f6f1e2',                               // teeth
    a: '#dc9a58', A: '#b9783c', n: '#f0bb80',   // arm crayon: orange-tan, shade, light
    p: '#6c3f9e', q: '#3f2166', P: '#8b5cc0',   // wings: purple, hatch, light
    r: '#7a1010', f: '#ff8a1f', F: '#ffe14d',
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
    const stripe = (x * 2 + y) % 7;
    if (stripe === 0 && rnd() < 0.8) g[y][x] = light;
    else if (dark && stripe === 4 && rnd() < 0.3) g[y][x] = dark;
  }
}
const isBody = (x, y) => ['g', 'h', 'G'].includes(t.get(x, y));
// Top edge of the body at sprite column x, searching down from y0.
function topEdge(x, y0) {
  for (let y = y0; y < H; y++) if (isBody(x, y)) return y;
  return null;
}

// ---- the drawing ------------------------------------------------------------------
const SPINE = [[50, 29], [40, 24], [30, 26], [24, 36], [24, 48], [30, 58], [43, 64], [53, 73], [54, 86], [47, 95], [33, 99], [19, 99], [6, 95]];
const girth = u => (u < 0.12 ? 6 : u < 0.62 ? 6.6 : 6.6 - (u - 0.62) / 0.38 * 5.6);

function draw(talking) {
  t.clear();
  // wings on a short stalk from the back: two holly leaves
  pen([[25, 22], [26, 16]], 1.2, 'q');
  poly([[8, 15], [13, 13], [11, 8], [16, 10], [17, 5], [20, 9], [23, 4], [24, 10], [26, 19], [21, 17], [20, 21], [16, 18], [13, 21], [13, 17]], 'p');
  poly([[24, 8], [26, 4], [28, 6], [30, 1], [32, 5], [35, 4], [34, 9], [38, 12], [34, 13], [35, 17], [31, 15], [28, 19], [26, 18]], 'p');
  hatch('p', 'q', 'P', 7);
  // the S body and the long crocodile head
  body(SPINE, girth, 'g');
  poly([[43, 23], [54, 22], [70, 26], [71, 31], [53, 33], [53, 36], [69, 36], [68, 39], [52, 44], [45, 39]], 'g');
  disc(68, 25, 2.8, 'g');                                   // nostril bump
  // tail ridges grow out of the tail's real top edge (measured, so they can't float)
  for (const cx of [16, 25, 34]) {
    const bx = cx * K, edge = topEdge(bx, 80 * K);
    t.polygon([[bx - 3.5 * K, edge + 3 * K], [bx + 1 * K, edge - 6 * K], [bx + 3.5 * K, edge + 3 * K]], 'g');
  }
  // the lumpy beefy arm hanging from the back, fist at the bottom
  poly([[4, 31], [9, 29], [15, 29], [20, 31], [21, 35], [19, 39], [15, 42], [12, 43], [11, 47], [12, 51], [11, 54], [6, 55], [3, 52], [1, 47], [2, 40], [2, 35]], 'a');
  for (const [x, y, r] of [[6, 31, 3], [12, 30, 3], [17, 32, 3], [4, 38, 2.5], [3, 45, 2], [8, 52, 3]]) disc(x, y, r, 'a');
  hatch('a', 'n', 'A', 3);
  // the open mouth (wider when talking)
  const drop = talking ? 3 : 0;
  poly([[51, 31], [72, 30], [70, 36 + drop], [52, 37 + drop]], '.');
  poly([[51.5, 32], [71, 31], [69, 36 + drop], [52.5, 37 + drop]], 'r');
  hatch('g', 'h', 'G', 11);
  // crayon outline: two passes = 2 px black line around everything
  t.outline('k'); t.outline('k');
  // ridge centre lines, so each reads as its own triangle
  for (const cx of [16, 25, 34]) {
    const bx = cx * K, edge = topEdge(bx, 80 * K) ?? 0;
    t.line(bx + 1, edge + 2, bx + 1, edge + 5, 'G');
  }
  // arm muscle lines and knuckles
  pen([[8, 34], [11, 36], [14, 35]], 0.6, 'A'); pen([[5, 41], [8, 43], [10, 42]], 0.6, 'A'); pen([[13, 38], [16, 37]], 0.6, 'A');
  for (const x of [4, 7, 10]) pen([[x, 52.5], [x, 55]], 0.6, 'k');
  // consummate v scales on the chest (only where there's body underneath)
  for (const [x, y] of [[26, 36], [29, 38], [23, 41], [27, 42], [30, 44], [24, 46], [28, 48], [26, 52], [30, 53]]) {
    if (!isBody(x * K, y * K)) continue;
    pen([[x - 1.2, y - 1.2], [x, y], [x + 1.2, y - 1.2]], 0.5, 'k');
  }
  // teeth: two V's down from the top jaw, three up from the bottom
  for (const x of [60, 66]) poly([[x - 1.4, 31.6], [x, 34.2], [x + 1.4, 31.6]], 'S');
  for (const x of [56, 62, 68]) poly([[x - 1.4, 37 + drop - 0.2], [x, 34.6 + drop], [x + 1.4, 37 + drop - 0.2]], 'S');
  if (talking) { poly([[72, 32], [74, 33.5], [72, 35], [73.5, 36.5], [72, 38]], 'f'); poly([[72, 33.5], [73, 34.5], [72, 35.5]], 'F'); }
  // eyes: two dots floating above the snout, and the check-mark V eyebrow
  for (const [x, y] of [[55, 15], [60, 17]]) { disc(x, y, 1.9, 'x'); disc(x, y, 1.3, 'k'); }
  pen([[54.5, 2.5], [56.5, 10.5], [63.5, 1.5]], 1.9, 'x');
  pen([[54.5, 2.5], [56.5, 10.5], [63.5, 1.5]], 1.1, 'k');
  // black stick legs with L feet pointing right
  for (const x of [22, 37]) {
    pen([[x, 103], [x, 118], [x + 11, 118]], 1.9, 'x');
    pen([[x, 103], [x, 118], [x + 11, 118]], 1.1, 'k');
  }
}

draw(false); t.frames[0].name = 'idle';
t.use(t.addFrame('talk')); draw(true);
fs.writeFileSync(path.join(__dirname, '../../../sprites/trogdor.json'), t.stringify());
console.log('wrote sprites/trogdor.json', W + 'x' + H);
