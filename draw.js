'use strict';
// Drawing kit for sprite scripts. A script draws with it, and forge.js turns the result into sheets, GIFs and project files:
//   node forge.js sprites/tank.js --out build
// Worked examples live in sprites/. Colours are '#rrggbb' strings (null erases). A "ramp" is a list of colours from dark to light.
// Coordinates may be fractions; they are rounded to whole pixels. Light always comes from the top left.
const Core = require('./core.js'), Presets = require('./presets.js');

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), u32s = new Map();
const u32 = hex => { if (!u32s.has(hex)) u32s.set(hex, Core.hexToU32(hex)); return u32s.get(hex); };
const solid = c => c >>> 24 >= 128;

// Darker (steps below 0) or lighter the way pixel artists shade: shadows drift toward blue-violet and gain colour, lights drift toward yellow and lose it
function tone(hex, steps) {
  if (!steps) return hex;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let l = (max + min) / 2, s = d ? d / (1 - Math.abs(2 * l - 1) || 1) : 0, h = 60 * (!d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  const turn = clamp(((steps < 0 ? 255 : 50) - h + 540) % 360 - 180, -70, 70), n = Math.abs(steps); // capped, or skin shadows turn pink
  h = (h + turn * Math.min(1, n * 0.1) + 360) % 360;
  l = clamp(l + steps * 0.09, 0.04, 0.96); s = clamp(s + (steps < 0 ? 0.04 : -0.06) * n, 0, 1);
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h / 60 % 2 - 1)), m = l - c / 2, k = h / 60 | 0;
  const rgb = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k % 6];
  return '#' + rgb.map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join(''); // t = 0 gives a, 1 gives b
const ramp = (hex, n = 4) => Array.from({ length: n }, (_, i) => tone(hex, i - (n >> 1))); // n = 4: two shadows, the colour itself, one light
const rng = seed => () => (seed = seed * 1103515245 + 12345 >>> 0) / 4294967296; // the same numbers every run, so a script always draws the same sprite

// The eight map directions as angles in degrees: 0 points right and angles grow clockwise, because y grows downward on screen
const DIRS = { E: 0, SE: 45, S: 90, SW: 135, W: 180, NW: 225, N: 270, NE: 315 };

function scan(points, fn) { // calls fn(x, y) for every pixel whose middle lies inside the polygon
  const ys = points.map(p => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const cuts = [], yc = y + 0.5;
    points.forEach(([ax, ay], i) => { const [bx, by] = points[(i + 1) % points.length]; if ((ay <= yc) !== (by <= yc)) cuts.push(ax + (yc - ay) / (by - ay) * (bx - ax)); });
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) for (let x = Math.round(cuts[k] - 0.5); x + 0.5 < cuts[k + 1]; x++) if (x + 0.5 >= cuts[k]) fn(x, y);
  }
}

const region = m => Array.isArray(m) ? (x, y) => x >= m[0] && y >= m[1] && x < m[0] + m[2] && y < m[1] + m[3] : m instanceof Art ? (x, y) => solid(m.at(x, y)) : m;

