'use strict';
// Store pictures for the Wandering Blades pack, composed from the pack's own sprites: a mock battle, the cover and a line-up of everyone.
// They are not part of the pack itself. build.sh renders them into packs/wandering-blades-store/.
const sources = ['heroes', 'monsters', 'effects', 'backdrop'].map(f => require(`./${f}.js`));

// a small 5x7 alphabet, only the letters the titles need
const FONT = { A: '.###.#...##...#######...##...##...#', B: '####.#...##...#####.#...##...#####.', C: '.#####....#....#....#....#.....####', D: '####.#...##...##...##...##...#####.', E: '######....#....####.#....#....#####',
  G: '.#####....#....#.####...##...#.###.', I: '#####..#....#....#....#....#..#####', K: '#...##..#.#.#..##...#.#..#..#.#...#', L: '#....#....#....#....#....#....#####', N: '#...###..##.#.##.#.##..###...##...#',
  P: '####.#...##...#####.#....#....#....', R: '####.#...##...#####.#.#..#..#.#...#', S: '.#####....#.....###.....#....#####.', T: '#####..#....#....#....#....#....#..', W: '#...##...##...##.#.##.#.###.###...#', X: '#...##...#.#.#...#...#.#.#...##...#' };

module.exports = kit => {
  const docs = Object.fromEntries(sources.flatMap(make => make(kit)).map(s => { const d = s.doc(); return [d.name, d]; }));
  // one frame of a sprite with its anchor on (x, y); frame counts from the start of the animation; flip turns it to face left
  const put = (a, name, tag, frame, x = 0, y = 0, flip = false) => {
    const d = docs[name], t = d.tags.find(g => g.name === tag), at = d.anchor || { x: 0, y: 0 };
    let art = Object.assign(new kit.Art(d.w, d.h), { data: d.frames[(t ? t.from : 0) + frame][0] });
    if (flip) art = art.flip();
    a.draw(art, x - (flip ? d.w - at.x : at.x), y - at.y);
  };
  const stage = (a, dy = 0) => { for (const layer of ['bg-sky', 'bg-hills', 'bg-ground']) put(a, layer, '', 0, 0, dy); };
  const write = (a, text, x, y, size, colour) => [...text].forEach((ch, k) => [...(FONT[ch] || '')].forEach((bit, i) => { if (bit === '#') a.rect(x + k * 6 * size + i % 5 * size, y + (i / 5 | 0) * size, size, size, colour); }));
  const title = (a, text, y, size, colour, width) => { const layer = a.blank(), x = Math.round((width - (text.length * 6 - 1) * size) / 2); write(layer, text, x, y, size, colour); a.draw(a.blank().draw(layer, size, size).recolour(() => '#141013')).draw(layer.outline('#141013')); }; // centred, outlined, with a drop shadow

  const G = 152; // the line the units stand on in the backdrop
  const screenshot = kit.sprite({ w: 320, h: 180, name: 'screenshot' }).frame(100, a => {
    stage(a);
    put(a, 'ghost', 'idle', 1, 268, G - 6, true); put(a, 'bat', 'idle', 0, 228, G - 14, true); put(a, 'golem', 'attack', 1, 262, G + 2, true);
    put(a, 'ranger', 'attack', 2, 22, G - 1); put(a, 'sage', 'attack', 3, 52, G + 2); put(a, 'fx-heal', 'heal', 2, 24, G);
    put(a, 'mushroom', 'idle', 0, 300, G + 4, true); put(a, 'skeleton-archer', 'idle', 0, 226, G); put(a, 'ember-slime', 'idle', 1, 196, G + 4, true);
    put(a, 'skeleton-warrior', 'hurt', 1, 172, G + 2, true); put(a, 'ronin', 'attack', 3, 134, G + 2); put(a, 'fx-hit', 'hit', 1, 166, G - 24);
    put(a, 'twinblade', 'walk', 1, 104, G + 5); put(a, 'lancer', 'attack', 2, 78, G + 4); put(a, 'slime', 'idle', 0, 212, G + 6, true);
    put(a, 'fx-bolt', 'fly', 0, 150, G - 46); put(a, 'fx-arrow', '', 0, 92, G - 38); put(a, 'fx-dust', 'puff', 1, 104, G + 5);
  });
  const cover = kit.sprite({ w: 315, h: 250, name: 'cover' }).frame(100, a => { // drawn at half size: itch.io covers are 630x500
    a.rect(0, 0, 315, 70, '#588dbe'); stage(a, 70);
    const g = G + 70;
    put(a, 'ghost', 'idle', 0, 250, g - 26, true); put(a, 'bat', 'idle', 0, 205, g - 22, true); put(a, 'golem', 'idle', 0, 268, g + 1, true);
    put(a, 'skeleton-archer', 'idle', 0, 232, g + 2, true); put(a, 'sage', 'idle', 0, 26, g + 1); put(a, 'ranger', 'idle', 0, 52, g + 3);
    put(a, 'skeleton-warrior', 'idle', 0, 204, g + 5, true); put(a, 'lancer', 'idle', 0, 82, g + 5); put(a, 'mushroom', 'idle', 0, 292, g + 8, true);
    put(a, 'twinblade', 'idle', 0, 106, g + 8); put(a, 'ronin', 'attack', 0, 136, g + 10); put(a, 'ember-slime', 'idle', 0, 240, g + 12, true); put(a, 'slime', 'idle', 1, 180, g + 12, true);
    title(a, 'WANDERING', 12, 4, '#ffffff', 315); title(a, 'BLADES', 46, 4, '#ffd541', 315); title(a, 'PIXEL ASSET PACK', 82, 1, '#ffffff', 315);
  });
  const names = Object.keys(docs).filter(n => docs[n].anchor && !n.startsWith('fx-')), cols = 7, rows = Math.ceil(names.length / cols);
  const cast = kit.sprite({ w: cols * 62 + 8, h: rows * 78 + 6, name: 'cast' }).frame(100, a => { // everyone standing idle, heroes first
    a.rect(0, 0, cols * 62 + 8, rows * 78 + 6, '#3b1725');
    names.forEach((n, k) => { const x = 36 + k % cols * 62, y = 70 + (k / cols | 0) * 78; a.oval(x, y, 16, 3, '#141013'); put(a, n, 'idle', 0, x, y); });
  });
  return [screenshot, cover, cast];
};
