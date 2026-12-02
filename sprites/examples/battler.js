'use strict';
// A side-view battle unit with a big head, for auto-battlers and tactics games: idle, walk, attack, hurt and death (to the knees, then forward onto the ground).
// Run: node forge.js sprites/examples/battler.js --out build
// Other scripts can reuse it for a whole roster: require('./battler.js')(kit, { name: 'archer', weapon: 'bow', cloth: '#3e8948' })
module.exports = (kit, o = {}) => {
  const { sprite, ramp, tone } = kit;
  const { name = 'spearman', skin = '#e8b796', hair = '#262b44', cloth = '#3a4466', armour = '#8b9bb4', trim = '#e43b44', weapon = 'spear', cape = '#9e2835', helmet = true, wood = '#743f39', metal = '#c0cbdc' } = o;
  const SKIN = ramp(skin), HAIR = ramp(hair), CLOTH = ramp(cloth), ARMOUR = ramp(armour), TRIM = ramp(trim), CAPE = cape && ramp(cape), WOOD = ramp(wood, 3), METAL = ramp(metal);
  const W = 88, H = 64, FX = 36, FY = 58; // the feet stand on (FX, FY)
  const turn = (x, y, deg, len) => [x + len * Math.cos(deg * Math.PI / 180), y + len * Math.sin(deg * Math.PI / 180)];

  // One pose. bob: upper body pushed down; lean: upper body pushed forward; legs: [front, back] as [step forward, lift];
  // arm: front arm angle (0 points forward, 90 down); aim: weapon angle; reach: weapon pushed along its aim; sway: cape and hair blown back
  // kneel: 0 standing to 1 down on both knees; nod: head dropped forward; part: 'legs' or 'upper' draws only that half, so the body can tip over legs that stay put
  function figure(a, { bob = 0, lean = 0, legs = [[1, 0], [-1, 0]], arm = 60, aim = -20, reach = 0, sway = 0, streak = 0, kneel = 0, nod = 0, part = '' }) {
    const drop = kneel * 7, hipY = FY - 13 + drop, x = FX + lean, top = FY - 25 + bob + drop, head = [x + 1 + lean * 0.4 + nod * 0.7, top - 8 + nod]; // top: shoulder line
    if (part !== 'legs') {
      if (CAPE) a.draw(a.blank().poly([[x - 4, top], [x + 3, top + 1], [x, top + 13], [x - 6 - sway, FY - 6], [x - 15 - sway * 2, FY - 4 + sway], [x - 12 - sway, top + 12], [x - 8, top + 4]], CAPE[2]).bevel(CAPE[3], CAPE[0]));
      a.limb(x - 2, top + 3, ...turn(x - 2, top + 3, 180 - arm * 0.6, 7), 3, [ARMOUR[0], ARMOUR[0], ARMOUR[1]]); // back arm
    }
    if (part !== 'upper') legs.slice().reverse().forEach(([step, lift], i) => { // back leg first
      const front = i === 1, hx = FX + lean * 0.5 + (front ? 2 : -2), c = front ? CLOTH : [CLOTH[0], CLOTH[0], CLOTH[1], CLOTH[1]], boot = front ? [WOOD[0], WOOD[1], WOOD[2]] : [WOOD[0], WOOD[0], WOOD[1]];
      if (kneel) { // the knee goes forward onto the ground and the shin folds back along it
        const knee = [hx + 2 + 2 * kneel, FY - 2 - (1 - kneel) * 4], fx = hx - 5 * kneel;
        a.limb(hx, hipY, ...knee, 4, c).limb(...knee, fx, FY - 2, 3, c).box(Math.round(fx) - 3, FY - 3, 5, 4, boot);
      } else {
        const fx = hx + step, fy = FY - lift;
        a.limb(hx, hipY, fx, fy - 3, 4, c).box(Math.round(fx) - 2, fy - 3, 6, 4, boot);
      }
    });
    if (part === 'legs') return;
    a.ball(x, top + 6.5, 6.2, 7, ARMOUR); // chest
    a.line(x - 3, top + 1, x + 4, top + 1, TRIM[1]).px(x + 2, top + 5, ARMOUR[3]).px(x + 3, top + 4, ARMOUR[3]).line(x - 1, top + 3, x - 1, top + 9, ARMOUR[1]); // collar, a glint and the seam of the breastplate
    a.rect(x - 5, top + 10, 11, 2, TRIM[1]).rect(x - 5, top + 10, 11, 1, TRIM[2]); // belt
    a.draw(a.blank().poly([[x - 6, top + 12], [x + 6, top + 12], [x + 7, top + 17], [x + 1, top + 16], [x - 7, top + 17]], CLOTH[2]).bevel(CLOTH[3], CLOTH[0])); // tunic skirt

    const [hx, hy] = head;
    a.ball(hx - 1.5, hy - 0.5, 9.5, 9.5, HAIR); // hair behind and on top
    a.ball(hx + 1.5, hy + 1.5, 7.6, 7.2, [SKIN[1], SKIN[2], SKIN[2], SKIN[2], SKIN[3]]); // face: mostly one tone, a face shaded like a ball looks sunburnt
    if (helmet) {
      a.draw(a.blank().poly([[hx - 10, hy - 1], [hx - 9, hy - 7], [hx - 4, hy - 11], [hx + 4, hy - 11], [hx + 9, hy - 7], [hx + 10, hy - 2], [hx + 4, hy - 4], [hx - 3, hy - 3]], ARMOUR[2]).bevel(ARMOUR[3], ARMOUR[0]));
      a.rect(hx - 10, hy - 2, 21, 2, ARMOUR[1]).rect(hx - 10, hy - 2, 21, 1, ARMOUR[3]); // brim
      a.poly([[hx - 1, hy - 11], [hx - 3 - sway, hy - 17], [hx - 8 - sway * 2, hy - 15], [hx - 5 - sway, hy - 12]], TRIM[2]).px(hx - 4 - sway, hy - 15, TRIM[3]); // plume
    } else {
      a.poly([[hx - 9, hy - 5], [hx + 9, hy - 6], [hx + 10, hy - 1], [hx + 7, hy - 3], [hx + 5, hy], [hx + 2, hy - 3], [hx - 1, hy - 1], [hx - 4, hy - 3], [hx - 8, hy + 2]], HAIR[2]); // fringe
      a.line(hx - 6, hy - 7, hx + 4, hy - 8, HAIR[3]);
    }
    if (helmet) a.rect(hx - 5, hy, 14, 1, SKIN[1]); // shadow of the brim
    for (const ex of [hx + 1, hx + 6]) a.rect(ex, hy + 1, 2, 3, '#181425').px(ex, hy + 1, '#ffffff'); // eyes
    a.line(hx, hy - 1 + (helmet ? 2 : 0), hx + 2, hy - 1 + (helmet ? 2 : 0), HAIR[1]); // brow
    a.px(hx + 4, hy + 6, tone(skin, -2)).px(hx + 5, hy + 6, tone(skin, -2)); // mouth
    a.px(hx - 1, hy + 5, SKIN[1]).px(hx, hy + 5, SKIN[1]); // cheek

    const hand = turn(x + 1, top + 3, arm, 8), grip = weapon === 'bow' ? hand : turn(...hand, aim, reach); // a bow stays in the hand: for it, reach only pulls the string
    if (weapon === 'spear') {
      const butt = turn(...grip, aim + 180, 12), tip = turn(...grip, aim, 24), point = turn(...tip, aim, 7), side = turn(...tip, aim + 90, 2), other = turn(...tip, aim - 90, 2);
      a.line(...butt, ...tip, WOOD[1]).line(butt[0], butt[1] - 1, tip[0], tip[1] - 1, WOOD[2]);
      a.poly([side, point, other], METAL[2]).line(...other, ...point, METAL[3]).px(...turn(...tip, aim + 180, 2), TRIM[2]).px(...turn(...tip, aim + 180, 3), TRIM[1]);
      if (streak) a.line(...turn(...point, aim, 2), ...turn(...point, aim, 2 + streak), '#ffffff').line(...turn(...side, aim, 4), ...turn(...side, aim, streak), '#c0cbdc');
    } else if (weapon === 'sword') {
      const tip = turn(...grip, aim, 17), guard = turn(...grip, aim, 2);
      a.line(...guard, ...tip, METAL[2], 2).line(...guard, ...tip, METAL[3]).line(...turn(...guard, aim + 90, 3), ...turn(...guard, aim - 90, 3), TRIM[1]).line(...grip, ...turn(...grip, aim + 180, 2), WOOD[1]);
      if (streak) for (let i = 0; i < 3; i++) a.line(...turn(...grip, aim - 25 - i * 14, 16), ...turn(...grip, aim - 12 - i * 14, 18), i ? '#c0cbdc' : '#ffffff');
    } else if (weapon === 'bow') {
      const up = turn(...grip, aim - 90, 11), down = turn(...grip, aim + 90, 11), belly = turn(...grip, aim, 5), pull = turn(...grip, aim + 180, streak ? 0 : reach < 0 ? 5 : 1);
      for (const end of [up, down]) a.line(...end, ...turn(...belly, aim + (end === up ? -90 : 90), 4), WOOD[1]).line(...turn(...belly, aim + (end === up ? -90 : 90), 4), ...belly, WOOD[2]);
      a.line(...up, ...pull, '#c0cbdc').line(...pull, ...down, '#c0cbdc');
      if (!streak) a.line(...pull, ...turn(...pull, aim, 12), WOOD[2]).px(...turn(...pull, aim, 13), METAL[3]);
      else a.line(...turn(...grip, aim, 10), ...turn(...grip, aim, 10 + streak * 2), '#ffffff');
    } else if (weapon === 'staff') {
      const butt = turn(...grip, aim + 180, 12), tip = turn(...grip, aim, 14);
      a.line(...butt, ...tip, WOOD[1]).line(butt[0] - 1, butt[1], tip[0] - 1, tip[1], WOOD[2]).ball(...tip, 3, 3, TRIM);
      if (streak) a.ball(...turn(...tip, aim, 3 + streak), 2 + streak / 3, 2 + streak / 3, ['#ffffff', tone(trim, 2)]);
    }
    a.limb(x + 1, top + 3, ...hand, 3, ARMOUR).ball(x + 1, top + 3, 3.4, 3.2, ARMOUR).ball(...hand, 1.8, 1.8, SKIN); // front arm, shoulder guard, hand
  }
  const draw = (a, pose) => { figure(a, pose); a.outline(); };

  const s = sprite({ w: W, h: H, name, anchor: [FX, FY], palette: 48 });
  const stride = [[4, 0], [5, 0], [1, 0], [-3, 1], [-5, 2], [0, 3]]; // one foot through a step: forward, planted, passing under, pushed back, lifted, swung forward
  s.anim('idle', 4, 200, (a, t, i) => draw(a, { bob: i >> 1, sway: [0, 1, 1, 0][i], aim: -20 - (i >> 1) }));
  s.anim('walk', 6, 110, (a, t, i) => draw(a, { bob: [0, 1, 0, 0, 1, 0][i], lean: 1, legs: [stride[i], stride[(i + 3) % 6]], arm: 60 + [6, 0, -6, -8, 0, 6][i], sway: 1 + (i & 1) }));
  s.anim('attack', 6, [110, 90, 50, 60, 90, 120], (a, t, i) => draw(a, weapon === 'sword'
    ? { lean: [-1, -3, 4, 5, 2, 0][i], bob: [0, 0, 1, 1, 0, 0][i], arm: [20, -70, -20, 40, 60, 60][i], aim: [-60, -130, -40, 30, 10, -20][i], legs: [[[1, 0], [1, 0], [5, 0], [6, 0], [3, 0], [1, 0]][i], [-1, 0]], streak: i === 2, sway: [1, 2, 3, 2, 1, 0][i] }
    : { lean: [-1, -3, 4, 5, 2, 0][i], bob: [0, 0, 1, 1, 0, 0][i], arm: [50, 30, 10, 5, 30, 60][i], aim: [-15, -8, 0, 0, -8, -20][i], reach: [-2, -5, 7, 9, 3, 0][i], legs: [[[1, 0], [1, 0], [5, 0], [6, 0], [3, 0], [1, 0]][i], [-1, 0]], streak: [0, 0, 6, 3, 0, 0][i], sway: [1, 2, 3, 2, 1, 0][i] }));
  s.anim('hurt', 3, [70, 110, 110], (a, t, i) => { draw(a, { lean: [-2, -4, -2][i], bob: [1, 2, 1][i], arm: 100, aim: 20, sway: -1 }); if (!i) a.recolour(() => '#ffffff'); });
  s.anim('death', 6, [110, 150, 280, 110, 130, 600], (a, t, i) => { // staggers, drops to the knees leaning on the weapon, tips forward and lies still
    const ground = art => art.each((c, x, y) => y > FY ? null : undefined).outline(); // nothing shows below the ground
    const prop = weapon === 'sword' ? 85 : weapon === 'bow' ? 20 : -82, knelt = { kneel: 1, lean: 2, nod: 3, bob: 1, arm: 75, aim: prop, sway: 0 }; // a sword is planted point down, a spear or staff stands on its butt
    if (i < 3) return ground((figure(a, [{ lean: -2, bob: 2, arm: 100, aim: 40, sway: -1 }, { kneel: 0.55, lean: 1, nod: 1, arm: 80, aim: prop, sway: 0 }, knelt][i]), a));
    const up = a.blank();
    if (i < 5) { // the legs stay kneeling while everything above the hips tips forward over them
      figure(a, { ...knelt, part: 'legs' }); figure(up, { ...knelt, part: 'upper', aim: weapon === 'bow' ? 20 : -60 });
      return ground(a.draw(up.turn([36, 68][i - 3], FX + 2, FY - 6, [1, 3][i - 3], [0, 1][i - 3])));
    }
    figure(up, { legs: [[0, 0], [-1, 0]], arm: 60, aim: weapon === 'bow' ? 0 : -90, nod: 1, sway: -3 }); // stretched out with the weapon alongside, then laid flat, face down
    ground(a.draw(up.turn(90, FX, FY, -12, -10)));
  });
  return s;
};
