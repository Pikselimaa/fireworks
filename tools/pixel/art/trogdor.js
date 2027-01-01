#!/usr/bin/env node
"use strict";
// One-off script that drew the Trogdor art (#19), after Ville's crayon concept
// drawing: a tall S, a crocodile snout with V teeth, two dot eyes floating
// above the snout with a check-mark V eyebrow, holly-leaf purple wings, a
// lumpy beefy arm hanging from the back, v scales on the chest, three tail
// ridges and black stick legs with L feet. Crayon hatching, black outlines:
// a gifted kid's drawing. sprites/trogdor.json is the source of truth; edit
// it in tools/pixel/editor.html instead of re-running this over hand edits.
const fs = require('fs');
const path = require('path');
const PixelSprite = require('../pixel');

const W = 74, H = 120;
const t = new PixelSprite({
  name: 'trogdor', width: W, height: H, anchor: [29, 119],
  palette: {
    k: '#111111',                               // crayon outline, legs, eyes
    x: '#5a5a5a',                               // faint rim so black lines read on the night sky
    g: '#4fae4a', h: '#7ccf6e', G: '#3d8f3a',   // green crayon: fill, light streaks, dark streaks
    S: '#f6f1e2',                               // teeth
    a: '#dc9a58', A: '#b9783c', n: '#f0bb80',   // arm: orange-tan crayon, shade, light
    p: '#6c3f9e', q: '#3f2166', P: '#8b5cc0',   // wings: purple, hatch, light
    r: '#7a1010', f: '#ff8a1f', F: '#ffe14d',
  },
});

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
function stroke(ctrl, radius, key) {
  const pts = smooth(ctrl), dense = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3));
    for (let k = 0; k < n; k++) dense.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]);
  }
  dense.push(pts[pts.length - 1]);
  dense.forEach(([x, y], i) => { const r = radius(i / (dense.length - 1)); t.ellipse(x, y, r, r, key); });
}
// crayon texture: streaks of lighter/darker colour inside a filled area
function hatch(key, light, dark, seed) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const g = t.grid;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y][x] !== key) continue;
    const stripe = (x * 2 + y) % 5;
    if (stripe === 0 && rnd() < 0.75) g[y][x] = light;
    else if (dark && stripe === 3 && rnd() < 0.25) g[y][x] = dark;
  }
}

// the tall S: head top right, down the left, bulge right, tail sweeping left
const S = [[50, 29], [40, 24], [30, 26], [24, 36], [24, 48], [30, 58], [43, 64], [53, 73], [54, 86], [47, 95], [33, 99], [19, 99], [6, 95]];
const girth = u => (u < 0.12 ? 6 : u < 0.62 ? 6.6 : 6.6 - (u - 0.62) / 0.38 * 5.6);

function draw(talking) {
  t.clear();
  // wings on a short stalk from the back: two holly leaves
  t.line(25, 22, 26, 17, 'q');
  // holly leaves: sharp points with concave edges between them
  t.polygon([[8, 15], [13, 13], [11, 8], [16, 10], [17, 5], [20, 9], [23, 4], [24, 10], [26, 19], [21, 17], [20, 21], [16, 18], [13, 21], [13, 17]], 'p');
  t.polygon([[24, 8], [26, 4], [28, 6], [30, 1], [32, 5], [35, 4], [34, 9], [38, 12], [34, 13], [35, 17], [31, 15], [28, 19], [26, 18]], 'p');
  hatch('p', 'q', 'P', 7);
  // the S body and the crocodile head
  stroke(S, girth, 'g');
  t.polygon([[43, 23], [54, 22], [70, 26], [71, 31], [53, 33], [53, 36], [69, 36], [68, 39], [52, 44], [45, 39]], 'g');
  t.ellipse(68, 25, 2.8, 2.4, 'g');                                   // nostril bump
  // the lumpy beefy arm hanging from the back, fist at the bottom
  const arm = [[4, 31], [9, 29], [15, 29], [20, 31], [21, 35], [19, 39], [15, 42], [12, 43], [11, 47], [12, 51], [11, 54], [6, 55], [3, 52], [1, 47], [2, 40], [2, 35]];
  t.polygon(arm, 'a');
  for (const [x, y, r] of [[6, 31, 3], [12, 30, 3], [17, 32, 3], [4, 38, 2.5], [3, 45, 2], [8, 52, 3]]) t.ellipse(x, y, r, r, 'a');   // muscle lumps
  hatch('a', 'n', 'A', 3);
  // mouth: open jaw (wider when talking)
  const drop = talking ? 3 : 0;
  t.polygon([[51, 31], [72, 30], [70, 36 + drop], [52, 37 + drop]], '.');
  t.polygon([[51, 32], [71, 31], [69, 36 + drop], [52, 37 + drop]], 'r');
  hatch('g', 'h', 'G', 11);
  t.outline('k');
  // arm muscle lines and knuckles
  t.polyline([[8, 34], [11, 36], [14, 35]], 'A'); t.polyline([[5, 41], [8, 43], [10, 42]], 'A');
  for (const x of [4, 7, 10]) t.line(x, 53, x, 55, 'k');
  // consummate V's: scales on the chest...
  for (const [x, y] of [[26, 36], [29, 38], [23, 41], [27, 42], [30, 44], [24, 46], [28, 48], [26, 52], [30, 53]]) {
    t.set(x - 1, y - 1, 'k'); t.set(x, y, 'k'); t.set(x + 1, y - 1, 'k');
  }
  // ...teeth: two down from the top jaw, three up from the bottom
  const tooth = (x, y, dir) => { t.set(x - 1, y, 'S'); t.set(x, y, 'S'); t.set(x + 1, y, 'S'); t.set(x, y + dir, 'S'); };
  for (const x of [60, 66]) tooth(x, 32, 1);                          // two V's down from the top jaw
  for (const x of [56, 62, 68]) tooth(x, 36 + drop, -1);              // three V's up from the bottom
  if (talking) { t.set(72, 32, 'f'); t.set(73, 33, 'F'); t.set(72, 34, 'F'); t.set(73, 35, 'f'); t.set(72, 36, 'f'); }
  // three tail ridges, outlined green triangles standing on the tail
  for (const [x, y] of [[16, 92], [25, 90], [34, 87]]) {
    t.polygon([[x - 3, y + 2], [x + 1, y - 5], [x + 3, y + 1]], 'g');
    t.polyline([[x - 3, y + 2], [x + 1, y - 5], [x + 3, y + 1]], 'k');
  }
  // eyes: two dots floating above the snout, and the check-mark V eyebrow
  for (const [x, y] of [[54, 14], [59, 16]]) { t.fillRect(x - 1, y - 1, 4, 4, 'x'); t.fillRect(x, y, 2, 2, 'k'); }
  t.polyline([[54, 2], [56, 10], [63, 1]], 'x'); t.polyline([[55, 2], [57, 10], [64, 1]], 'x');
  t.polyline([[54, 3], [56, 11], [63, 2]], 'k');
  // black stick legs with L feet pointing right
  for (const x of [22, 37]) {
    t.fillRect(x - 1, 103, 3, 15, 'x'); t.fillRect(x - 1, 117, 13, 3, 'x');
    t.line(x, 104, x, 118, 'k'); t.line(x, 118, x + 11, 118, 'k');
  }
}

draw(false); t.frames[0].name = 'idle';
t.use(t.addFrame('talk')); draw(true);
fs.writeFileSync(path.join(__dirname, '../../../sprites/trogdor.json'), t.stringify());
console.log('wrote sprites/trogdor.json');
