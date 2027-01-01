"use strict";
// Run: node --test
const test = require('node:test');
const assert = require('node:assert');
const PixelSprite = require('../tools/pixel/pixel');
const { render } = require('../tools/pixel/render');

const rows = s => s.grid.map(r => r.join(''));
const small = () => new PixelSprite({ name: 't', width: 5, height: 4, palette: { a: '#ff0000', b: '#00ff00' } });

test('size is capped at 320x256 (Amiga PAL low-res)', () => {
  assert.doesNotThrow(() => new PixelSprite({ width: 320, height: 256 }));
  assert.throws(() => new PixelSprite({ width: 321, height: 10 }), /max size/);
  assert.throws(() => new PixelSprite({ width: 10, height: 257 }), /max size/);
  assert.throws(() => new PixelSprite({ width: 0, height: 10 }), /positive integers/);
});

test('set/get with bounds and palette checks', () => {
  const s = small();
  s.set(1, 1, 'a').set(99, 99, 'a');            // out of bounds is ignored
  assert.strictEqual(s.get(1, 1), 'a');
  assert.strictEqual(s.get(-1, 0), '.');
  assert.throws(() => s.set(0, 0, 'z'), /unknown palette key/);
  assert.throws(() => s.setColor('.', '#000000'), /bad palette key/);
  assert.throws(() => s.setColor('c', 'red'), /bad colour/);
});

test('line, rect, fillRect and flood fill', () => {
  const s = small();
  s.line(0, 0, 4, 3, 'a');
  assert.deepStrictEqual(rows(s), ['a....', '.a...', '..aa.', '....a']);   // y = 0, .75, 1.5, 2.25, 3 rounded
  s.clear().rect(0, 0, 5, 4, 'a').fill(2, 2, 'b');
  assert.deepStrictEqual(rows(s), ['aaaaa', 'abbba', 'abbba', 'aaaaa']);
  s.clear().fillRect(1, 1, 2, 2, 'b');
  assert.deepStrictEqual(rows(s), ['.....', '.bb..', '.bb..', '.....']);
});

test('ellipse, polygon, mirror, flip, shift, outline, replace', () => {
  const s = new PixelSprite({ width: 7, height: 7, palette: { a: '#ffffff', o: '#000000' } });
  s.ellipse(3, 3, 2, 2, 'a');
  assert.strictEqual(rows(s)[3], '.aaaaa.');
  s.outline('o');
  assert.strictEqual(rows(s)[3], 'oaaaaao');
  const p = new PixelSprite({ width: 6, height: 3, palette: { a: '#ffffff' } });
  p.set(0, 0, 'a').set(1, 1, 'a').mirrorX();
  assert.deepStrictEqual(rows(p), ['a....a', '.a..a.', '......']);
  p.clear().set(0, 0, 'a').flipX();
  assert.strictEqual(rows(p)[0], '.....a');
  p.shift(-5, 1);
  assert.deepStrictEqual(rows(p), ['......', 'a.....', '......']);
  const q = new PixelSprite({ width: 5, height: 5, palette: { a: '#ffffff', b: '#000000' } });
  q.polygon([[0, 0], [5, 0], [0, 5]], 'a').replace('a', 'b');
  assert.strictEqual(rows(q)[0], 'bbbbb');
  assert.strictEqual(rows(q)[4], 'b....');
});

test('frames: add, duplicate, use, remove', () => {
  const s = small();
  s.set(0, 0, 'a');
  const copy = s.duplicateFrame(0, 'copy');
  s.use(copy).set(1, 0, 'b');
  assert.deepStrictEqual(s.frames.map(f => f.grid[0].join('')), ['a....', 'ab...']);
  s.removeFrame(0);
  assert.strictEqual(s.frames.length, 1);
  assert.throws(() => s.removeFrame(0), /at least one frame/);
});

test('JSON round trip keeps pixels, palette, frames and anchor; one row per line', () => {
  const s = small();
  s.anchor = [2, 3];
  s.set(0, 0, 'a').set(4, 3, 'b');
  s.duplicateFrame();
  const text = s.stringify();
  assert.match(text, /\n        "a\.\.\.\."/);          // pixel rows each on their own line
  const back = PixelSprite.fromJSON(text);
  assert.deepStrictEqual(back.toJSON(), s.toJSON());
  assert.throws(() => PixelSprite.fromJSON({ width: 2, height: 1, frames: [{ rows: ['xy'] }] }), /unknown key/);
});

test('rgba and PNG preview', () => {
  const s = small();
  s.setColor('c', '#0000ff80').set(0, 0, 'a').set(1, 0, 'c');
  const px = s.rgba();
  assert.deepStrictEqual([...px.slice(0, 8)], [255, 0, 0, 255, 0, 0, 255, 128]);
  assert.deepStrictEqual([...px.slice(8, 12)], [0, 0, 0, 0]);
  const png = render(s, { scale: 4, grid: true });
  assert.deepStrictEqual([...png.slice(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.strictEqual(png.readUInt32BE(16), 20);          // IHDR width = 5 * 4
});

test('regions: copy, clear, paste (transparent and opaque), across frames', () => {
  const s = new PixelSprite({ width: 6, height: 4, palette: { a: '#ff0000', b: '#00ff00' } });
  s.fillRect(0, 0, 6, 4, 'b').fillRect(1, 1, 2, 1, 'a');
  const r = s.copyRegion(0, 1, 4, 1);
  assert.deepStrictEqual(r, { width: 4, height: 1, rows: ['baab'] });
  s.clearRegion(0, 1, 4, 1);
  assert.strictEqual(rows(s)[1], '....bb');
  s.pasteRegion({ width: 3, height: 1, rows: ['a.a'] }, 3, 0);
  assert.strictEqual(rows(s)[0], 'bbbaba');                 // '.' keeps what was underneath
  s.pasteRegion({ width: 3, height: 1, rows: ['a.a'] }, 3, 0, { opaque: true });
  assert.strictEqual(rows(s)[0], 'bbba.a');
  s.use(s.addFrame('two')).pasteRegion(r, 2, 3);            // clipboard survives a frame switch
  assert.strictEqual(rows(s)[3], '..baab');
  assert.strictEqual(s.copyRegion(4, 3, 4, 1).rows[0], 'ab..');   // outside the sprite reads as empty
});
