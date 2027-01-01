#!/usr/bin/env node
"use strict";
// One-off script that drew the Trogdor art (#19, redrawn at 128x112 and shown
// 1:1). sprites/trogdor.json is the source of truth; edit it in
// tools/pixel/editor.html instead of re-running this over hand edits.
//
// Drawn the classic way: start with an S (a slightly different kind of S),
// consummate V's for the spikes, tail ridges and teeth, a beefy arm in skin
// colour, purple bat wings, black stick legs, and the eyes floating above the
// head: friendly, until the angry V eyebrow goes on.
const fs = require('fs');
const path = require('path');
const PixelSprite = require('../pixel');

const W = 128, H = 112;
const t = new PixelSprite({
  name: 'trogdor', width: W, height: H, anchor: [69, 111],
  palette: {
    k: '#0b1408',                               // outline, stick legs, eyebrow
    g: '#3f9a2c', G: '#7dd04f', d: '#2a6a1c',   // dragon green, highlight, shade
    S: '#f3ecd2',                               // teeth
    a: '#e8ac84', A: '#c0825c', n: '#f8d2b4', N: '#9c6446',   // arm: skin, shade, light, deep shade
    p: '#7b3fb5', P: '#a970e0', q: '#4b2277',   // wings: membrane, light, bones
    w: '#ffffff', e: '#101010',
    x: '#56664f',                               // faint rim so black parts read on the night sky
    r: '#8e1616', f: '#ff8a1f', F: '#ffe14d',
  },
});

// Chaikin-smoothed stroke of stamped discs: one thick, tapering brush line.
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
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let k = 0; k < n; k++) dense.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]);
  }
  dense.push(pts[pts.length - 1]);
  dense.forEach(([x, y], i) => { const r = radius(i / (dense.length - 1)); t.ellipse(x, y, r, r, key); });
}
function thickLine(x0, y0, x1, y1, w, key) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
  for (let i = 0; i <= n; i++) t.ellipse(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, w / 2, w / 2, key);
}
const vee = (x, y, w, h, key, up = true) => {
  const tip = up ? y - h : y + h;
  t.line(x - w, y, x, tip, key).line(x, tip, x + w, y, key);
};

// The S: head end top right, belly in the middle, tail bottom left.
const S = [[94, 34], [72, 26], [50, 28], [40, 40], [50, 52], [70, 62], [80, 73], [72, 83], [50, 87], [27, 85], [13, 79], [8, 69]];
const girth = u => 4.5 + 8 * Math.sin(Math.min(1, Math.max(0, (u - 0.08) / 0.78)) * Math.PI) ** 0.8 - (u > 0.86 ? (u - 0.86) * 16 : 0);

function wings() {
  // bat wing rising from the back of the neck: light membrane with a curved
  // trailing edge between the fingers, dark finger bones
  const root = [62, 27], tips = [[40, 9], [55, 2], [73, 6]];
  t.polygon([root, [38, 22], tips[0], [45, 15], [49, 13], tips[1], [60, 12], [64, 11], tips[2], [74, 14], [78, 22], [70, 28]], 'P');
  t.polygon([root, [38, 22], tips[0], [47, 17], [52, 19]], 'p');               // shaded panel near the body
  t.polygon([root, tips[1], [60, 14], [62, 20]], 'p');
  for (const tip of tips) thickLine(root[0], root[1], tip[0], tip[1], 1.8, 'q');   // finger bones
  t.ellipse(root[0], root[1], 3, 2.5, 'q');
}
function arm() {
  // THE beefy arm out of the back: deltoid, huge bicep, thick forearm, big fist
  t.ellipse(42, 36, 9, 8, 'a');                                   // shoulder
  t.ellipse(28, 28, 11, 9, 'a');                                  // bicep
  t.polygon([[16, 30], [15, 16], [20, 10], [31, 10], [30, 20], [27, 30]], 'a');   // forearm
  t.ellipse(23, 8, 9, 7, 'a');                                    // fist
  // shading: underside of bicep and forearm, knuckles, light on top
  t.polygon([[20, 34], [30, 37], [40, 43], [48, 42], [38, 38], [27, 33]], 'A');
  t.polygon([[15, 18], [17, 30], [19, 30], [18, 18]], 'A');
  t.ellipse(25, 24, 6, 3, 'n'); t.ellipse(40, 31, 4, 2, 'n'); t.ellipse(20, 4, 4, 2, 'n');
  for (const x of [17, 22, 27]) t.line(x, 9, x + 2, 13, 'N');    // finger creases
  t.line(31, 7, 31, 12, 'N');                                      // thumb
}

