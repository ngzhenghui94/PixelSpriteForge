'use strict';
// A battlefield backdrop for the Wandering Blades pack, as three 320x180 layers that scroll at different speeds: sky, hills, ground.
// Each layer repeats sideways without a seam. Units stand on y = 152. Run: node forge.js packs-src/wandering-blades/backdrop.js --out packs/wandering-blades
const look = require('./look.js');
module.exports = ({ sprite, rng }) => {
  const W = 320, H = 180, layer = (name, fn) => sprite({ w: W, h: H, name, wrap: true, palette: look.palette }).frame(100, fn);
  const wave = (x, parts) => parts.reduce((sum, [cycles, size, shift]) => sum + size * Math.sin(x / W * 2 * Math.PI * cycles + shift), 0); // whole numbers of cycles, so the right edge meets the left
  const sky = layer('bg-sky', a => {
    const bands = [[0, '#588dbe'], [46, '#849be4'], [88, '#b9bffb'], [124, '#e3e6ff']];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = bands.findLastIndex(b => y >= b[0]), next = bands[k + 1], near = next && next[0] - y <= 6 && (x + y) % 2 === 0 && (next[0] - y <= 3 || x % 4 < 2); // a few dithered rows soften each step
      a.px(x, y, near ? next[1] : bands[k][1]);
    }
    const rand = rng(21);
    for (let c = 0; c < 6; c++) { // flat-bottomed clouds
      const cx = rand() * W, cy = 18 + rand() * 60, n = 3 + (rand() * 3 | 0);
      for (let k = 0; k < n; k++) a.ball(cx + k * 9, cy - (k % 2) * 3, 8 - (k % 2) * 2, 5, ['#e3e6ff', '#ffffff', '#ffffff']);
      a.rect(cx - 8, cy + 3, n * 9 + 8, 3, '#ffffff').rect(cx - 6, cy + 6, n * 9 + 4, 1, '#e3e6ff');
    }
  });
  const hills = layer('bg-hills', a => {
    for (let x = 0; x < W; x++) {
      const peak = 78 + wave(x, [[2, 16, 1], [5, 7, 0.3], [11, 2.5, 2]]), ridge = 112 + wave(x, [[3, 9, 2.4], [7, 4, 1], [13, 2, 0]]);
      for (let y = Math.round(peak); y < 150; y++) a.px(x, y, y - peak < 5 && (x + y) % 3 ? '#b3b9d1' : '#8b93af'); // far mountains, lighter along the top
      for (let y = Math.round(ridge); y < 150; y++) a.px(x, y, y - ridge < 2 ? '#5daf8d' : '#328464'); // nearer wooded hills
    }
    const rand = rng(8);
    for (let k = 0; k < 46; k++) { // pines along the ridge
      const x = rand() * W | 0, base = 114 + wave(x, [[3, 9, 2.4], [7, 4, 1], [13, 2, 0]]) + rand() * 14, h = 9 + (rand() * 8 | 0);
      for (let j = 0; j < h; j++) a.rect(x - (j * 0.45 | 0), base - h + j, 1 + 2 * (j * 0.45 | 0), 1, j % 3 ? '#23674e' : '#328464');
      a.rect(x, base, 1, 2, '#3b1725');
    }
  });
  const ground = layer('bg-ground', a => {
    for (let y = 140; y < H; y++) for (let x = 0; x < W; x++) a.px(x, y, y < 142 ? '#9cdb43' : y < 147 ? '#59c135' : y < 158 ? '#c7b08b' : y < 160 ? '#a08662' : '#14a02e'); // grass verge, a dirt road to stand on, deeper grass in front
    const rand = rng(3);
    for (let k = 0; k < 70; k++) { const x = rand() * W | 0, y = 148 + (rand() * 9 | 0); a.px(x, y, rand() < 0.5 ? '#e4d2aa' : '#a08662'); if (rand() < 0.3) a.px(x + 1, y, '#a08662'); } // grit on the road
    for (let k = 0; k < 90; k++) { const x = rand() * W | 0, y = 161 + (rand() * 18 | 0); a.px(x, y, '#59c135').px(x, y - 1, '#9cdb43'); if (rand() < 0.25) a.px(x + 1, y - 2, ['#ffd541', '#ffffff', '#f5a097'][k % 3]); } // tufts and flowers
    for (let x = 0; x < W; x += 3) a.px(x + (rand() * 2 | 0), 139, '#9cdb43').px(x, 140, '#d6f264'); // a ragged top edge
  });
  return [sky, hills, ground];
};
