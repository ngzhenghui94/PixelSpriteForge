'use strict';
// UI parts drawn on a drawing: a small pixel font, panels and windows, buttons in their four states, bars and inventory slots.
//   text(a, 'START', x, y, '#ffffff', { scale: 2, outline: '#181425', shadow: '#181425' })
//   button(a, x, y, w, h, 'PLAY', { colour: '#3e8948', state: 'hover' })      states: normal, hover, pressed, disabled
//   bar(a, x, y, w, h, 0.7, { colour: '#e43b44' })                           a health bar 70% full
const D = require('./draw.js');
const { tone, mix, clamp } = D;

// A 5-pixel-high capital font, wide letters (M, W) wider than narrow ones (I, T) so words read evenly; digits all 3 wide so counters do not jiggle.
// Each glyph is five rows; the row length is its width. Lower case is drawn as capitals.
const GLYPHS = Object.fromEntries(Object.entries({
  A: '.##. #..# #### #..# #..#', B: '###. #..# ###. #..# ###.', C: '.### #... #... #... .###', D: '###. #..# #..# #..# ###.', E: '#### #... ###. #... ####',
  F: '#### #... ###. #... #...', G: '.### #... #.## #..# .###', H: '#..# #..# #### #..# #..#', I: '### .#. .#. .#. ###', J: '..## ...# ...# #..# .##.',
  K: '#..# #.#. ##.. #.#. #..#', L: '#... #... #... #... ####', M: '#...# ##.## #.#.# #...# #...#', N: '#..# ##.# #.## #..# #..#', O: '.##. #..# #..# #..# .##.',
  P: '###. #..# ###. #... #...', Q: '.##. #..# #..# #.#. .#.#', R: '###. #..# ###. #.#. #..#', S: '.### #... .##. ...# ###.', T: '### .#. .#. .#. .#.',
  U: '#..# #..# #..# #..# .##.', V: '#...# #...# #...# .#.#. ..#..', W: '#...# #...# #.#.# ##.## #...#', X: '#..# #..# .##. #..# #..#', Y: '#.# #.# .#. .#. .#.',
  Z: '#### ...# .##. #... ####',
  0: '.#. #.# #.# #.# .#.', 1: '.#. ##. .#. .#. ###', 2: '##. ..# .#. #.. ###', 3: '##. ..# .#. ..# ##.', 4: '#.# #.# ### ..# ..#',
  5: '### #.. ##. ..# ##.', 6: '.## #.. ##. #.# .#.', 7: '### ..# .#. .#. .#.', 8: '.#. #.# .#. #.# .#.', 9: '.#. #.# .## ..# ##.',
  '.': '. . . . #', ',': '.. .. .. .# #.', '!': '# # # . #', '?': '##. ..# .#. ... .#.', ':': '. # . # .', '-': '... ... ### ... ...', '+': '... .#. ### .#. ...',
  '/': '..# ..# .#. #.. #..', '%': '#.# ..# .#. #.. #.#', "'": '# # . . .', '(': '.# #. #. #. .#', ')': '#. .# .# .# #.', '=': '... ### ... ### ...',
  '<': '..# .#. #.. .#. ..#', '>': '#.. .#. ..# .#. #..', '*': '... #.# .#. #.# ...', '_': '... ... ... ... ###', ' ': '.. .. .. .. ..',
}).map(([ch, s]) => [ch, s.split(' ')]));
const glyph = ch => GLYPHS[ch] || GLYPHS['?'];
const textWidth = (str, scale = 1) => Math.max(0, [...String(str).toUpperCase()].reduce((w, ch) => w + glyph(ch)[0].length + 1, 0) - 1) * scale; // one pixel between letters

// (x, y) is the top-left corner. outline: a one-pixel ring in that colour; shadow: the whole thing again in that colour, scale pixels lower.
const RING = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
function text(a, str, x, y, colour = '#ffffff', { scale = 1, shadow = null, outline = null } = {}) {
  const shape = outline ? [[0, 0], ...RING] : [[0, 0]], passes = [];
  if (shadow) for (const [dx, dy] of shape) passes.push([shadow, dx, dy + scale]);
  if (outline) for (const [dx, dy] of RING) passes.push([outline, dx, dy]);
  passes.push([colour, 0, 0]);
  const chars = [...String(str).toUpperCase()];
  for (const [c, dx, dy] of passes)
    for (let i = 0, cx = x; i < chars.length; cx += (glyph(chars[i])[0].length + 1) * scale, i++)
      glyph(chars[i]).forEach((row, j) => [...row].forEach((p, k) => { if (p === '#') a.rect(cx + dx + k * scale, y + dy + j * scale, scale, scale, c); }));
  return a;
}

