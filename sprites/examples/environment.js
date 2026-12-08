'use strict';
// Environment set: seamless textures, two joining tilesets (water to grass, grass to dirt), isometric blocks and a parallax background.
// Run: node forge.js sprites/examples/environment.js --out build
// Tileset tags wang_0 ... wang_15 are corner Wang tiles: bit 1 top-left, 2 top-right, 4 bottom-left, 8 bottom-right is the upper terrain.
module.exports = ({ sprite, texture, material, tileset, iso, scene }, o = {}) => {
  const { size = 32, biome = 'forest', time = 'dusk' } = o;
  const textures = sprite({ w: size, h: size, name: 'textures', wrap: true, cols: 4 });
  for (const kind of ['grass', 'dirt', 'sand', 'snow', 'stone', 'brick', 'wood', 'lava']) textures.anim(kind, 1, 200, a => texture(a, kind, { seed: 3 }));
  textures.anim('water', 4, 220, (a, t) => { const m = material('water', { period: size, t }); a.each((c, x, y) => m(x, y)); }); // the ripples slide one tile per loop

  const blocks = sprite({ w: 32, h: 32, name: 'iso_blocks', cols: 4, anchor: [16, 8] }); // anchor: the middle of the top face
  for (const [kind, depth, side] of [['grass', 8, '#7a5230'], ['dirt', 8], ['sand', 8], ['stone', 8], ['snow', 8, '#8b9bb4'], ['water', 0], ['brick', 16], ['wood', 4]]) blocks.anim(kind, 1, 200, a => { iso(a, 16, 0, 32, depth, kind, side); });

  return [textures, tileset({ name: 'water_grass', size, lower: 'water', upper: 'grass' }), tileset({ name: 'dirt_grass', size, lower: 'dirt', upper: 'grass', seed: 4 }), blocks, scene({ name: `${biome}_${time}`, biome, time })];
};
