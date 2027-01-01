#!/usr/bin/env node
"use strict";
// One-off script that drew the initial DeLorean art (#20). sprites/delorean.json
// is the source of truth now; edit it in tools/pixel/editor.html instead of
// re-running this over hand edits.
const fs = require('fs');
const path = require('path');
const PixelSprite = require('../pixel');

const W = 56, H = 20;
const d = new PixelSprite({
  name: 'delorean', width: W, height: H, anchor: [28, 19],   // between the wheels, on the road
  palette: {
    k: '#121419',   // outline / tyres
    S: '#b9c0ca',   // brushed steel
    s: '#808894',   // steel shade
    H: '#eef1f5',   // highlight
    b: '#25282f',   // black trim / louvres
    g: '#263650', G: '#6a88b8',   // glass + reflection
    h: '#a3a9b3',   // hubcap
    y: '#fff1bf',   // headlight
    r: '#d4342b',   // tail light
    o: '#c8752f',   // rear vents / coils
    w: '#f1f1ee',   // the fusion unit on the back
    e: '#8fdcff', E: '#ffffff',   // time-circuit arcs
  },
});

function car(spin) {
  d.clear();
  // low wedge: long flat hood, steep screen, short roof, long louvred rear slope
  d.polygon([[1, 12], [2, 10], [19, 7], [23, 3], [32, 3], [49, 8], [55, 8], [55, 15], [1, 15]], 'S');
  // glass: steep windscreen and the two-part side window
  d.polygon([[19.5, 7.5], [23.5, 3.8], [25.5, 3.8], [25.5, 8]], 'g');
  d.polygon([[26.5, 3.8], [31.5, 3.8], [37, 8], [26.5, 8]], 'g');
  d.line(22, 6, 23, 5, 'G'); d.set(28, 5, 'G');
  // rear louvres across the slope
  for (let x = 34; x <= 46; x += 3) d.line(x, 4 + (x - 32) * 0.29, x + 1, 5 + (x - 32) * 0.29, 'b');
  // shading on the lower body, black sill stripe, steel highlight on the shoulder
  d.fillRect(2, 13, 53, 2, 's');
  d.line(2, 12, 54, 12, 'b');
  d.polyline([[3, 10], [18, 7.5]], 'H'); d.line(23, 3, 31, 3, 'H');
  // door seam and handle
  d.line(26, 8, 27, 14, 's'); d.line(38, 8, 38, 14, 's'); d.set(35, 10, 'b');
  // lights: headlight at the nose, tail light and vents at the back
  d.fillRect(1, 10, 2, 2, 'y');
  d.fillRect(54, 9, 1, 3, 'r');
  d.fillRect(49, 13, 5, 1, 'o');
  // the fusion unit and coils on the rear deck
  d.fillRect(50, 5, 4, 3, 'w'); d.set(51, 4, 'w'); d.set(52, 4, 'w');
  d.line(47, 7, 49, 7, 'o');
  d.outline('k');
  // wheels (tyre, hubcap, a spoke that turns)
  for (const cx of [11, 45]) {
    d.ellipse(cx, 16, 3, 3, 'k');
    d.ellipse(cx, 16, 1, 1, 'h');
    const [dx, dy] = spin ? [1, 1] : [1, -1];
    d.set(cx + dx, 16 + dy, 'k'); d.set(cx - dx, 16 - dy, 'k');
  }
}

car(0); d.frames[0].name = 'drive 1';
d.use(d.addFrame('drive 2')); car(1);
// charging: blue arcs crawl over the body before the jump
d.use(d.addFrame('charge')); car(0);
d.polyline([[5, 8], [8, 6], [10, 8], [13, 5]], 'e');
d.polyline([[22, 2], [25, 0], [27, 2], [31, 0], [33, 2]], 'e');
d.polyline([[46, 4], [49, 1], [52, 3], [54, 1]], 'e');
d.set(25, 0, 'E'); d.set(49, 1, 'E'); d.set(8, 6, 'E');

const out = path.join(__dirname, '../../../sprites/delorean.json');
fs.writeFileSync(out, d.stringify());
console.log('wrote', out);