// A box with a dark border, cut corners and light from the top left.
// style: raised (a button), inset (a slot, a bar's well) or flat. frame: a colour for a window's two-pixel frame around an inset middle;
// the frame and borders take 4 pixels each side, so a framed panel 9-slices with a 4-pixel border.
function panel(a, x, y, w, h, { colour = '#3a4466', border = '#181425', style = 'raised', frame = null } = {}) {
  if (frame) return panel(panel(a, x, y, w, h, { colour: frame, border }), x + 3, y + 3, w - 6, h - 6, { colour, border, style: 'inset' });
  const [hi, lo] = style === 'inset' ? [tone(colour, -2), tone(colour, 1)] : style === 'raised' ? [tone(colour, 2), tone(colour, -2)] : [colour, colour];
  a.rect(x + 1, y, w - 2, h, border).rect(x, y + 1, w, h - 2, border).rect(x + 1, y + 1, w - 2, h - 2, colour);
  a.rect(x + 1, y + 1, w - 2, 1, hi).rect(x + 1, y + 1, 1, h - 2, hi).rect(x + 1, y + h - 2, w - 2, 1, lo).rect(x + w - 2, y + 1, 1, h - 2, lo);
  if (style === 'raised' && w > 4 && h > 4) a.px(x + 2, y + 2, tone(colour, 1)); // a softer step into the lit corner
  return a;
}

// A button standing on a darker base. Hover lightens it, pressed sinks it onto the base and shades it like a hollow, disabled greys it out.
function button(a, x, y, w, h, label = '', { colour = '#3e8948', state = 'normal', textColour = '#ffffff', scale = 1, border = '#181425' } = {}) {
  const c = state === 'disabled' ? mix(colour, '#8b9bb4', 0.75) : state === 'hover' ? tone(colour, 1) : state === 'pressed' ? tone(colour, -1) : colour;
  const depth = 2, down = state === 'pressed' ? depth : 0;
  a.rect(x + 1, y + depth, w - 2, h - depth, border).rect(x, y + depth + 1, w, h - depth - 2, border).rect(x + 1, y + h - 2, w - 2, 1, tone(c, -3)); // the base it stands on
  panel(a, x, y + down, w, h - depth, { colour: c, border, style: state === 'pressed' ? 'inset' : 'raised' });
  const tc = state === 'disabled' ? mix(textColour, c, 0.6) : textColour;
  return text(a, label, x + Math.ceil((w - textWidth(label, scale)) / 2), y + down + Math.ceil((h - depth - 5 * scale) / 2), tc, { scale, shadow: state === 'disabled' ? null : tone(c, -3) });
}

// A bar value 0..1 full: an inset well, the fill with a lit top row, a shaded bottom row and a darker leading edge, and optional dividers every 1/segments
function bar(a, x, y, w, h, value, { colour = '#e43b44', back = '#262b44', border = '#181425', segments = 0 } = {}) {
  panel(a, x, y, w, h, { colour: back, border, style: 'inset' });
  const inner = w - 2, ticks = Array.from({ length: Math.max(0, segments - 1) }, (_, i) => Math.round((i + 1) * inner / segments));
  let fill = Math.round(clamp(value, 0, 1) * inner);
  if (ticks.includes(fill - 2)) fill--; // a lone pixel just past a divider reads as a smudge
  if (fill > 0) {
    a.rect(x + 1, y + 1, fill, h - 2, colour).rect(x + 1, y + 1, fill, 1, tone(colour, 2)).rect(x + 1, y + h - 2, fill, 1, tone(colour, -2));
    if (h > 4) a.rect(x + 2, y + 2, Math.max(0, fill - 2), 1, tone(colour, 1));
    if (fill < inner && fill > 1 && !segments) a.rect(x + fill, y + 2, 1, h - 3, tone(colour, -1));
  }
  for (const t of ticks) a.rect(x + 1 + t, y + 1, 1, h - 2, border);
  return a;
}

// An inventory slot: a sunken square; selected lifts its floor a shade and rings it in a bright frame that keeps the cut corners
const slot = (a, x, y, size, { colour = '#3a4466', selected = false, highlight = '#feae34' } = {}) => {
  panel(a, x, y, size, size, { colour: selected ? colour : tone(colour, -1), style: 'inset' });
  if (selected) a.rect(x + 1, y, size - 2, 1, highlight).rect(x + 1, y + size - 1, size - 2, 1, highlight).rect(x, y + 1, 1, size - 2, highlight).rect(x + size - 1, y + 1, 1, size - 2, highlight);
  return a;
};

module.exports = { text, textWidth, panel, button, bar, slot, GLYPHS };
