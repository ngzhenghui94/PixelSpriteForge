'use strict';
// Editing art that already exists, the way inpainting tools do: load a sprite, heal a hole, redraw one part, and repaint it in another palette.
// Run: node forge.js sprites/examples/edit.js --out build
// Frames: the original, a hole healed from its surroundings, a new helmet drawn only over the head, and the whole sheet moved onto the PICO-8 palette.
const path = require('node:path');
module.exports = ({ sprite, load, paletteOf, ramp }, o = {}) => {
  const { file = path.join(__dirname, '../../packs/tiny-battle-kit/swordsman/swordsman.psf.json') } = o;
  const src = load(file), [ax, ay] = src.anchor || [src.w / 2, src.h - 4], first = src.frames[0], head = [ax - 9, ay - 49, 20, 14]; // the head of a 44-pixel figure standing on the anchor
  const s = sprite({ w: src.w, h: src.h, name: 'edited', anchor: [ax, ay], cols: 4 });
  s.anim('original', 1, 400, a => a.draw(first));
  s.anim('inpainted', 1, 400, a => a.draw(first).rect(ax - 4, ay - 30, 8, 6, null).inpaint([ax - 4, ay - 30, 8, 6])); // punch a hole in the chest, then heal it
  s.anim('patched', 1, 400, a => a.draw(first).patch(head, layer => { // only the masked box is redrawn: everything else stays as it was
    const H = ramp('#8b9bb4', 4);
    layer.draw(first).draw(layer.blank().ball(ax + 1, ay - 41, 8, 6, H).rect(ax - 7, ay - 38, 16, 2, H[1]).rect(ax - 7, ay - 38, 16, 1, H[3]).outline()); // the helmet gets its own outline
  }));
  const pico = paletteOf(file, 12); // or a named palette: require('../../presets.js').palettes['PICO-8']
  s.anim('restyled', 1, 400, a => a.draw(first).restyle(require('../../presets.js').palettes['PICO-8']));
  s.anim('own_palette', 1, 400, a => a.draw(first).restyle(pico.slice(0, 6))); // squeezed to six of its own colours
  return s;
};
