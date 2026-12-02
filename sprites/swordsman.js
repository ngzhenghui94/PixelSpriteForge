'use strict';
// A wandering swordsman, side view facing right: silver hair, navy armour, a long crimson scarf and a katana.
// Animations: idle, walk, attack (a downward slash), hurt and death (to the knees, then forward onto the ground). Run: node forge.js sprites/swordsman.js --out sprites/out
// Other scripts reuse it as the template for a whole cast, so every unit shares one build, one stance and one set of animations:
// colours are options, dual: true gives a shorter blade in each hand, weapon is 'katana', 'spear', 'bow' or 'staff', hat is 'kasa', 'hood' or 'point',
// long: false crops the hair, beard: true adds one, palette snaps the colours to a named palette. See dual-swordsman.js and packs-src/.
module.exports = ({ sprite, ramp, tone, mix }, o = {}) => {
  const { name = 'swordsman', skin = '#e8b796', hair = '#c0cbdc', armour = '#3a4466', trousers = '#6b5a3c', scarf = '#b4202a', boots = '#5a3a2a', steel = '#dfe6f0', gold = '#feae34', dual = false, reach = dual ? 19 : 25, // reach: blade length
    weapon = 'katana', wood = '#8a5a3c', hat = '', hatColour = hat === 'kasa' ? '#d9b36a' : armour, long = true, beard = false, skull = false, palette } = o; // skull: a bare skull for a head (skin is then the colour of bone)
  const SKIN = ramp(skin), HAIR = ramp(hair, 5), ARMOUR = ramp(armour, 5), LEGS = ramp(trousers), SCARF = ramp(scarf), BOOT = ramp(boots, 3), STEEL = ramp(steel, 3), WOOD = ramp(wood, 3), HAT = ramp(hatColour), DARK = '#181425', blade = weapon === 'katana';
  // how each weapon is carried at rest, how it is propped on the ground by someone kneeling, and how it lies beside a body
  const REST = { katana: { arm: 60, aim: 30, prop: 86, lie: 20 }, spear: { arm: 62, aim: -22, prop: -82, lie: -90 }, bow: { arm: 68, aim: 12, prop: 40, lie: 0 }, staff: { arm: 20, aim: -70, prop: -84, lie: -90 } }[weapon];
  const W = 120, H = 84, FX = 50, FY = 76; // the feet stand on (FX, FY)
  const turn = (x, y, deg, len) => [x + len * Math.cos(deg * Math.PI / 180), y + len * Math.sin(deg * Math.PI / 180)];

  function ribbon(a, x, y, length, phase, sway, colours) { // a strip of cloth blown backward: it waves, droops and thins toward its end
    const top = [], bottom = [];
    for (let k = 0; k <= length; k++) {
      const px = x - k * 3 - sway * k * 0.5, py = y + Math.sin(phase + k * 0.9) * (0.6 + k * 0.35) + k * (0.9 - sway * 0.25), thick = 3.2 * (1 - k / (length + 1.5));
      top.push([px, py - thick / 2]); bottom.unshift([px, py + thick / 2 + 1]);
    }
    a.draw(a.blank().poly([...top, ...bottom], colours[2]).bevel(colours[3], colours[0]));
  }
  function arc(a, cx, cy, radius, from, to) { // the trail a fast blade leaves: a crescent from one angle to another, widest in the middle
    const outer = [], inner = [];
    for (let k = 0; k <= 12; k++) { const u = k / 12, deg = from + (to - from) * u; outer.push(turn(cx, cy, deg, radius)); inner.unshift(turn(cx, cy, deg, radius - 1 - 6 * Math.sin(Math.PI * u))); }
    a.poly([...outer, ...inner], '#8fd0ff');
    for (let k = 0; k < 12; k++) a.line(...outer[k], ...outer[k + 1], '#ffffff');
  }
  function sword(a, hand, aim, colours) { // grip, guard and a blade with the slight curve of a katana: a bright edge over a darker back
    const guard = turn(...hand, aim, 2), bend = turn(...guard, aim, reach * 0.56), tip = turn(...bend, aim - 7, reach * 0.44);
    a.line(...turn(...hand, aim + 180, 4), ...guard, DARK, 2);
    for (const [dy, c] of [[1, colours[0]], [0, colours[2]]]) a.line(guard[0], guard[1] + dy, bend[0], bend[1] + dy, c).line(bend[0], bend[1] + dy, tip[0], tip[1] + dy, c);
    a.line(...turn(...guard, aim + 90, 2), ...turn(...guard, aim - 90, 2), gold);
  }
  // The other weapons. push: shoved along its aim (a spear thrust); pull: how far a bow is drawn, 0 to 1, or -1 just after the arrow has gone; glow: how big the flare on a staff is
  function held(a, hand, aim, { push = 0, pull = 0, glow = 0 }) {
    const shaft = (from, to) => { for (const [dy, c] of [[1, WOOD[0]], [0, WOOD[2]]]) a.line(from[0], from[1] + dy, to[0], to[1] + dy, c); };
    if (weapon === 'spear') {
      const grip = turn(...hand, aim, push), neck = turn(...grip, aim, 23), point = turn(...neck, aim, 8);
      shaft(turn(...grip, aim + 180, 14), neck);
      a.poly([turn(...neck, aim + 90, 2.5), point, turn(...neck, aim - 90, 2.5)], STEEL[1]).line(...turn(...neck, aim - 90, 2), ...point, STEEL[2]);
      a.line(...turn(...neck, aim + 180, 1), ...turn(...neck, aim + 180, 3), SCARF[2], 2); // tassel under the head
      if (push > 6) for (const side of [-3, 0, 3]) a.line(...turn(...turn(...point, aim, 3), aim + 90, side), ...turn(...turn(...point, aim, side ? 7 : 11), aim + 90, side), side ? '#8fd0ff' : '#ffffff'); // the thrust
    } else if (weapon === 'bow') {
      const up = turn(...hand, aim - 90, 12), down = turn(...hand, aim + 90, 12), belly = turn(...hand, aim, 5), nock = turn(...hand, aim + 180, Math.max(0, pull) * 7 - 1);
      for (const end of [up, down]) { const mid = turn(...belly, aim + (end === up ? -90 : 90), 5); shaft(end, mid); shaft(mid, belly); }
      a.line(...up, ...nock, '#dfe6f0').line(...nock, ...down, '#dfe6f0'); // string
      if (pull > 0) a.line(...nock, ...turn(...nock, aim, 16), WOOD[2]).px(...turn(...nock, aim, 17), STEEL[2]).px(...turn(...nock, aim, 1), SCARF[2]); // arrow on the string
      if (pull < 0) a.line(...turn(...hand, aim, 9), ...turn(...hand, aim, 20), '#ffffff'); // the arrow has just left
    } else {
      const head = turn(...hand, aim, 14);
      shaft(turn(...hand, aim + 180, 15), head);
      if (glow) a.ball(...head, 3 + glow, 3 + glow, [SCARF[2], SCARF[3], '#ffffff']);
      a.ball(...head, 3, 3, glow ? [SCARF[3], '#ffffff', '#ffffff'] : SCARF).px(head[0] - 1, head[1] - 1, '#ffffff'); // the orb
      if (glow > 2) for (let k = 0; k < 8; k++) a.px(...turn(...head, k * 45 + glow * 9, 5 + glow), '#ffffff');
    }
  }

  // One pose. bob: upper body pushed down; lean: upper body pushed forward; legs: [near, far] as [step forward, lift];
  // arm: sword arm angle (0 points forward, 90 down); aim: blade angle; sway: how hard scarf and hair are blown back; wave: where the scarf's ripple is; slash: [from, to] angles of a blade trail
  // arm2, aim2, slash2: the same for the far arm, used when there is a blade in each hand
  // kneel: 0 standing to 1 down on both knees; nod: head dropped forward; flat: scarf and scabbard hang along the body, for a pose that will be laid on the ground
  // push, pull, glow: see held()
  // part: 'legs' or 'upper' draws only that half, so the upper body can be tipped over while the legs stay put
  function figure(a, { bob = 0, lean = 0, legs = [[5, 0], [-5, 0]], arm = 60, aim = 30, sway = 0, wave = 0, slash = null, arm2 = 125, aim2 = 150, slash2 = null, kneel = 0, nod = 0, flat = false, part = '', push = 0, pull = 0, glow = 0 }) {
    const drop = kneel * 11, hipY = FY - 19 + drop, x = FX + lean, top = FY - 35 + bob + drop, hx = x + 1 + lean * 0.3 + nod * 0.7, hy = top - 7 + nod; // top: the shoulder line; (hx, hy): middle of the head
    if (part !== 'legs') {
      ribbon(a, x - 3, top + 1, 7, wave, flat ? -6 : sway, SCARF); ribbon(a, x - 3, top + 3, 5, wave + 2, flat ? -6 : sway, [SCARF[0], SCARF[0], SCARF[1], SCARF[2]]); // scarf tails
      if (long && !skull) a.draw(a.blank().poly([[hx - 5, hy - 5], [hx, hy], [x - 1, top + 2], [x - 4 - sway * 0.5, top + 9], [x - 6 - sway, top + 5], [x - 8 - sway, top + 7], [x - 8 - sway * 0.5, top + 1], [hx - 8, hy]], HAIR[1]).bevel(HAIR[2], HAIR[0])); // long hair down the back
      const far = [x - 2, top + 3], hand2 = turn(...far, dual ? arm2 : 150 - arm * 0.4, 8);
      if (dual) { if (slash2) arc(a, ...far, reach + 6, slash2[0], slash2[1]); sword(a, hand2, aim2, [STEEL[0], STEEL[0], STEEL[1]]); } // the far blade sits behind the body, so it is drawn first and a shade darker
      else if (blade) a.line(x - 2, hipY + 1, ...turn(x - 2, hipY + 1, flat ? 100 : 152, 17), DARK, 2).px(...turn(x - 2, hipY + 1, flat ? 100 : 152, 17), gold); // scabbard on the far hip
      a.limb(...far, ...hand2, 3, [ARMOUR[0], ARMOUR[0], ARMOUR[1]]); // far arm
      if (dual) a.ball(...hand2, 1.6, 1.6, [SKIN[0], SKIN[1]]);
    }
    if (part !== 'upper') legs.slice().reverse().forEach(([step, lift], i) => { // far leg first
      const near = i === 1, hipX = FX + lean * 0.5 + (near ? 2 : -2), c = near ? LEGS : [LEGS[0], LEGS[0], LEGS[1], LEGS[1]];
      // kneeling: the knee goes forward onto the ground and the shin folds back along it
      const fx = kneel ? hipX - 6 * kneel + (near ? 1 : -1) : hipX + step, fy = kneel ? FY : FY - lift, knee = kneel ? [hipX + 3 + 2 * kneel, FY - 3 - (1 - kneel) * 5] : [(hipX + fx) / 2 + 2, (hipY + fy - 3) / 2 - lift * 0.5];
      a.limb(hipX, hipY, ...knee, 5, c).limb(...knee, fx, fy - (kneel ? 2 : 4), 4, c); // wide trousers, gathered at the boot
      a.box(Math.round(fx) - 2, fy - 4, 5, 3, near ? BOOT : [BOOT[0], BOOT[0], BOOT[1]]).rect(Math.round(fx) - 2, fy - 1, kneel ? 5 : 7, 1, near ? BOOT[1] : BOOT[0]).rect(Math.round(fx) - 2, fy - 2, kneel ? 5 : 6, 1, near ? BOOT[1] : BOOT[0]); // boot with a toe
    });
    if (part === 'legs') return;
    a.draw(a.blank().poly([[x - 5, top + 9], [x + 5, top + 9], [x + 7, hipY + 5], [x + 1, hipY + 3], [x - 6, hipY + 5]], ARMOUR[1]).bevel(ARMOUR[2], ARMOUR[0])); // armoured skirt
    a.ball(x, top + 7, 5.6, 7.6, [ARMOUR[0], ARMOUR[1], ARMOUR[2], ARMOUR[3]]); // chest
    a.line(x - 3, top + 4, x + 4, top + 11, mix(armour, gold, 0.55)).px(x + 2, top + 5, ARMOUR[4]).px(x + 3, top + 4, ARMOUR[4]); // sword belt across the chest and a glint
    a.rect(x - 5, top + 12, 11, 2, SCARF[1]).rect(x - 5, top + 12, 11, 1, SCARF[2]).rect(x - 6, top + 13, 2, 5, SCARF[1]); // sash and its knot
    a.ball(x + 0.5, top + 0.5, 5.2, 2.6, [SCARF[0], SCARF[1], SCARF[2], SCARF[3]]); // scarf round the neck

    if (skull) { // a skull: round cranium, hollow eyes with a spark in them, a row of teeth
      a.ball(hx + 0.5, hy - 0.5, 6.2, 6, [SKIN[0], SKIN[1], SKIN[2], SKIN[3]]).rect(hx, hy + 4, 6, 3, SKIN[2]).rect(hx, hy + 6, 6, 1, SKIN[0]);
      for (const ex of [hx, hx + 4]) a.rect(ex, hy, 3, 3, DARK).px(ex + 1, hy + 1, SCARF[3]);
      a.px(hx + 3, hy + 3, DARK).px(hx + 1, hy + 5, DARK).px(hx + 3, hy + 5, DARK).px(hx + 5, hy + 5, DARK);
    } else {
      a.ball(hx - 1, hy - 1, 7.2, 6.8, [HAIR[1], HAIR[2], HAIR[3], HAIR[4]]); // hair on top and behind
      a.ball(hx + 1.5, hy + 1, 5.4, 5.6, [mix(skin, SKIN[1], 0.5), SKIN[2], SKIN[2], SKIN[2], SKIN[3]]); // face: mostly one tone, with only a soft shadow at the jaw
      a.poly([[hx - 7, hy - 4], [hx + 7, hy - 5], [hx + 8, hy - 1], [hx + 6, hy - 2.5], [hx + 4.5, hy + 1], [hx + 2.5, hy - 2.5], [hx, hy], [hx - 2, hy - 2], [hx - 4, hy + 5], [hx - 6, hy + 2]], HAIR[3]); // fringe and a lock in front of the ear
      a.line(hx - 5, hy - 6, hx + 3, hy - 7, HAIR[4]).px(hx - 3, hy + 3, HAIR[2]).px(hx - 4, hy + 1, HAIR[2]);
      for (const ex of [hx + 1, hx + 5]) a.rect(ex, hy + 1, 2, 2, DARK).px(ex + 1, hy + 1, '#ffffff'); // eyes
      a.line(hx, hy - 1, hx + 2, hy, '#5a6988').line(hx + 5, hy, hx + 6, hy - 1, '#5a6988'); // a stern brow
      a.px(hx + 4, hy + 5, mix(skin, '#743f39', 0.55)).px(hx + 5, hy + 5, mix(skin, '#743f39', 0.55)); // mouth
    }
    if (beard) a.poly([[hx - 2, hy + 4], [hx + 3, hy + 6], [hx + 7, hy + 4], [hx + 5, hy + 12], [hx + 1, hy + 9]], HAIR[3]).line(hx, hy + 6, hx + 3, hy + 10, HAIR[2]);
    const cloth = (points, c = HAT) => a.draw(a.blank().poly(points, c[2]).bevel(c[3], c[0]));
    if (hat === 'kasa') { cloth([[hx - 12, hy - 2], [hx + 1, hy - 11], [hx + 13, hy - 2], [hx + 13, hy - 1], [hx - 12, hy - 1]]); a.rect(hx - 3, hy, 10, 1, SKIN[1]).line(hx - 6, hy - 4, hx, hy - 8, HAT[1]); } // a wide straw hat and its shadow on the face
    if (hat === 'hood') cloth([[hx - 8, hy + 6], [hx - 9, hy - 3], [hx - 5, hy - 9], [hx + 3, hy - 10], [hx + 8, hy - 5], [hx + 6, hy - 3], [hx + 2, hy - 5], [hx - 2, hy - 3], [hx - 4, hy + 6]]);
    if (hat === 'point') { cloth([[hx - 6, hy - 4], [hx + 7, hy - 5], [hx + 2, hy - 14], [hx - 5 - sway, hy - 20], [hx - 2, hy - 13]]); cloth([[hx - 11, hy - 4], [hx + 12, hy - 5], [hx + 12, hy - 3], [hx - 11, hy - 2]]); a.rect(hx - 5, hy - 7, 11, 2, SCARF[2]); } // a pointed hat with a band

    const shoulder = [x + 1, top + 3], hand = turn(...shoulder, arm, 9);
    if (blade && slash) arc(a, ...shoulder, reach + 6, slash[0], slash[1]);
    if (blade) sword(a, hand, aim, STEEL); else held(a, hand, aim, { push, pull, glow });
    a.limb(...shoulder, ...hand, 3, [ARMOUR[1], ARMOUR[2], ARMOUR[3]]).ball(...hand, 1.8, 1.8, SKIN); // sword arm and hand
    a.ball(x + 1, top + 3, 3.6, 3.2, [ARMOUR[1], ARMOUR[2], ARMOUR[3], ARMOUR[4]]).line(x - 2, top + 5, x + 4, top + 5, mix(armour, gold, 0.55)); // shoulder guard with a trim
  }
  const draw = (a, pose) => { figure(a, pose); a.outline(); };

  const s = sprite({ w: W, h: H, name, anchor: [FX, FY], palette }); // no palette by default: squeezing to a number of colours made the skin's outline borrow the scarf's red
  const stride = [[6, 0], [7, 0], [2, 0], [-4, 1], [-7, 2], [0, 3]]; // one foot through a step: forward, planted, passing under, pushed back, lifted, swung forward
  s.anim('idle', 4, 190, (a, t, i) => draw(a, { bob: i >> 1, wave: t * 6.283, sway: 0.4, arm: REST.arm, aim: REST.aim - (i >> 1), aim2: 150 + (i >> 1) }));
  s.anim('walk', 6, 105, (a, t, i) => draw(a, { bob: [0, 1, 0, 0, 1, 0][i], lean: 2, legs: [stride[i], stride[(i + 3) % 6]], arm: REST.arm + 10 + [8, 0, -8, -10, 0, 8][i], aim: REST.aim + 5, arm2: 120 - [8, 0, -8, -10, 0, 8][i], aim2: 155, wave: t * 6.283, sway: 1.6 }));
  if (blade) s.anim('attack', 6, [130, 90, 45, 70, 110, 130], (a, t, i) => draw(a, { // wind up over the shoulder, cut down and forward, hold the finish, recover
    lean: [-1, -3, 5, 6, 3, 0][i], bob: [0, 0, 1, 2, 1, 0][i], arm: [10, -115, -15, 50, 62, 60][i], aim: [-50, -140, -30, 55, 48, 30][i],
    legs: [[[5, 0], [4, 0], [9, 0], [10, 0], [7, 0], [5, 0]][i], [-5, 0]], slash: [null, null, [-110, -15], [-40, 62], null, null][i], sway: [0.6, 1.4, 2.6, 2, 1, 0.4][i], wave: i * 1.3,
    // with two blades the far one follows half a beat later with a rising cut, so the two trails cross
    arm2: [140, 190, 160, 150, -25, 125][i], aim2: [165, -160, 175, 170, -45, 150][i], slash2: [null, null, null, null, [80, -50], null][i], ...(dual && i === 4 && { arm: 40, aim: 20 }),
  }));
  const lunge = [[5, 0], [4, 0], [10, 0], [11, 0], [7, 0], [5, 0]];
  if (weapon === 'spear') s.anim('attack', 6, [130, 100, 45, 80, 110, 130], (a, t, i) => draw(a, { // draw back, thrust, hold, recover
    lean: [-1, -4, 6, 7, 3, 0][i], bob: [0, 0, 1, 1, 0, 0][i], arm: [55, 40, 12, 8, 35, 62][i], aim: [-15, -8, 0, 0, -10, -22][i], push: [-2, -6, 8, 10, 3, 0][i], legs: [lunge[i], [-5, 0]], sway: [0.6, 1.4, 2.6, 2, 1, 0.4][i], wave: i * 1.3 }));
  if (weapon === 'bow') s.anim('attack', 6, [120, 110, 170, 60, 110, 130], (a, t, i) => draw(a, { // raise, draw, aim, loose, lower
    lean: [0, -1, -2, -2, 1, 0][i], arm: [40, 5, 0, 0, 8, 68][i], aim: [10, 2, 0, 0, 4, 12][i], pull: [0, 0.5, 1, -1, 0, 0][i], sway: [0.4, 0.6, 0.8, 1.8, 1, 0.4][i], wave: i * 1.3 }));
  if (weapon === 'staff') s.anim('attack', 6, [130, 110, 140, 60, 110, 130], (a, t, i) => draw(a, { // lift the staff, gather light, swing it forward to cast, recover
    lean: [0, -2, -3, 5, 3, 0][i], bob: [0, 0, 0, 1, 1, 0][i], arm: [10, -25, -55, 5, 15, 20][i], aim: [-85, -95, -105, -25, -45, -80][i], glow: [0, 1, 3, 5, 2, 0][i], legs: [lunge[i === 3 ? 2 : 0], [-5, 0]], sway: [0.4, 1, 1.6, 2.4, 1, 0.4][i], wave: i * 1.3 }));
  s.anim('hurt', 3, [70, 110, 110], (a, t, i) => { draw(a, { lean: [-3, -5, -2][i], bob: [1, 2, 1][i], arm: 105, aim: blade ? 65 : REST.aim, arm2: 150, aim2: 120, sway: -1.2, wave: i * 1.5 }); if (!i) a.recolour(() => '#ffffff'); });
  s.anim('death', 6, [110, 150, 280, 110, 130, 600], (a, t, i) => { // staggers, drops to the knees leaning on the sword, tips forward and lies still
    const ground = art => art.each((c, x, y) => y > FY ? null : undefined).outline(); // nothing shows below the ground: the planted blade and whatever the body lies on
    if (i < 3) return ground((figure(a, [{ lean: -2, bob: 2, arm: 100, aim: blade ? 60 : REST.aim, arm2: 140, aim2: 120, sway: -1, wave: 0 },
      { kneel: 0.55, lean: 1, nod: 1, arm: 85, aim: REST.prop, arm2: 120, aim2: 110, sway: 0.2, wave: 1 }, { kneel: 1, lean: 2, nod: 3, bob: 1, arm: 80, aim: REST.prop, arm2: 110, aim2: 100, sway: 0, wave: 2 }][i]), a));
    const up = a.blank(), knelt = { kneel: 1, lean: 2, nod: 3, bob: 1, arm: 70, aim: blade ? 60 : weapon === 'bow' ? 40 : -55, arm2: 100, aim2: 90, wave: 3 };
    if (i < 5) { // the legs stay kneeling while everything above the hips tips forward over them
      figure(a, { ...knelt, part: 'legs' }); figure(up, { ...knelt, part: 'upper', flat: i === 4 });
      return ground(a.draw(up.turn([38, 72][i - 3], FX + 2, FY - 8, [1, 3][i - 3], [0, 2][i - 3])));
    }
    figure(up, { legs: [[0, 0], [-1, 0]], arm: 70, aim: REST.lie, arm2: 95, aim2: 60, nod: 1, wave: 4, flat: true }); // stretched out, then laid flat, face down
    ground(a.draw(up.turn(90, FX, FY, -9, -6)));
  });
  return s;
};
