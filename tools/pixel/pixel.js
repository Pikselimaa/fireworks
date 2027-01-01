// pixel.js: tiny pixel-art model + drawing API (no dependencies).
// Works in Node (require) and the browser (window.PixelSprite).
//
// Sprite JSON format (sprites/*.json), one character per pixel:
//   {
//     "name": "trogdor", "width": 64, "height": 48, "anchor": [32, 47],
//     "palette": { ".": null, "k": "#10140c", "g": "#3f9b3a" },
//     "frames": [ { "name": "idle", "rows": ["..kk..", ...] } ]
//   }
// "." is always transparent. Colours are #rrggbb or #rrggbbaa. Sprites are
// capped at 320x256 (Amiga PAL low-res; VGA mode 13h was 320x200).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PixelSprite = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_W = 320, MAX_H = 256;
  const EMPTY = '.';
  const KEY_RE = /^[!-~]$/;          // any printable ASCII except space

  class PixelSprite {
    constructor({ name = 'sprite', width, height, palette = {}, frames, anchor = null } = {}) {
      if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
        throw new Error('width and height must be positive integers');
      }
      if (width > MAX_W || height > MAX_H) throw new Error(`max size is ${MAX_W}x${MAX_H}`);
      this.name = name;
      this.width = width;
      this.height = height;
      this.anchor = anchor;
      this.palette = { [EMPTY]: null };
      for (const [key, color] of Object.entries(palette)) if (key !== EMPTY) this.setColor(key, color);
      this.frames = [];
      (frames && frames.length ? frames : [{ name: 'frame 1' }]).forEach(f => this.addFrame(f.name, f.rows));
      this.current = 0;
    }

    // ---- palette ----------------------------------------------------------
    setColor(key, color) {
      if (!KEY_RE.test(key) || key === EMPTY) throw new Error(`bad palette key: ${JSON.stringify(key)}`);
      if (!/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)) throw new Error(`bad colour for ${key}: ${color}`);
      this.palette[key] = color.toLowerCase();
      return this;
    }
    // Next unused printable key, for adding colours from a UI.
    freeKey() {
      const order = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#@%&*+=-~^!?$:;<>/|';
      for (const k of order) if (!(k in this.palette)) return k;
      throw new Error('palette full');
    }

    // ---- frames -----------------------------------------------------------
    addFrame(name, rows) {
      const grid = [];
      for (let y = 0; y < this.height; y++) {
        const row = rows && rows[y] !== undefined ? [...rows[y]] : [];
        if (row.length > this.width) throw new Error(`frame "${name}" row ${y} is wider than ${this.width}`);
        while (row.length < this.width) row.push(EMPTY);
        for (const k of row) if (!(k in this.palette)) throw new Error(`frame "${name}" uses unknown key ${JSON.stringify(k)}`);
        grid.push(row);
      }
      if (rows && rows.length > this.height) throw new Error(`frame "${name}" has more than ${this.height} rows`);
      this.frames.push({ name: name || `frame ${this.frames.length + 1}`, grid });
      return this.frames.length - 1;
    }
    duplicateFrame(i = this.current, name) {
      return this.addFrame(name || `${this.frames[i].name} copy`, this.frames[i].grid.map(r => r.join('')));
    }
    removeFrame(i) {
      if (this.frames.length === 1) throw new Error('a sprite needs at least one frame');
      this.frames.splice(i, 1);
      this.current = Math.min(this.current, this.frames.length - 1);
    }
    use(i) {
      if (!this.frames[i]) throw new Error(`no frame ${i}`);
      this.current = i;
      return this;
    }
    get grid() { return this.frames[this.current].grid; }

    // ---- pixels -----------------------------------------------------------
    inside(x, y) { return x >= 0 && y >= 0 && x < this.width && y < this.height; }
    get(x, y) { return this.inside(x, y) ? this.grid[y][x] : EMPTY; }
    set(x, y, key) {
      x = Math.round(x); y = Math.round(y);
      if (!(key in this.palette)) throw new Error(`unknown palette key ${JSON.stringify(key)}`);
      if (this.inside(x, y)) this.grid[y][x] = key;
      return this;
    }
    clear(key = EMPTY) { return this.fillRect(0, 0, this.width, this.height, key); }

    // ---- shapes -----------------------------------------------------------
    line(x0, y0, x1, y1, key) {                 // Bresenham, inclusive
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        this.set(x0, y0, key);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
      return this;
    }
    // Connected line through a list of [x, y] points.
    polyline(points, key) {
      for (let i = 1; i < points.length; i++) this.line(...points[i - 1], ...points[i], key);
      return this;
    }
    rect(x, y, w, h, key) {
      this.line(x, y, x + w - 1, y, key).line(x, y + h - 1, x + w - 1, y + h - 1, key);
      return this.line(x, y, x, y + h - 1, key).line(x + w - 1, y, x + w - 1, y + h - 1, key);
    }
    fillRect(x, y, w, h, key) {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, key);
      return this;
    }
    // Ellipse centred on (cx, cy); filled or outline.
    ellipse(cx, cy, rx, ry, key, filled = true) {
      const inside = (x, y) => ((x - cx) / (rx + 0.5)) ** 2 + ((y - cy) / (ry + 0.5)) ** 2 <= 1;
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          if (!inside(x, y)) continue;
          // outline: inside pixels with a 4-neighbour outside
          if (filled || !inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1)) {
            this.set(x, y, key);
          }
        }
      }
      return this;
    }
    // Filled polygon (even-odd scanline) from [x, y] points.
    polygon(points, key) {
      const ys = points.map(p => p[1]);
      for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
        const xs = [];
        for (let i = 0; i < points.length; i++) {
          const [x0, y0] = points[i], [x1, y1] = points[(i + 1) % points.length];
          if ((y0 <= y + 0.5 && y1 > y + 0.5) || (y1 <= y + 0.5 && y0 > y + 0.5)) {
            xs.push(x0 + (y + 0.5 - y0) / (y1 - y0) * (x1 - x0));
          }
        }
        xs.sort((a, b) => a - b);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.set(x, y, key);
        }
      }
      return this;
    }
    // 4-way flood fill from (x, y).
    fill(x, y, key) {
      const target = this.get(x, y);
      if (!this.inside(x, y) || target === key) return this;
      const stack = [[x, y]];
      while (stack.length) {
        const [px, py] = stack.pop();
        if (!this.inside(px, py) || this.grid[py][px] !== target) continue;
        this.grid[py][px] = key;
        stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
      }
      return this;
    }

    // ---- whole-frame helpers ------------------------------------------------
    replace(from, to) {
      for (const row of this.grid) for (let x = 0; x < row.length; x++) if (row[x] === from) row[x] = to;
      return this;
    }
    flipX() { this.grid.forEach(r => r.reverse()); return this; }
    // Copy the left half, mirrored, onto the right half (symmetric sprites).
    mirrorX() {
      for (const r of this.grid) for (let x = 0; x < this.width >> 1; x++) r[this.width - 1 - x] = r[x];
      return this;
    }
    shift(dx, dy) {
      const old = this.grid.map(r => r.slice());
      for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
        const sx = x - dx, sy = y - dy;
        this.grid[y][x] = sx >= 0 && sy >= 0 && sx < this.width && sy < this.height ? old[sy][sx] : EMPTY;
      }
      return this;
    }
    // 1-pixel outline around everything opaque (4-neighbours, or 8 with diagonal).
    outline(key, diagonal = false) {
      const old = this.grid.map(r => r.slice());
      const solid = (x, y) => x >= 0 && y >= 0 && x < this.width && y < this.height && old[y][x] !== EMPTY;
      const n = diagonal ? [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]] : [[1,0],[-1,0],[0,1],[0,-1]];
      for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
        if (old[y][x] === EMPTY && n.some(([dx, dy]) => solid(x + dx, y + dy))) this.grid[y][x] = key;
      }
      return this;
    }

    // ---- regions (select / copy / cut / paste) ---------------------------------
    // A region is { width, height, rows } in the same one-char-per-pixel form
    // as frames, so it can be pasted into any frame or sprite with the same keys.
    copyRegion(x, y, w, h) {
      const rows = [];
      for (let yy = y; yy < y + h; yy++) {
        let row = '';
        for (let xx = x; xx < x + w; xx++) row += this.get(xx, yy);
        rows.push(row);
      }
      return { width: w, height: h, rows };
    }
    clearRegion(x, y, w, h) { return this.fillRect(x, y, w, h, EMPTY); }
    // Transparent pixels in the region leave what's underneath, unless opaque.
    pasteRegion(region, x, y, { opaque = false } = {}) {
      region.rows.forEach((row, yy) => [...row].forEach((k, xx) => {
        if (k === EMPTY && !opaque) return;
        if (!(k in this.palette)) throw new Error(`unknown palette key ${JSON.stringify(k)}`);
        this.set(x + xx, y + yy, k);
      }));
      return this;
    }

    // ---- output -------------------------------------------------------------
    // RGBA bytes of one frame (width * height * 4).
    rgba(frame = this.current) {
      const out = new Uint8ClampedArray(this.width * this.height * 4);
      const rgb = {};
      for (const [k, c] of Object.entries(this.palette)) {
        rgb[k] = c ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16),
          c.length === 9 ? parseInt(c.slice(7, 9), 16) : 255] : [0, 0, 0, 0];
      }
      this.frames[frame].grid.forEach((row, y) => row.forEach((k, x) => out.set(rgb[k], (y * this.width + x) * 4)));
      return out;
    }
    toJSON() {
      return { name: this.name, width: this.width, height: this.height,
        ...(this.anchor ? { anchor: this.anchor } : {}),
        palette: this.palette,
        frames: this.frames.map(f => ({ name: f.name, rows: f.grid.map(r => r.join('')) })) };
    }
    // Pretty JSON with one pixel row per line, so diffs show which pixels changed.
    stringify() {
      const j = this.toJSON();
      const head = JSON.stringify({ name: j.name, width: j.width, height: j.height,
        ...(j.anchor ? { anchor: j.anchor } : {}), palette: j.palette }, null, 2).slice(0, -2);
      const frames = j.frames.map(f => `    {\n      "name": ${JSON.stringify(f.name)},\n      "rows": [\n` +
        f.rows.map(r => `        ${JSON.stringify(r)}`).join(',\n') + '\n      ]\n    }').join(',\n');
      return `${head},\n  "frames": [\n${frames}\n  ]\n}\n`;
    }
    static fromJSON(data) {
      return new PixelSprite(typeof data === 'string' ? JSON.parse(data) : data);
    }
  }
  PixelSprite.MAX_W = MAX_W;
  PixelSprite.MAX_H = MAX_H;
  PixelSprite.EMPTY = EMPTY;
  return PixelSprite;
});
