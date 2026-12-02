'use strict';
// A strategy-game tank facing eight directions, with driving and firing animations. Run: node forge.js sprites/examples/tank.js --out build
module.exports = ({ sprite, model, tone, DIRS }, o = {}) => {
  const { name = 'tank', armour = '#5f7a3c', metal = '#4a4e5a', mark = '#c8323c' } = o;
  // tread: how far the track links have moved; recoil: how far the gun has kicked back; flash: muzzle fire
  const tank = (tread = 0, recoil = 0, flash = false) => {
    const m = model(), dark = '#2a2c36';
    for (const side of [-1, 1]) {
      m.box(-13, 13, side * 5, side * 9, 0, 4, metal);
      for (let x = -12 + tread % 3; x < 13; x += 3) m.line([x, side * 5.5, 4], [x, side * 8.5, 4], dark); // track links
      for (let x = -10; x <= 10; x += 5) m.dot(x, side * 9, 1.5, tone(metal, 2)).dot(x, side * 9, 2.5, tone(metal, 2)); // road wheels
    }
    m.box(-12, 9, -6, 6, 2, 6, armour);
    m.face([[9, -6, 6], [13, -6, 3], [13, 6, 3], [9, 6, 6]], armour).face([[13, -6, 3], [13, 6, 3], [13, 6, 2], [13, -6, 2]], armour); // sloped front plate
    for (const y of [-6, 6]) m.face([[9, y, 6], [13, y, 3], [13, y, 2], [9, y, 2]], armour);
    m.box(-11, 5, -5, 5, 6, 7, tone(armour, -1));
    m.line([-11, -3, 7], [-11, 3, 7], dark).line([-9, -3, 7], [-9, 3, 7], dark); // engine grille
    m.drum(-1 - recoil / 2, 0, 5.5, 7, 11, tone(armour, 1));
    m.box(3 - recoil, 18 - recoil, -1, 1, 8, 10, metal).box(16 - recoil, 18 - recoil, -1.5, 1.5, 7.5, 10.5, tone(metal, -1)); // gun and muzzle brake
    m.dot(-3 - recoil / 2, -2, 11, dark).dot(-3 - recoil / 2, -3, 11, dark).dot(-4 - recoil / 2, -2, 11, dark); // hatch
    for (const [x, y] of [[0, 2], [-1, 2], [-2, 2], [-1, 1], [-1, 3]]) m.dot(x - recoil / 2, y, 11, mark); // marking
    if (flash) m.drum(21, 0, 3, 7, 11, '#feae34', 6).drum(24, 0, 2, 8, 10, '#fff6c8', 6);
    return m;
  };
  const s = sprite({ w: 64, h: 52, name, anchor: [32, 29] });
  const draw = (a, m, d) => { m.draw(a, 32, 29, DIRS[d]); a.outline(); };
  for (const d of Object.keys(DIRS)) s.anim(`idle_${d}`, 1, 200, a => draw(a, tank(), d));
  for (const d of Object.keys(DIRS)) s.anim(`move_${d}`, 3, 80, (a, t, i) => draw(a, tank(i), d));
  for (const d of Object.keys(DIRS)) s.anim(`fire_${d}`, 4, [50, 60, 80, 110], (a, t, i) => draw(a, tank(0, [0, 3, 2, 1][i], i === 0), d));
  return s;
};
