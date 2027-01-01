#!/usr/bin/env node
"use strict";
// Render a sprite JSON to a zoomed preview PNG (no dependencies).
//
//   node tools/pixel/render.js sprites/trogdor.json /tmp/trogdor.png [--scale 8] [--frame 0|all] [--grid] [--bg #0a0d20] [--crop x,y,w,h]
//
// --frame all lays the frames out side by side. Transparent pixels show a
// checkerboard unless --bg gives a backdrop colour (e.g. the night sky).
// --crop renders only that part of the sprite (sprite pixels), for close-ups.

const fs = require('fs');
const zlib = require('zlib');
const PixelSprite = require('./pixel');

function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

function render(sprite, { scale = 8, frames = [0], grid = false, bg = null, gap = 4 } = {}) {
  const fw = sprite.width * scale, fh = sprite.height * scale;
  const W = frames.length * fw + (frames.length - 1) * gap * scale, H = fh;
  const out = new Uint8ClampedArray(W * H * 4);
  const bgRgb = bg && [1, 3, 5].map(i => parseInt(bg.slice(i, i + 2), 16));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {           // backdrop
    const c = bgRgb || (((x >> 3) + (y >> 3)) & 1 ? [58, 58, 66] : [40, 40, 48]);
    out.set([...c, 255], (y * W + x) * 4);
  }
  frames.forEach((f, i) => {
    const px = sprite.rgba(f), ox = i * (fw + gap * scale);
    for (let y = 0; y < sprite.height; y++) for (let x = 0; x < sprite.width; x++) {
      const s = (y * sprite.width + x) * 4, a = px[s + 3] / 255;
      if (!a) continue;
      for (let yy = 0; yy < scale; yy++) for (let xx = 0; xx < scale; xx++) {
        const d = ((y * scale + yy) * W + ox + x * scale + xx) * 4;
        for (let k = 0; k < 3; k++) out[d + k] = px[s + k] * a + out[d + k] * (1 - a);
      }
    }
    if (grid && scale >= 4) {                                          // faint pixel grid
      for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
        if (x % scale && y % scale) continue;
        const d = (y * W + ox + x) * 4;
        for (let k = 0; k < 3; k++) out[d + k] = out[d + k] * 0.8 + 255 * 0.2;
      }
    }
  });
  return png(W, H, out);
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = name => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
  const flag = name => { const i = args.indexOf(name); return i >= 0 ? !!args.splice(i, 1) : false; };
  const scale = Number(opt('--scale') || 8), frameArg = opt('--frame') || '0', bg = opt('--bg') || null;
  const grid = flag('--grid');
  const [input, output] = args;
  if (!input || !output) {
    console.error('Usage: node tools/pixel/render.js <sprite.json> <out.png> [--scale 8] [--frame 0|all] [--grid] [--bg #rrggbb]');
    process.exit(1);
  }
  let sprite = PixelSprite.fromJSON(fs.readFileSync(input, 'utf8'));
  const crop = opt('--crop');
  if (crop) {                                   // cut the frames down to the crop box
    const [cx, cy, cw, ch] = crop.split(',').map(Number);
    const j = sprite.toJSON();
    sprite = new PixelSprite({ ...j, width: cw, height: ch, anchor: null,
      frames: j.frames.map(f => ({ name: f.name, rows: sprite.use(j.frames.indexOf(f)).copyRegion(cx, cy, cw, ch).rows })) });
  }
  const frames = frameArg === 'all' ? sprite.frames.map((_, i) => i) : [Number(frameArg)];
  fs.writeFileSync(output, render(sprite, { scale, frames, grid, bg }));
  console.log(`${output}: ${sprite.name} ${sprite.width}x${sprite.height}, ${frames.length} frame(s) at ${scale}x`);
}

module.exports = { render, png };