function draw(talking) {
  t.clear();
  wings();
  stroke(S, girth, 'g');
  // head: chunky, snout pointing right
  t.ellipse(96, 34, 12, 10, 'g');
  t.polygon([[98, 26], [125, 32], [125, 41], [100, 46]], 'g');
  // belly shade on the inner curve, highlight along the back
  stroke([[46, 38], [56, 49], [72, 58], [78, 70]], () => 2.2, 'd');
  stroke([[86, 26], [70, 25], [54, 27], [44, 35]], () => 1.2, 'G');
  stroke([[88, 27], [100, 26], [112, 30]], () => 1, 'G');
  arm();
  // consummate V spikes (outlined by the outline pass)
  const up = (x, y, s = 1) => t.polygon([[x - 5 * s, y + 3], [x, y - 8 * s], [x + 5 * s, y + 3]], 'g');
  const out = (x, y, dir) => t.polygon([[x - 3 * dir, y - 5], [x + 8 * dir, y], [x - 3 * dir, y + 5]], 'g');
  [[82, 24], [90, 24]].forEach(([x, y]) => up(x, y, 0.8));        // behind the head
  [[36, 46, -1], [38, 58, -1]].forEach(([x, y, dir]) => out(x, y, dir));   // outer curve
  [[88, 66, 1], [88, 78, 1]].forEach(([x, y, dir]) => out(x, y, dir));     // belly curve
  [[62, 78], [48, 78], [34, 76], [22, 72]].forEach(([x, y]) => up(x, y));  // tail ridges
  t.outline('k');
  // light V inside each ridge
  for (const [x, y] of [[82, 24], [90, 24], [62, 78], [48, 78], [34, 76], [22, 72]]) vee(x, y, 2, 4, 'G');
  // black stick legs with three-toed feet
  for (const x of [62, 77]) {
    thickLine(x, 90, x - 1, 106, 4, 'x');                                       // rim
    thickLine(x - 1, 107, x - 7, 110, 3, 'x'); thickLine(x - 1, 107, x + 5, 110, 3, 'x');
    thickLine(x, 90, x - 1, 106, 2.4, 'k');
    thickLine(x - 1, 107, x - 7, 110, 1.6, 'k'); thickLine(x - 1, 107, x + 5, 110, 1.6, 'k'); thickLine(x - 1, 107, x - 1, 110, 1.6, 'k');
  }
  // mouth with consummate-V teeth
  if (talking) {
    t.polygon([[102, 38], [126, 36], [126, 46], [104, 46]], 'r');
    t.line(102, 38, 126, 36, 'k'); t.line(104, 46, 126, 46, 'k');
    for (const x of [108, 114, 120]) t.polygon([[x - 2, 38], [x, 43], [x + 2, 38]], 'S');
    for (const x of [111, 117, 123]) t.polygon([[x - 2, 46], [x, 41], [x + 2, 46]], 'S');
    t.fillRect(126, 38, 2, 7, 'f'); t.fillRect(126, 40, 2, 3, 'F');
  } else {
    t.line(102, 40, 125, 38, 'k');
    for (const x of [108, 114, 120]) t.polygon([[x - 2, 39], [x, 44], [x + 2, 39]], 'S');
  }
  t.ellipse(120, 32, 1, 1, 'k');                                   // nostril
  // the eyes float above the head: two rings with dot irises...
  for (const cx of [90, 103]) {
    t.ellipse(cx, 15, 6.2, 6.2, 'x');                                            // rim
    t.ellipse(cx, 15, 5, 5, 'k');
    t.ellipse(cx, 15, 3.6, 3.6, 'w');
    t.ellipse(cx + 1.5, 16, 1.2, 1.2, 'e');
  }
  // ...friendly, until the angry V eyebrow goes on
  thickLine(83, 6, 96.5, 12.5, 4.2, 'x'); thickLine(96.5, 12.5, 110, 6, 4.2, 'x');   // rim
  thickLine(83, 6, 96.5, 12.5, 2.4, 'k');
  thickLine(96.5, 12.5, 110, 6, 2.4, 'k');
}

draw(false); t.frames[0].name = 'idle';
t.use(t.addFrame('talk')); draw(true);
fs.writeFileSync(path.join(__dirname, '../../../sprites/trogdor.json'), t.stringify());
console.log('wrote sprites/trogdor.json');
