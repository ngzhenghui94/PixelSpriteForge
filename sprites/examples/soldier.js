'use strict';
// A small strategy-game foot soldier facing eight directions: idle, walk, attack and death (to the knees, then forward onto the ground). Run: node forge.js sprites/examples/soldier.js --out build
module.exports = ({ sprite, ramp, tone, DIRS }, o = {}) => {
  const { name = 'rifleman', uniform = '#4f6b3a', helmet = '#3e5230', skin = '#e8b796', gear = '#3a3d49', boots = '#3f2832' } = o;
  const U = ramp(uniform), HELM = ramp(helmet), W = 32, H = 32, FX = 16, FY = 25;
  // step: -1..1 how far the legs are apart; recoil and flash: firing; the body is upright and only what shows of it changes with the direction
  function soldier(a, d, { step = 0, bob = 0, recoil = 0, flash = false, kneel = false } = {}) {
    const r = DIRS[d] * Math.PI / 180, fx = Math.cos(r), fy = Math.sin(r), away = fy < -0.3, y = FY - bob;
    const gun = () => {
      const x0 = FX + fx * (1 - recoil), y0 = y - 9 + fy * 1.5, x1 = FX + fx * (9 - recoil), y1 = y - 9 + fy * 5;
      a.line(x0, y0, x1, y1, gear).px(x0, y0, tone(gear, 2));
      if (flash) a.ball(x1 + fx * 2, y1 + fy * 1.5, 2, 2, ['#feae34', '#fee761', '#ffffff']);
    };
    if (away) gun(); // pointing away from the viewer: the body hides most of the rifle
    for (const side of [-1, 1]) { // legs swing along the way the soldier faces
      const lx = FX + side * 1.5 * Math.abs(fy) + side * step * fx * 2, lift = side * step > 0 ? 1 : 0;
      if (kneel) a.rect(Math.round(lx - 1), FY - 2, 3, 1, U[1]).rect(Math.round(lx - 1), FY - 1, 3, 1, boots); // folded legs on the ground; a negative bob lowers the body onto them
      else a.rect(Math.round(lx - 1), y - 5, 2, 4 - lift, U[1]).rect(Math.round(lx - 1), y - 1 - lift, 2 + (Math.abs(fx) > 0.5 ? 1 : 0), 1, boots);
    }
    a.ball(FX, y - 8, 3.2, 3.6, U); // torso
    a.rect(FX - 2, y - 6, 5, 1, gear); // belt
    a.ball(FX - fx * 2.5, y - 9 - fy, 1.8, 2.2, [tone(gear, -1), gear, tone(gear, 1)]); // pack on the back
    a.ball(FX + fx * 0.5, y - 13.5, 3, 2.8, HELM); // helmet
    if (!away) a.rect(Math.round(FX + fx * 1.5 - 1), y - 13, 3, 2, skin).px(Math.round(FX + fx * 1.5 - 1 + (fx < -0.3 ? 0 : 2)), y - 13, '#181425'); // face and an eye
    a.rect(Math.round(FX + fx - 2), y - 15 + (away ? 3 : 2), 5, 1, HELM[0]); // helmet rim
    if (!away) gun();
    a.px(FX + fx * 2, y - 8 + fy, skin); // hand on the rifle
  }
  const draw = (a, d, pose) => { soldier(a, d, pose); a.outline(); };
  const s = sprite({ w: W, h: H, name, anchor: [FX, FY] });
  const dirs = Object.keys(DIRS);
  for (const d of dirs) s.anim(`idle_${d}`, 2, 400, (a, t, i) => draw(a, d, { bob: i }));
  for (const d of dirs) s.anim(`walk_${d}`, 4, 110, (a, t, i) => draw(a, d, { step: [1, 0, -1, 0][i], bob: i & 1 }));
  for (const d of dirs) s.anim(`attack_${d}`, 3, [60, 70, 120], (a, t, i) => draw(a, d, { recoil: [0, 1.5, 0.5][i], flash: i === 0 }));
  for (const d of dirs) s.anim(`death_${d}`, 5, [90, 200, 100, 120, 500], (a, t, i) => { // flinches, drops to the knees, tips forward the way it was facing and lies still
    if (i < 2) return draw(a, d, i ? { bob: -3, kneel: true } : { bob: 1 });
    const up = a.blank(), f = Math.cos(DIRS[d] * Math.PI / 180) >= 0 ? 1 : -1;
    soldier(up, d, i === 2 ? { bob: -3, kneel: true } : {});
    a.draw(up.turn(f * [40, 75, 90][i - 2], FX, FY, f * [1, -2, -5][i - 2], [0, -1, -3][i - 2])).each((c, x, y) => y > FY ? null : undefined).outline();
  });
  return s;
};