class Art {
  constructor(w, h, wrap = false) { this.w = w; this.h = h; this.wrap = wrap; this.data = new Uint32Array(w * h); } // wrap: what leaves one edge comes back on the other, which makes tiles seamless
  blank() { return new Art(this.w, this.h, this.wrap); }
  at(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.data[y * this.w + x] : 0; }
  px(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (this.wrap) { x = (x % this.w + this.w) % this.w; y = (y % this.h + this.h) % this.h; }
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = c ? u32(c) : 0;
    return this;
  }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); return this; }
  line(x0, y0, x1, y1, c, width = 1) { // width is a square brush centred on the line
    const o = (width - 1) / 2;
    Core.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), (x, y) => this.rect(Math.round(x - o), Math.round(y - o), width, width, c));
    return this;
  }
  oval(cx, cy, rx, ry, c) { return this.ball(cx, cy, rx, ry, [c]); }
  ball(cx, cy, rx, ry, colours) { // an oval shaded like a ball with the colours of a ramp
    const n = colours.length;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / (rx + 0.25), dy = (y - cy) / (ry + 0.25), r2 = dx * dx + dy * dy; // the quarter pixel keeps small ovals round, not diamond-shaped
      if (r2 <= 1) this.px(x, y, colours[clamp(Math.floor((-0.52 * dx - 0.6 * dy + 0.6 * Math.sqrt(1 - r2)) * 0.62 * n + n * 0.42), 0, n - 1)]);
    }
    return this;
  }
  box(x, y, w, h, colours) { // a block with a lit top and left edge and a shaded bottom and right edge; colours: [dark, middle, light]
    const [dark, mid, light] = colours.length < 3 ? [colours[0], colours[colours.length - 1], colours[colours.length - 1]] : [colours[0], colours[colours.length >> 1], colours[colours.length - 1]];
    this.rect(x, y, w, h, mid).rect(x, y, w, 1, light).rect(x, y, 1, h, light).rect(x, y + h - 1, w, 1, dark).rect(x + w - 1, y, 1, h, dark);
    return this;
  }
  poly(points, c) { scan(points, (x, y) => this.px(x, y, c)); return this; } // filled polygon, points as [[x, y], ...]
  limb(x0, y0, x1, y1, width, colours) { return this.draw(this.blank().line(x0, y0, x1, y1, colours[colours.length >> 1], width).bevel(colours[colours.length - 1], colours[0])); } // an arm, a leg, a gun barrel
  stamp(rows, x, y, legend) { // hand-typed pixels: one string per row, one character per pixel; characters missing from the legend stay empty
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (legend[ch]) this.px(x + i, y + j, legend[ch]); }));
    return this;
  }
  draw(art, x = 0, y = 0) { // another drawing on top of this one
    for (let j = 0; j < art.h; j++) for (let i = 0; i < art.w; i++) { const c = art.data[j * art.w + i]; if (solid(c)) this.px(x + i, y + j, Core.u32ToHex(c)); }
    return this;
  }
  each(fn) { // fn(colour, x, y, neighbour) -> new colour, or nothing to keep it; neighbour(dx, dy) tells whether that pixel is filled
    const old = this.data.slice(), was = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && solid(old[y * this.w + x]);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = old[y * this.w + x], next = fn(solid(c) ? Core.u32ToHex(c) : null, x, y, (dx, dy) => was(x + dx, y + dy));
      if (next !== undefined) this.data[y * this.w + x] = next ? u32(next) : 0;
    }
    return this;
  }
  bevel(light, dark) { // light the top-left edges and shade the bottom-right ones, which makes a flat shape look solid
    return this.each((c, x, y, has) => { if (!c) return; const lit = !has(0, -1) || !has(-1, 0), shaded = !has(0, 1) || !has(1, 0); if (lit !== shaded) return lit ? light || tone(c, 1) : dark || tone(c, -1); });
  }
  outline(c, ink = 0.6) { // a one-pixel line around everything; without a colour each bit of line is a dark shade of what it touches, which reads softer than black. ink: 0..1, how close to black (0.85 is crisp and bold)
    return this.each((mine, x, y, has) => {
      if (mine) return;
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) if (has(dx, dy)) return c || mix(tone(Core.u32ToHex(this.at(x + dx, y + dy)), -2), '#1a1626', ink);
    });
  }
  cleanup(near = 70) { // stray pixels: one surrounded on all four sides by a single similar colour joins it. Strong contrasts (an eye on a face) stay.
    return this.each((c, x, y, has) => {
      if (!c || ![[0, 1], [1, 0], [0, -1], [-1, 0]].every(([dx, dy]) => has(dx, dy))) return;
      const around = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => this.at(x + dx, y + dy)), mine = u32(c);
      if (around.includes(mine)) return;
      const most = around.find(v => around.filter(w => w === v).length >= 3), gap = v => Math.hypot(...[0, 8, 16].map(s => ((v >>> s) & 255) - ((mine >>> s) & 255)));
      if (most !== undefined && gap(most) < near) return Core.u32ToHex(most);
    });
  }
  recolour(fn) { return this.each(c => c ? fn(c) : undefined); } // for example a => '#ffffff' for a hit flash
  restyle(palette) { this.data = Core.remap(this.data, palette.map(u32)); return this; } // every colour moves to the nearest one of a palette, e.g. paletteOf('ref.png')
  // Editing part of a drawing. A mask is [x, y, w, h], a drawing (its filled pixels) or a function (x, y) => true for the pixels to change.
  inpaint(mask) { // fill the masked pixels from what surrounds them, ring by ring inward, each taking the commonest colour around it (see-through counts, so background stays background)
    const inside = region(mask), known = new Uint8Array(this.w * this.h).fill(1);
    let todo = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (inside(x, y)) { known[y * this.w + x] = 0; todo.push(y * this.w + x); }
    while (todo.length) {
      const fills = [], next = [];
      for (const i of todo) {
        const x = i % this.w, y = (i - x) / this.w, votes = new Map();
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const j = (y + dy) * this.w + x + dx;
          if ((dx || dy) && x + dx >= 0 && y + dy >= 0 && x + dx < this.w && y + dy < this.h && known[j]) votes.set(this.data[j], (votes.get(this.data[j]) || 0) + (dx && dy ? 1 : 2)); // sides count twice the corners
        }
        if (votes.size) fills.push([i, [...votes].reduce((a, b) => b[1] > a[1] ? b : a)[0]]); else next.push(i);
      }
      if (!fills.length) break; // the mask covers everything: nothing to grow from
      for (const [i, c] of fills) { this.data[i] = c; known[i] = 1; }
      todo = next;
    }
    return this;
  }
  patch(mask, fn) { // redraw only the masked pixels: fn draws on a fresh layer, and what it draws (or leaves empty) replaces the masked part
    const layer = this.blank(), inside = region(mask);
    fn(layer);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (inside(x, y)) this.data[y * this.w + x] = layer.data[y * this.w + x];
    return this;
  }
  flip() { const a = this.blank(); a.data = Core.flip(this.data, this.w, this.h, true); return a; }
  turn(degrees, cx = this.w / 2, cy = this.h / 2, dx = 0, dy = 0) { // a copy turned around (cx, cy) and then moved by (dx, dy); pixel art only survives this for a few frames of a fall or a spin
    const a = this.blank(), r = degrees * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const px = x - dx + 0.5 - cx, py = y - dy + 0.5 - cy;
      a.data[y * this.w + x] = this.at(Math.floor(cx + px * cos + py * sin), Math.floor(cy - px * sin + py * cos));
    }
    return a;
  }
}

