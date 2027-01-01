#!/usr/bin/env node
"use strict";
// One-off script that drew the initial Trogdor art (#19). sprites/trogdor.json
// is the source of truth now; edit it in tools/pixel/editor.html instead of
// re-running this over hand edits.
const fs = require('fs');
const path = require('path');
const PixelSprite = require('../pixel');

const W = 48, H = 42;
const t = new PixelSprite({
  name: 'trogdor', width: W, height: H, anchor: [22, 41],   // feet centre stands on the roof
  palette: {
    k: '#0c1609',   // outline
    d: '#2c6a24',   // shade
    g: '#4f9e3c',   // body
    G: '#86cc5a',   // highlight
    S: '#e9e1bf',   // spikes / claws / teeth
    w: '#ffffff', p: '#101010',
    r: '#9c1c1c',   // mouth
    f: '#ff8a1f', F: '#ffe14d',
  },
});

function body() {
  t.clear();
  // tail: a thick curve sweeping down-left from the hips
  t.polygon([[13, 28], [6, 31], [2, 36], [1, 38], [5, 36], [9, 34], [15, 33]], 'g');
  // torso and belly
  t.ellipse(20, 27, 10, 8, 'g');
  // neck up to the head
  t.polygon([[24, 22], [29, 11], [35, 9], [33, 18], [28, 26]], 'g');
  // head and snout, facing right
  t.ellipse(35, 11, 6, 5, 'g');
  t.polygon([[37, 7], [46, 10], [46, 14], [38, 16]], 'g');
  // back legs and feet with claws
  t.fillRect(14, 31, 5, 7, 'g'); t.fillRect(23, 31, 5, 7, 'g');
  t.fillRect(13, 37, 7, 2, 'g'); t.fillRect(22, 37, 7, 2, 'g');
  // THE beefy arm: out of the back, elbow out, fist raised high
  t.polygon([[12, 22], [6, 15], [4, 11], [8, 9], [11, 14], [17, 20]], 'g');     // upper arm
  t.ellipse(6, 12, 4, 3, 'g');                                                  // bicep
  t.polygon([[4, 11], [7, 4], [11, 1], [13, 4], [9, 11]], 'g');                 // forearm
  t.fillRect(9, 0, 6, 5, 'g'); t.fillRect(10, 5, 4, 1, 'g');                  // fist
  // small bat wing
  t.polygon([[22, 18], [27, 14], [31, 16], [29, 17], [30, 20], [27, 19], [26, 22]], 'd');
  // shading: underside, legs, far leg darker
  t.fillRect(23, 31, 5, 8, 'd'); t.fillRect(22, 37, 7, 2, 'd');
  t.polyline([[12, 32], [20, 35], [27, 32]], 'd');
  // highlights on back, bicep and head
  t.polyline([[15, 21], [20, 20], [24, 21]], 'G');
  t.polyline([[3, 11], [5, 9], [7, 9]], 'G'); t.set(8, 6, 'G');
  t.polyline([[32, 7], [36, 6], [39, 7]], 'G');
  t.outline('k');
  // spikes along the spine: neck -> back -> tail (on top of the outline)
  for (const [x, y] of [[30, 8], [28, 13], [26, 17], [21, 19], [16, 19], [6, 28], [4, 32]]) {
    t.set(x, y - 1, 'S'); t.set(x - 1, y, 'S'); t.set(x, y, 'S');
  }
  // claws and knuckles
  for (const x of [13, 15, 17, 22, 24, 26]) t.set(x, 39, 'S');
  t.set(15, 1, 'S'); t.set(15, 3, 'S');                  // knuckles
  t.line(11, 2, 14, 2, 'd'); t.line(12, 4, 14, 4, 'd');   // finger creases
  t.set(10, 1, 'G');
  // eye with a grumpy brow
  t.fillRect(36, 9, 2, 2, 'w'); t.set(37, 10, 'p');
  t.line(35, 8, 38, 9, 'k');
  // nostril
  t.set(44, 11, 'k');
}

// Drawn 2 px high; move the finished frame down and close the fist's top edge.
function finish() {
  t.shift(0, 2);
  t.line(9, 1, 14, 1, 'k');
}

// frame 0: idle, mouth shut with a fang
body();
t.line(39, 14, 46, 13, 'k'); t.set(42, 15, 'S');
finish();
t.frames[0].name = 'idle';

// frame 1: talking, jaw dropped with a lick of fire
t.use(t.addFrame('talk'));
body();
t.polygon([[38, 13], [47, 13], [47, 17], [39, 17]], 'r');
t.line(38, 13, 47, 13, 'k'); t.line(39, 17, 47, 17, 'k');
t.set(41, 14, 'S'); t.set(44, 14, 'S'); t.set(43, 16, 'S');
t.set(47, 14, 'f'); t.set(47, 15, 'F'); t.set(47, 16, 'f');
finish();

const out = path.join(__dirname, '../../../sprites/trogdor.json');
fs.writeFileSync(out, t.stringify());
console.log('wrote', out);
