'use strict';
// Ground tiles that repeat without seams: grass, dirt, sand, stone, tilled soil and animated water. Run: node forge.js sprites/examples/terrain.js --out build
// Every tile is drawn with wrap on, so whatever leaves one edge comes back on the other.
module.exports = ({ sprite, tone, rng }, o = {}) => {
  const { name = 'terrain', size = 32 } = o, s = sprite({ w: size, h: size, name, wrap: true, cols: 4 });
  const speckle = (a, rand, base, n, shades) => { // a field of small clumps in a few shades of the base colour
    a.rect(0, 0, size, size, base);
    for (let i = 0; i < n; i++) { const x = rand() * size | 0, y = rand() * size | 0, c = tone(base, shades[rand() * shades.length | 0]); a.px(x, y, c); if (rand() < 0.5) a.px(x + 1, y, c); if (rand() < 0.3) a.px(x, y + 1, c); }
  };
  const tile = (tag, fn) => s.anim(tag, 1, 200, a => fn(a, rng(tag.length * 7919 + tag.charCodeAt(0))));
  tile('grass', (a, r) => { speckle(a, r, '#4f9a3a', 90, [-1, -1, 1]); for (let i = 0; i < 9; i++) { const x = r() * size | 0, y = r() * size | 0; a.px(x, y, '#9bdc5a').px(x, y + 1, '#6cb64a').px(x + 1, y + 1, '#3d7f2d'); } }); // tufts
  tile('flowers', (a, r) => { speckle(a, r, '#4f9a3a', 90, [-1, -1, 1]); for (let i = 0; i < 7; i++) { const x = r() * size | 0, y = r() * size | 0, c = ['#fee761', '#ffffff', '#f6757a'][i % 3]; a.px(x, y, c).px(x + 1, y + 1, c).px(x + 1, y, '#feae34').px(x, y + 1, c).px(x, y + 2, '#3d7f2d'); } });
  tile('dirt', (a, r) => { speckle(a, r, '#9b6b40', 110, [-1, -2, 1]); for (let i = 0; i < 6; i++) { const x = r() * size | 0, y = r() * size | 0; a.rect(x, y, 2, 2, '#b98a57').px(x + 1, y + 1, '#743f39'); } }); // pebbles
  tile('sand', (a, r) => { speckle(a, r, '#e8d5a8', 70, [-1, 1]); for (let i = 0; i < 5; i++) { const x = r() * size | 0, y = r() * size | 0; a.line(x, y, x + 4, y, '#d2b98a').line(x + 1, y + 1, x + 5, y + 1, '#f4e6c0'); } }); // ripples
  tile('stone', (a, r) => { // paving: staggered slabs with lit top edges
    a.rect(0, 0, size, size, '#5a6988');
    for (let row = 0; row < 4; row++) for (let col = 0; col < 2; col++) {
      const x = col * 16 + (row & 1) * 8, y = row * 8, c = tone('#8b9bb4', [0, -1, 0, 1][(row * 2 + col + (r() * 2 | 0)) % 4]);
      a.rect(x + 1, y + 1, 15, 7, c).rect(x + 1, y + 1, 15, 1, tone(c, 1)).rect(x + 1, y + 7, 15, 1, tone(c, -1));
      if (r() < 0.5) a.px(x + 4 + r() * 8, y + 3 + r() * 3, tone(c, -2));
    }
  });
  tile('soil', (a, r) => { speckle(a, r, '#743f39', 60, [-1, 1]); for (let y = 2; y < size; y += 8) a.rect(0, y, size, 2, '#3f2832').rect(0, y + 2, size, 1, '#b86f50').rect(0, y - 1, size, 1, '#5d2f2c'); }); // furrows
  s.anim('water', 4, 220, (a, t, i) => { // highlights slide sideways and wrap, so the loop and the tile edges are both seamless
    const r = rng(11);
    a.rect(0, 0, size, size, '#3168c4');
    for (let k = 0; k < 40; k++) a.px(r() * size | 0, r() * size | 0, '#2a56a8');
    for (let k = 0; k < 9; k++) { const x = (r() * size | 0) + i * size / 4 * (k & 1 ? 1 : -1), y = r() * size | 0, len = 3 + (r() * 4 | 0); a.line(x, y, x + len, y, '#8fd0ff').line(x + 1, y + 1, x + len - 1, y + 1, '#4f8fe0'); }
  });
  return s;
};