// A model made of flat faces, drawn the way a strategy game shows its world: from the south, looking down at an angle.
// One model gives every direction of a vehicle or a building, and they all match. x is forward, y is to the model's right, z is up, in pixels.
function model() {
  const faces = [], dots = [];
  const m = {
    face(points, colour) { faces.push({ points, colour }); return m; }, // one flat face, points as [[x, y, z], ...]; it is shaded by which way it looks
    block(outline, z0, z1, colour) { // an outline [[x, y], ...] lifted from height z0 to z1: walls all round and a lid
      outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length]; m.face([[...p, z0], [...q, z0], [...q, z1], [...p, z1]], colour); });
      return m.face(outline.map(p => [...p, z1]), colour);
    },
    box(x0, x1, y0, y1, z0, z1, colour) { return m.block([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, colour); },
    drum(x, y, radius, z0, z1, colour, sides = 8) { return m.block(Array.from({ length: sides }, (_, i) => { const a = (i + 0.5) / sides * 2 * Math.PI; return [x + radius * Math.cos(a), y + radius * Math.sin(a)]; }), z0, z1, colour); },
    dot(x, y, z, colour) { dots.push([x, y, z, colour]); return m; }, // one pixel of detail that sits on the model and turns with it
    line(a, b, colour) { // a line of detail between two points [x, y, z]
      const n = Math.ceil(2 * Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) || 1;
      for (let i = 0; i <= n; i++) dots.push([0, 1, 2].map(k => a[k] + (b[k] - a[k]) * i / n).concat(colour));
      return m;
    },
    // tilt: how far the camera looks down, from 0 (level, from the side) to 1 (straight down). degrees: the way the model faces, see DIRS
    draw(art, cx, cy, degrees = 0, tilt = 0.7) {
      const r = degrees * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r), ky = tilt, kz = Math.sqrt(1 - tilt * tilt), near = new Float32Array(art.w * art.h).fill(-Infinity);
      const turned = ([x, y, z]) => [x * cos - y * sin, x * sin + y * cos, z], seen = ([X, Y, z]) => [cx + X, cy + Y * ky - z * kz, Y * kz + z * ky]; // the third number says how near the camera a point is
      const put = (x, y, d, colour) => { if (x >= 0 && y >= 0 && x < art.w && y < art.h && d >= near[y * art.w + x]) { near[y * art.w + x] = d; art.px(x, y, colour); } };
      for (const f of faces) {
        const p = f.points.map(turned), [a, b, c] = p, u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]);
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const size = Math.hypot(...n), facing = (n[1] * kz + n[2] * ky) / size;
        if (!size || Math.abs(facing) < 0.02) continue; // seen exactly edge-on
        if (facing < 0) n = n.map(k => -k);
        const s = p.map(seen), [A, B, C] = s, det = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
        if (Math.abs(det) < 1e-6) continue;
        // how near each pixel of the face is, so a nearer face hides a farther one whatever order they were added in
        const gx = ((B[2] - A[2]) * (C[1] - A[1]) - (C[2] - A[2]) * (B[1] - A[1])) / det, gy = ((C[2] - A[2]) * (B[0] - A[0]) - (B[2] - A[2]) * (C[0] - A[0])) / det;
        const shade = tone(f.colour, clamp(Math.round((-0.45 * n[0] + 0.25 * n[1] + 0.86 * n[2]) / size * 3 - 1.4), -2, 1)); // light from the top left, a little from the front
        scan(s, (x, y) => put(x, y, A[2] + gx * (x + 0.5 - A[0]) + gy * (y + 0.5 - A[1]), shade));
      }
      for (const [x, y, z, colour] of dots) { const [sx, sy, d] = seen(turned([x, y, z])); put(Math.floor(sx), Math.floor(sy), d + 0.6, colour); } // lifted a little so a detail wins over the face it sits on
      return m;
    },
  };
  return m;
}

