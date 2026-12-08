'use strict';
// Environments: ground textures, tilesets that join up in any arrangement, isometric tiles, and side-view backgrounds in parallax layers.
//   texture(a, 'grass')                          fill a drawing with a seamless texture
//   tileset({ lower: 'water', upper: 'grass' })  16 tiles that join water and grass along any outline (a corner Wang set)
//   iso(a, x, y, w, depth, 'grass', '#9b6b40')   one isometric block: a 2:1 diamond top and two sides
//   scene({ biome: 'forest', time: 'dusk' })     a background in layers (sky, far, mid, near and all of them) that repeat sideways
const D = require('./draw.js');
const { sprite, tone, mix, clamp } = D;

const mod = (a, n) => (a % n + n) % n, smooth = t => t * t * (3 - 2 * t);
const hash = (i, j, seed) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1442695041) | 0; h = Math.imul(h ^ h >>> 16, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// A smooth random field: noise(seed, period)(x, y, scale, octaves) gives 0..1. With a period it repeats every period pixels both ways, which keeps tiles seamless.
const noise = (seed = 1, period = 0) => (x, y, scale = 8, octaves = 3) => {
  let sum = 0, amp = 1, total = 0;
  for (let o = 0; o < octaves; o++, scale /= 2, amp /= 2) {
    const cells = period ? Math.max(1, Math.round(period / scale)) : 0, k = cells ? cells / period : 1 / scale, u = x * k, v = y * k, i = Math.floor(u), j = Math.floor(v);
    const h = (a, b) => hash(cells ? mod(a, cells) : a, cells ? mod(b, cells) : b, seed + o * 101), fu = smooth(u - i), fv = smooth(v - j);
    sum += amp * ((h(i, j) * (1 - fu) + h(i + 1, j) * fu) * (1 - fv) + (h(i, j + 1) * (1 - fu) + h(i + 1, j + 1) * fu) * fv); total += amp;
  }
  return sum / total;
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; // ordered dither: turns a smooth value into a clean pixel pattern between two shades
const dither = (v, x, y) => v + (BAYER[mod(y, 4) * 4 + mod(x, 4)] / 16 - 0.47) * 0.25;

// Materials: (x, y) => colour, seamless with the given period. Patterned ones (stone, brick, wood) work best at sizes that are multiples of 8.
const KINDS = { grass: '#4f9a3a', dirt: '#9b6b40', sand: '#e2c98f', snow: '#dfe9f5', water: '#3168c4', lava: '#d8461f', stone: '#8b9bb4', brick: '#a5503c', wood: '#a06a3c', moss: '#5f7d3a', ice: '#9fd3ee' };
function material(kind = 'grass', { seed = 1, period = 32, colour = KINDS[kind] || kind, t = 0 } = {}) {
  const n = noise(seed, period), shade = (v, x, y, steps = [-2, -1, 0, 1]) => tone(colour, steps[clamp(Math.floor(dither(v, x, y) * steps.length), 0, steps.length - 1)]);
  const spot = (x, y, rate, s = 0) => hash(mod(x, period), mod(y, period), seed + 7 + s) < rate;
  switch (kind) {
    case 'grass': case 'moss': return (x, y) => spot(x, y, 0.035) ? tone(colour, 2) : spot(x, y - 1, 0.035) ? tone(colour, -2) : shade(n(x, y, 8, 3), x, y, [-1, 0, 0, 0, 1]); // tufts: a lit blade over a shadow
    case 'dirt': return (x, y) => spot(x, y, 0.02) ? tone(colour, 1) : spot(x - 1, y - 1, 0.02) ? tone(colour, -2) : shade(n(x, y, 8, 3), x, y, [-1, 0, 0, 1]);
    case 'sand': return (x, y) => shade(n(x, y, 16, 2) * 0.6 + n(x * 0.5, y * 2, 8, 2) * 0.4, x, y, [-1, 0, 0, 1]); // wind ripples run sideways
    case 'snow': case 'ice': return (x, y) => spot(x, y, 0.01) ? '#ffffff' : shade(n(x, y, 16, 2), x, y, [-1, 0, 0, 1]);
    case 'water': return (x, y) => { const v = n(x + t * period, y, 12, 2) * 0.7 + n(x - t * period, y + 5, 6, 2) * 0.3; return v > 0.68 && mod(y, 3) === 0 ? tone(colour, 3) : shade(v, x, y, [-1, 0, 0, 1]); }; // t: 0..1 a loop that slides the ripples
    case 'lava': return (x, y) => { const v = n(x + t * period, y, 10, 3); return Math.abs(v - 0.5) < 0.04 ? '#fee761' : Math.abs(v - 0.5) < 0.09 ? '#feae34' : shade(v, x, y, [-3, -2, -1]); }; // bright cracks in a dark crust
    case 'stone': { // cobbles: the nearest of a few jittered points, with mortar where two are equally near
      const cells = Math.max(2, Math.round(period / 8)), size = period / cells;
      const near2 = (x, y) => {
        let d1 = Infinity, d2 = Infinity, id = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const ci = Math.floor(x / size) + i, cj = Math.floor(y / size) + j, px = (ci + 0.2 + 0.6 * hash(mod(ci, cells), mod(cj, cells), seed)) * size, py = (cj + 0.2 + 0.6 * hash(mod(ci, cells), mod(cj, cells), seed + 3)) * size, d = Math.hypot(x + 0.5 - px, y + 0.5 - py);
          if (d < d1) { d2 = d1; d1 = d; id = hash(mod(ci, cells), mod(cj, cells), seed + 9); } else if (d < d2) d2 = d;
        }
        return { edge: d2 - d1 < 1.3, id };
      };
      return (x, y) => { const c = near2(x, y); return c.edge ? tone(colour, -3) : near2(x, y - 1).edge || near2(x - 1, y).edge ? tone(colour, 1) : shade(c.id * 0.6 + n(x, y, 4, 1) * 0.4, x, y, [-2, -1, 0]); };
    }
    case 'brick': { const bh = Math.max(3, period / 8), bw = bh * 2; return (x, y) => { const row = Math.floor(y / bh), bx = mod(x + (row & 1) * bw / 2, bw), by = mod(y, bh); return by === bh - 1 || bx === bw - 1 ? tone(colour, -3) : by === 0 ? tone(colour, 1) : shade(hash(Math.floor(mod(x + (row & 1) * bw / 2, period) / bw), mod(row, period / bh), seed) * 0.5 + n(x, y, 4, 1) * 0.5, x, y, [-1, 0, 0]); }; }
    case 'wood': { const ph = Math.max(4, period / 4); return (x, y) => { const by = mod(y, ph), plank = Math.floor(y / ph), nail = mod(x + plank * 5, period / 2); return by === ph - 1 ? tone(colour, -3) : by === 0 ? tone(colour, 1) : nail === 2 && (by === 2 || by === ph - 3) ? tone(colour, -2) : shade(n(x / 4, y * 2, 4, 2), x, y, [-2, -1, 0, 0]); }; }
    default: return (x, y) => shade(n(x, y, 10, 3), x, y);
  }
}
const texture = (a, kind, o = {}) => { const m = material(kind, { period: a.w, ...o }); return a.each((c, x, y) => m(x, y)); };

// A corner Wang set: 16 tiles, tile k has the upper terrain at its top-left corner when k & 1, top-right & 2, bottom-left & 4, bottom-right & 8.
// Any map drawn as "which terrain is at each grid corner" picks its tiles from these, and every edge joins. Tags: wang_0 ... wang_15.
function tileset({ name = 'tileset', size = 16, lower = 'water', upper = 'grass', seed = 1, palette, t } = {}) {
  const lo = material(lower, { seed, period: size, t }), up = material(upper, { seed: seed + 1, period: size }), n = noise(seed + 7, size);
  const s = sprite({ w: size, h: size, name, cols: 4, palette }), raised = tone(KINDS[upper] || upper, -3);
  const level = (k, x, y) => { // how much a pixel belongs to the upper terrain: the corners blended, then roughened (same roughness on every tile, so edges meet)
    const u = (clamp(x, 0, size - 1) + 0.5) / size, v = (clamp(y, 0, size - 1) + 0.5) / size, c = b => k & b ? 1 : 0; // looking past the tile's edge sees the edge: that pixel belongs to the next tile
    return ((c(1) * (1 - u) + c(2) * u) * (1 - v) + (c(4) * (1 - u) + c(8) * u) * v) + (n(x, y, size / 3, 2) - 0.5) * 0.45;
  };
  for (let k = 0; k < 16; k++) s.anim(`wang_${k}`, 1, 200, a => a.each((_, x, y) => {
    const isUp = (dx, dy) => level(k, x + dx, y + dy) >= 0.5, edge = !isUp(0, -1) || !isUp(0, 1) || !isUp(-1, 0) || !isUp(1, 0), shore = isUp(0, -1) || isUp(0, 1) || isUp(-1, 0) || isUp(1, 0);
    if (isUp(0, 0)) return !edge ? up(x, y) : !isUp(0, -1) ? tone(up(x, y), 1) : raised; // a lit lip on top and a dark rim elsewhere: the upper ground looks raised
    if (shore) return lower === 'water' || lower === 'lava' ? mix(lo(x, y), '#ffffff', 0.45) : tone(lo(x, y), -2); // foam on water, shadow on ground
    return lo(x, y);
  }));
  return s;
}

// One isometric block on a: its top is a 2:1 diamond w wide whose top corner is at (x, y); depth: how tall its sides are (0 for a flat tile).
// top: a material name or a colour; side: the colour of the walls (default: a darker top)
function iso(a, x, y, w, depth = 0, top = 'grass', side) {
  const m = KINDS[top] ? material(top, { period: w }) : () => top, wall = side || tone(KINDS[top] || top, -2), h = w / 2;
  for (let j = 0; j < h; j++) { // rows of the diamond step out 2 pixels at a time, the clean 2:1 edge isometric art uses
    const half = j < h / 2 ? (j + 1) * 2 : (h - j) * 2;
    for (let i = -half; i < half; i++) a.px(x + i, y + j, j === 0 || i === -half ? tone(m(x + i, y + j), 1) : m(x + i, y + j));
  }
  for (let j = 0; j < depth; j++) for (let i = -w / 2; i < w / 2; i++) { // the two walls: the left one lit, the right one in shade
    const ty = y + h / 2 + Math.floor((i < 0 ? i + w / 2 : w / 2 - i - 1) / 2) + j + 1;
    a.px(x + i, ty, i < 0 ? (i === -w / 2 ? tone(wall, 1) : wall) : tone(wall, -1));
  }
  return a;
}

// A side-view background in layers that repeat sideways, for parallax: sky, far (mountains), mid (hills and trees), near (ground and bushes), and all four together.
const TIMES = { day: ['#3f7fe0', '#bde4ff', '#fff4c4'], dusk: ['#2b2a6b', '#f59a5f', '#ffd27a'], night: ['#0b1030', '#2b3a6e', '#e8ecff'] }; // sky top, horizon, sun or moon
const BIOMES = { forest: ['#6a7fa8', '#3d7a3a', '#2a5a32', '#4f8a3a'], hills: ['#7a8fb8', '#5aa04a', '#3d7a3a', '#6cb64a'], desert: ['#c48a6a', '#d29a5a', '#b5743f', '#e2c98f'], snow: ['#9aaad0', '#c7d6ea', '#7a93b8', '#e6eef8'], mountains: ['#5a6988', '#6a7a5a', '#3f5a3a', '#5a7a3a'] }; // far, mid, trees, ground
function scene({ name = 'scene', w = 320, h = 180, biome = 'forest', time = 'day', seed = 1, palette } = {}) {
  const [top, horizon, light] = TIMES[time] || TIMES.day, night = time === 'night', haze = (c, k) => mix(night ? mix(c, '#141a3a', 0.55) : c, horizon, k); // far things fade toward the sky
  const [far, mid, trees, ground] = (BIOMES[biome] || BIOMES.forest).map((c, i) => haze(c, [0.55, 0.25, 0.12, 0][i]));
  const n = noise(seed, w), r = (i, s = 0) => hash(i, s, seed);
  const ridge = (x, base, height, scale, sharp) => { const v = n(x, base, scale, 4); return h * base - height * (sharp ? 1 - Math.abs(v * 2 - 1) : v); }; // a skyline; sharp gives peaks
  const wrap = (a, fn) => { for (const dx of [-w, 0, w]) fn(dx); return a; }; // things near an edge are drawn again across it, so the layer repeats cleanly
  const layers = {
    sky: a => {
      a.each((c, x, y) => { const v = dither(y / (h * 0.7), x, y), k = clamp(Math.floor(v * 5), 0, 5); return mix(top, horizon, k / 5); });
      if (night) for (let i = 0; i < w * h / 180; i++) a.px(r(i) * w, r(i, 1) * h * 0.6, r(i, 2) < 0.2 ? '#ffffff' : '#a8b4e0');
      const sx = w * 0.72, sy = h * (time === 'dusk' ? 0.4 : 0.22), R2 = h * 0.07;
      a.ball(sx, sy, R2 * 1.7, R2 * 1.7, [mix(horizon, light, 0.25)]).ball(sx, sy, R2, R2, [light]); // sun or moon with a halo
      if (!night) for (let i = 0; i < 5; i++) { const cx = r(i, 5) * w, cy = h * (0.1 + r(i, 6) * 0.3), cw = 14 + r(i, 7) * 24; wrap(a, dx => { for (let k = 0; k < 4; k++) a.ball(cx + dx + (k - 1.5) * cw * 0.35, cy - (k % 3 ? 3 : 0), cw * 0.3, 5, [mix(horizon, '#ffffff', 0.5), '#ffffff']); }); }
    },
    far: a => a.each((c, x, y) => { // lit along the ridge, fading into the haze below; snow on the peaks in cold places
      const g = ridge(x, 0.55, h * 0.3, w / 3, biome !== 'desert');
      if (y <= g) return;
      if ((biome === 'mountains' || biome === 'snow') && y < g + h * 0.08 * clamp((h * 0.42 - g) / (h * 0.12), 0, 1) * dither(0.8, x, y)) return haze('#f4f8ff', 0.3); // only the high peaks
      return y < g + 1.5 ? mix(far, light, 0.25) : mix(far, horizon, clamp(Math.floor(dither((y - g) / (h * 0.35), x, y) * 3) / 6, 0, 0.5));
    }),
    mid: a => {
      a.each((c, x, y) => { const g = ridge(x, 0.72, h * 0.14, w / 4, false); return y > g ? (y < g + 1.5 ? mix(mid, light, 0.2) : mix(mid, tone(mid, -1), clamp(Math.floor(dither((y - g) / (h * 0.2), x, y) * 3) / 3, 0, 1))) : undefined; });
      for (let i = 0; i < w / 9; i++) { // trees along the hills: pines in the cold, round trees in the forest, rocks in the desert
        const x = r(i, 11) * w, y = ridge(x, 0.72, h * 0.14, w / 4, false) + 2, s = 5 + r(i, 12) * 6;
        wrap(a, dx => biome === 'desert' ? a.ball(x + dx, y, s * 0.6, s * 0.35, [tone(trees, -1), trees]) : biome === 'forest' || biome === 'hills'
          ? a.rect(x + dx, y - s * 0.6, 1, s * 0.6, tone(trees, -2)).ball(x + dx, y - s, s * 0.55, s * 0.6, [tone(trees, -1), trees, tone(trees, 1)])
          : a.poly([[x + dx, y - s * 1.6], [x + dx + s * 0.5, y], [x + dx - s * 0.5, y]], trees).px(x + dx, y - s * 1.6, biome === 'snow' ? '#ffffff' : trees));
      }
    },
    near: a => {
      a.each((c, x, y) => { const g = ridge(x, 0.86, h * 0.05, w / 6, false); return y > g ? (y < g + 2 ? tone(ground, 1) : mix(ground, tone(ground, -2), clamp((y - g) / (h * 0.15), 0, 1))) : undefined; });
      for (let i = 0; i < w / 16; i++) { const x = r(i, 21) * w, y = ridge(x, 0.86, h * 0.05, w / 6, false) + 1, s = 3 + r(i, 22) * 4; wrap(a, dx => a.ball(x + dx, y - s * 0.4, s, s * 0.7, [tone(ground, -2), tone(ground, -1), ground, tone(ground, 1)])); }
    },
  };
  const s = sprite({ w, h, name, palette });
  for (const [tag, fn] of Object.entries(layers)) s.anim(tag, 1, 200, a => fn(a));
  s.anim('full', 1, 200, a => Object.values(layers).forEach(fn => { const layer = a.blank(); fn(layer); a.draw(layer); }));
  return s;
}

module.exports = { noise, material, texture, tileset, iso, scene, KINDS };
