'use strict';
// A strategy-game building made of blocks: walls, a pitched roof, a door, windows and a flag. Run: node forge.js sprites/examples/barracks.js --out build
module.exports = ({ sprite, model, tone }, o = {}) => {
  const { name = 'barracks', wall = '#a08662', roof = '#7a3b3b', flag = '#e43b44' } = o;
  const s = sprite({ w: 96, h: 88, name, anchor: [48, 58] });
  const building = wave => {
    const m = model(), dark = '#2a2c36', L = 20, D = 13, top = 18, ridge = 26; // half length, half depth, wall height, roof height
    m.box(-D - 2, D + 2, -L - 2, L + 2, 0, 2, '#8b8b8b'); // concrete pad
    m.box(-D, D, -L, L, 2, top, wall);
    m.face([[0, -L - 1, ridge], [0, L + 1, ridge], [D + 2, L + 1, top - 1], [D + 2, -L - 1, top - 1]], roof).face([[0, -L - 1, ridge], [0, L + 1, ridge], [-D - 2, L + 1, top - 1], [-D - 2, -L - 1, top - 1]], roof);
    for (const y of [-L - 1, L + 1]) m.face([[-D - 2, y, top - 1], [D + 2, y, top - 1], [0, y, ridge]], tone(wall, -1)); // gable ends
    for (let y = -L; y <= L; y += 4) m.line([1, y, ridge - 0.5], [D + 2, y, top - 0.5], tone(roof, -2)); // roof boards
    m.box(D, D + 0.5, -4, 4, 2, 13, tone(wall, -3)).line([D + 0.6, 0, 2], [D + 0.6, 0, 13], dark).dot(D + 0.7, 1.5, 7, '#feae34'); // double door with a handle
    for (const y of [-14, -9, 9, 14]) m.box(D, D + 0.5, y - 1.5, y + 1.5, 9, 14, '#2ce8f5').dot(D + 0.7, y - 1, 13, '#ffffff'); // windows
    for (const x of [-6, 4]) m.box(x - 1.5, x + 1.5, L, L + 0.5, 9, 14, '#2ce8f5'); // side windows
    m.box(D + 2, D + 8, -L + 2, -L + 8, 0, 5, '#5a6988').box(D + 2, D + 7, -L + 9, -L + 14, 0, 4, '#5a6988'); // crates by the wall
    m.line([-D - 1, L - 2, 2], [-D - 1, L - 2, 38], '#c0cbdc'); // flag pole
    m.face([[-D - 1, L - 2, 38], [-D - 1, L - 2, 32], [-D - 1 + 2 * wave, L - 9, 31 + wave], [-D - 1, L - 14, 32], [-D - 1, L - 14, 38], [-D - 1 - 2 * wave, L - 8, 37 - wave]], flag);
    return m;
  };
  s.anim('idle', 2, 300, (a, t, i) => { building(i ? 1 : -1).draw(a, 48, 58, 58); a.outline(); }); // 58 degrees: the door side faces the viewer and one end wall shows too
  return s;
};