// One sprite: frames, and animations as named runs of frames.
// o: { w, h, name, palette (a name from presets.js, a list of '#rrggbb', or a number of colours), anchor: [x, y] (the point that stays put, usually the feet), wrap, cols (frames per sheet row) }
function sprite(o) {
  const frames = [], durations = [], tags = [];
  const s = {
    frame(ms, fn) { const a = new Art(o.w, o.h, o.wrap); fn(a); frames.push(a.data); durations.push(ms); return s; },
    anim(name, count, ms, fn) { // fn(art, t, i): t runs from 0 up to (not including) 1, so a loop closes cleanly; ms may be one number or one per frame
      tags.push({ name, from: frames.length, to: frames.length + count - 1, direction: 'forward' });
      for (let i = 0; i < count; i++) s.frame(Array.isArray(ms) ? ms[i] : ms, a => fn(a, i / count, i));
      return s;
    },
    doc() { // what forge.js and the editor work with; one palette for all frames so colours cannot flicker
      const n = o.w * o.h, all = new Uint32Array(frames.length * n), named = Presets.palettes[o.palette];
      frames.forEach((f, i) => all.set(f, i * n));
      const done = Array.isArray(o.palette) ? Core.remap(all, o.palette.map(u32)) : named ? Core.remap(all, named.map(u32)) : o.palette ? Core.quantize(all, o.palette) : all;
      return { name: o.name || 'sprite', w: o.w, h: o.h, layers: [{ name: 'Layer 1', visible: true, opacity: 1 }], frames: frames.map((_, i) => [done.slice(i * n, (i + 1) * n)]), durations, tags,
        palette: (Array.isArray(o.palette) ? o.palette : named) || [...new Set(done)].filter(solid).map(Core.u32ToHex).slice(0, 96), ...(o.anchor && { anchor: { x: o.anchor[0], y: o.anchor[1] } }), cols: o.cols };
    },
  };
  return s;
}

// Another sprite or picture to edit or to match: a .png (cell: [w, h] cuts a sheet into frames) or a .psf.json project. Gives { w, h, frames: [Art], durations, tags, anchor }
function load(file, { cell } = {}) {
  const fs = require('node:fs');
  if (/\.json$/i.test(file)) {
    const d = Core.parseProject(fs.readFileSync(file, 'utf8'));
    return { w: d.w, h: d.h, durations: d.durations, tags: d.tags, anchor: d.anchor && [d.anchor.x, d.anchor.y], frames: d.frames.map(f => Object.assign(new Art(d.w, d.h), { data: Core.composite(f, d.layers, d.w, d.h) })) };
  }
  const { px, w, h } = require('./gen.js').unpng(fs.readFileSync(file)), [cw, ch] = cell || [w, h], frames = [];
  for (let y = 0; y + ch <= h; y += ch) for (let x = 0; x + cw <= w; x += cw) frames.push(Object.assign(new Art(cw, ch), { data: Core.crop(px, w, { x, y, w: cw, h: ch }) }));
  return { w: cw, h: ch, frames, durations: frames.map(() => 100), tags: [], anchor: null };
}
// The n main colours of a picture, a drawing or a file: give the result to sprite({ palette }) or a.restyle() so new art matches old art
function paletteOf(source, n = 16) {
  const px = typeof source === 'string' ? Uint32Array.from(load(source).frames.flatMap(a => [...a.data])) : source.data;
  return [...new Set(Core.quantize(px, n))].filter(solid).map(Core.u32ToHex);
}

module.exports = { Art, sprite, model, tone, ramp, mix, rng, DIRS, clamp, scan, load, paletteOf };
// The rest of the kit lives in its own files and reads the parts above from this module (set just before, so the circular require is safe)
Object.assign(module.exports, require('./rig.js'), require('./world.js'), require('./ui.js'));
