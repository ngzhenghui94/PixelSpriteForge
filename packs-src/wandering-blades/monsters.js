'use strict';
// The monsters of the Wandering Blades pack. Like the cast they all face right, share the pack palette and outline, and have idle, walk, attack, hurt and death.
// Run: node forge.js packs-src/wandering-blades/monsters.js --out packs/wandering-blades
const look = require('./look.js'), slime = require('../../sprites/examples/slime.js'), DARK = '#181425';
const flash = a => a.recolour(() => '#ffffff'); // the first frame of every hurt animation
const grounded = (a, floor) => a.each((c, x, y) => y > floor ? null : undefined).outline(); // nothing shows below the ground

function bat({ sprite, ramp }) {
  const FX = 40, FY = 66, FUR = ramp('#5b3a78', 5), WING = ramp('#793a80', 4); // wings a shade brighter than the body, or they vanish into the outline
  // rise: how high the body is above the ground; flap: wings from 1 (up) to -1 (down); dx: pushed forward; bite: mouth open; fold: wings wrapped round the body
  function body(a, { rise = 26, flap = 0, dx = 0, bite = false, fold = false }) {
    const cx = FX + dx, cy = FY - rise;
    for (const side of [-1, 1]) {
      const tip = fold ? [cx + side * 6, cy + 8] : [cx + side * 18, cy - 2 - flap * 10], mid = fold ? [cx + side * 7, cy + 1] : [cx + side * 9, cy - 2 - flap * 6];
      a.draw(a.blank().poly([[cx + side * 3, cy - 3], mid, tip, [cx + side * 13, cy + 4 - flap * 3], [cx + side * 10, cy + 1 - flap * 2], [cx + side * 7, cy + 6 - flap], [cx + side * 3, cy + 3]], WING[2]).bevel(WING[3], WING[0]));
      if (!fold) a.line(cx + side * 3, cy - 2, ...tip, WING[0]); // the wing's finger bone
    }
    a.ball(cx, cy, 5.5, 6, [FUR[0], FUR[1], FUR[2], FUR[3]]);
    for (const side of [-1, 1]) a.poly([[cx + side * 2, cy - 4], [cx + side * 5, cy - 11], [cx + side * 6, cy - 3]], FUR[2]).px(cx + side * 4, cy - 7, '#f5a097'); // ears
    a.ball(cx + 1, cy + 2, 3, 2.6, [FUR[2], FUR[3], FUR[4]]); // muzzle
    for (const ex of [cx - 1, cx + 3]) a.rect(ex, cy - 2, 2, 2, '#df3e23').px(ex + 1, cy - 2, '#ffd541'); // eyes
    if (bite) a.rect(cx, cy + 2, 4, 3, DARK).px(cx, cy + 2, '#ffffff').px(cx + 3, cy + 2, '#ffffff');
    else a.px(cx + 1, cy + 3, '#ffffff').px(cx + 3, cy + 3, '#ffffff'); // fangs
    a.px(cx - 2, cy + 6, FUR[0]).px(cx + 2, cy + 6, FUR[0]); // feet
  }
  const draw = (a, pose) => { body(a, pose); a.outline(); }, beat = [1, 0, -1, 0];
  const s = sprite({ w: 88, h: 72, name: 'bat', anchor: [FX, FY], palette: look.palette });
  s.anim('idle', 4, 120, (a, t, i) => draw(a, { flap: beat[i], rise: 26 + [0, 1, 2, 1][i] }));
  s.anim('walk', 4, look.walk, (a, t, i) => draw(a, { flap: beat[i], rise: 25 + [0, 1, 2, 1][i], dx: 2 }));
  s.anim('attack', 6, [110, 110, 50, 90, 100, 120], (a, t, i) => draw(a, { flap: [1, 1, -1, -1, 0, 1][i], rise: [30, 34, 20, 14, 20, 26][i], dx: [-2, -4, 8, 15, 8, 0][i], bite: i === 2 || i === 3 })); // rises, swoops down and forward to bite
  s.anim('hurt', 3, look.hurt, (a, t, i) => { draw(a, { flap: -1, rise: 26, dx: [-3, -5, -2][i] }); if (!i) flash(a); });
  s.anim('death', 5, [100, 110, 110, 130, 600], (a, t, i) => { // wings fold and it drops out of the air
    if (!i) return draw(a, { flap: -1, rise: 25, dx: -2 });
    const up = a.blank(), rise = [0, 17, 8, 4, 4][i];
    body(up, { fold: true, rise });
    a.draw(up.turn([0, 0, 50, 90, 90][i], FX, FY - rise));
    grounded(a, FY);
  });
  return s;
}

function ghost({ sprite, ramp }) {
  const FX = 40, FY = 66, C = ramp('#c7cfdd', 5), EYE = '#2a2f4e';
  // rise: gap under the hem; lean: tilted forward; hem: which bumps of the ragged hem hang low; reach: arms pushed forward; gape: mouth wide open; fade: 0 solid to 1 gone
  function body(a, { rise = 8, lean = 0, hem = 0, reach = 0, gape = false, fade = 0 }) {
    const cx = FX + lean, bottom = FY - rise, top = bottom - 34, g = a.blank();
    g.poly([[cx - 10, top + 20], [cx - 17 - lean, bottom - 8], [cx - 22 - lean * 2, bottom - 3], [cx - 10, bottom - 4]], C[3]); // a trailing wisp
    g.oval(cx, top + 10, 10, 10, C[3]).rect(cx - 10, top + 10, 21, 19, C[3]);
    for (let k = 0; k < 4; k++) g.oval(cx - 8 + k * 5.4, bottom - 5 + (k + hem) % 2 * 2, 3, 3.5, C[3]); // ragged hem
    a.draw(g.bevel(C[4], C[1])).rect(cx + 7, top + 12, 2, 16, C[2]).ball(cx - 4, top + 5, 3, 2.5, [C[4], '#ffffff']); // body, a shaded side and a shine
    for (const ex of [cx + 1, cx + 6]) a.rect(ex, top + 8, 3, 4, EYE).px(ex + 1, top + 10, '#20d6c7'); // hollow eyes with a spark
    a.oval(cx + 5, top + 17 + (gape ? 1 : 0), gape ? 3 : 1.6, gape ? 4 : 1, EYE);
    a.ball(cx + 9 + reach, top + 20, 3, 2.5, [C[2], C[3], C[4]]).ball(cx + 5 + reach * 0.7, top + 24, 2.6, 2.2, [C[1], C[2], C[3]]); // little hands
    a.outline();
    if (fade) a.each((c, x, y) => c && ((x * 7 + y * 13) % 16 < fade * 16 || y > bottom - fade * 30) ? null : undefined); // thins out and is eaten from the hem upward
  }
  const s = sprite({ w: 88, h: 72, name: 'ghost', anchor: [FX, FY], palette: look.palette });
  s.anim('idle', 4, look.idle, (a, t, i) => body(a, { rise: 8 + [0, 1, 2, 1][i], hem: i }));
  s.anim('walk', 4, look.walk, (a, t, i) => body(a, { rise: 8 + [0, 1, 2, 1][i], hem: i, lean: 3 }));
  s.anim('attack', 6, [120, 110, 50, 90, 100, 120], (a, t, i) => body(a, { lean: [-2, -4, 6, 10, 4, 0][i], reach: [0, -1, 5, 7, 3, 0][i], gape: i === 2 || i === 3, hem: i, rise: [8, 10, 7, 6, 7, 8][i] }));
  s.anim('hurt', 3, look.hurt, (a, t, i) => { body(a, { lean: [-3, -5, -2][i], hem: i }); if (!i) flash(a); });
  s.anim('death', 5, [110, 120, 130, 150, 400], (a, t, i) => body(a, { rise: 8 + i * 2, hem: i, gape: true, fade: [0.12, 0.32, 0.55, 0.78, 0.94][i] })); // drifts up and fades to a few motes
  return s;
}

function mushroom({ sprite, ramp }) {
  const FX = 36, FY = 58, CAP = ramp('#b4202a', 5), STEM = ramp('#f4d29c', 4), FOOT = ramp('#71413b', 3);
  // bob: body pushed down; lean: pushed forward; step: [near, far] feet lifted; squash: cap pressed flat; puff: spores thrown ahead; sit: 0 standing to 1 slumped on the ground; shut: eyes closed
  function body(a, { bob = 0, lean = 0, step = [0, 0], squash = 0, puff = 0, sit = 0, shut = false }) {
    const cx = FX + lean, base = FY - 3 + bob + sit * 2, capY = base - 17 + squash;
    a.ball(FX - 4, FY - 2 - step[1], 3.6, 2.6, [FOOT[0], FOOT[0], FOOT[1]]).ball(FX + 5 + sit * 3, FY - 2 - step[0], 3.6, 2.6, FOOT); // feet
    a.ball(cx - 7, base - 7, 2.2, 2.6, [STEM[0], STEM[1]]); // far arm
    a.ball(cx, base - 8, 7, 8.5, STEM); // the stem is the body
    for (const ex of [cx, cx + 4]) shut ? a.rect(ex, base - 9, 2, 1, DARK) : a.rect(ex, base - 10, 2, 3, DARK).px(ex + 1, base - 10, '#ffffff');
    a.line(cx - 1, base - 12, cx + 2, base - 11, DARK).line(cx + 4, base - 11, cx + 6, base - 12, DARK).line(cx + 2, base - 5, cx + 4, base - 5, DARK); // a scowl
    a.ball(cx + 7, base - 6, 2.2, 2.6, STEM); // near arm
    a.ball(cx + lean * 0.4, capY, 14, 9 - squash, CAP).rect(cx - 11 + lean * 0.4, capY + 6 - squash, 23, 2, STEM[1]).rect(cx - 9 + lean * 0.4, capY + 8 - squash, 19, 1, STEM[0]); // cap and gills
    for (const [dx, dy, r] of [[-6, -3, 2.6], [3, -5, 2.1], [9, -1, 1.8], [-1, 2, 1.5]]) a.ball(cx + dx + lean * 0.4, capY + dy, r, r * 0.8, ['#f4d29c', '#ffffff']); // spots
    for (let k = 0; k < puff * 5; k++) a.px(cx + 15 + k * 3 + puff, capY + 2 + (k * 7) % 9, k & 1 ? '#ffd541' : '#f4d29c'); // spores
  }
  const draw = (a, pose) => { body(a, pose); a.outline(); };
  const s = sprite({ w: 88, h: 64, name: 'mushroom', anchor: [FX, FY], palette: look.palette });
  s.anim('idle', 4, look.idle, (a, t, i) => draw(a, { bob: i >> 1, squash: i >> 1 }));
  s.anim('walk', 6, look.walk, (a, t, i) => draw(a, { lean: 1, bob: [0, 1, 0, 0, 1, 0][i], step: [[2, 1, 0, 0, 0, 1][i], [0, 0, 1, 2, 1, 0][i]] }));
  s.anim('attack', 6, [130, 100, 50, 90, 110, 130], (a, t, i) => draw(a, { lean: [-2, -4, 5, 8, 3, 0][i], squash: [0, 1, 0, 0, 1, 0][i], bob: [0, 1, 0, 0, 1, 0][i], puff: [0, 0, 1, 2, 0, 0][i] })); // rears back, butts forward with its cap and throws spores
  s.anim('hurt', 3, look.hurt, (a, t, i) => { draw(a, { lean: [-2, -4, -2][i], squash: 1 }); if (!i) flash(a); });
  s.anim('death', 6, [110, 150, 280, 110, 130, 600], (a, t, i) => { // staggers, slumps down, tips forward onto its cap and lies still
    if (i < 3) return draw(a, [{ lean: -2, squash: 1 }, { sit: 0.5, squash: 1, shut: true }, { sit: 1, squash: 2, bob: 1, shut: true }][i]);
    const up = a.blank();
    body(up, { sit: 1, squash: 2, bob: 1, shut: true });
    grounded(a.draw(up.turn([35, 68, 90][i - 3], FX + 4, FY - 2, [1, 3, 5][i - 3], [0, 0, -3][i - 3])), FY);
  });
  return s;
}

function golem({ sprite, ramp }) {
  const FX = 50, FY = 76, ROCK = ramp('#6d758d', 5), FAR = [ROCK[0], ROCK[0], ROCK[1]], CORE = ['#20d6c7', '#a6fcdb', '#ffffff'];
  const turn = (x, y, deg, len) => [x + len * Math.cos(deg * Math.PI / 180), y + len * Math.sin(deg * Math.PI / 180)];
  // bob, lean: as for the cast; step: [near, far] feet lifted; arm, arm2: near and far arm angles (0 forward, 90 down); glow: 0 dead to 2 blazing; kneel: 0 standing to 1 on its knees; slam: shock thrown along the ground
  function body(a, { bob = 0, lean = 0, step = [0, 0], arm = 84, arm2 = 100, glow = 1, kneel = 0, slam = 0 }) {
    const x = FX + lean, drop = kneel * 11, hip = FY - 20 + drop, top = hip - 27 + bob, lit = glow ? CORE : [ROCK[0], ROCK[1], ROCK[1]];
    const limb = (from, deg, colours) => { const fist = turn(...from, deg, 15); a.limb(...from, ...fist, 7, colours).box(Math.round(fist[0]) - 5, Math.round(fist[1]) - 4, 10, 10, colours); };
    limb([x - 9, top + 7], arm2, FAR);
    for (const [k, lx, colours] of [[1, x - 10, FAR], [0, x + 1, [ROCK[0], ROCK[2], ROCK[3]]]]) { // far leg, near leg: blocks that shorten as it kneels
      a.box(lx, hip - step[k], 10, 20 - drop, colours).box(lx - 1 + kneel * 3, FY - 5 - step[k], 13, 5, colours);
    }
    a.box(x - 13, top, 27, 28, [ROCK[0], ROCK[2], ROCK[4]]).rect(x - 12, top + 22, 25, 1, ROCK[1]); // chest
    a.line(x - 9, top + 3, x - 5, top + 9, ROCK[0]).line(x - 5, top + 9, x - 8, top + 14, ROCK[0]).line(x + 8, top + 18, x + 11, top + 25, ROCK[0]); // cracks
    a.rect(x - 12, top + 1, 6, 2, '#5daf8d').rect(x - 12, top + 3, 3, 2, '#328464').rect(x + 6, top + 1, 5, 1, '#5daf8d'); // moss
    a.ball(x + 2, top + 13, 5, 5, [ROCK[0], ROCK[1]]).ball(x + 2, top + 13, 3.2 + (glow > 1 ? 1 : 0), 3.2 + (glow > 1 ? 1 : 0), lit); // the core in its socket
    a.box(x - 4, top - 10, 13, 11, [ROCK[1], ROCK[3], ROCK[4]]).rect(x - 4, top - 4, 13, 1, ROCK[1]); // head
    for (const ex of [x + 2, x + 6]) a.rect(ex, top - 7, 2, 2, lit[0]).px(ex + 1, top - 7, lit[2]);
    limb([x + 11, top + 7], arm, [ROCK[1], ROCK[3], ROCK[4]]);
    for (let k = 0; k < slam * 4; k++) a.line(x + 22 + k * 7, FY - 1, x + 25 + k * 7, FY - 3 - (slam * 3 - k), k & 1 ? CORE[1] : '#ffffff'); // the ground jumps where the fist lands
  }
  const draw = (a, pose) => { body(a, pose); a.outline(); };
  const s = sprite({ w: 120, h: 84, name: 'golem', anchor: [FX, FY], palette: look.palette });
  s.anim('idle', 4, look.idle, (a, t, i) => draw(a, { bob: i >> 1, glow: 1 + (i >> 1) }));
  s.anim('walk', 6, look.walk + 25, (a, t, i) => draw(a, { lean: 1, bob: [0, 1, 0, 0, 1, 0][i], step: [[3, 1, 0, 0, 0, 2][i], [0, 0, 2, 3, 1, 0][i]], arm: 84 + [8, 0, -8, -8, 0, 8][i], arm2: 100 - [8, 0, -8, -8, 0, 8][i] }));
  s.anim('attack', 6, [150, 130, 50, 110, 120, 140], (a, t, i) => draw(a, { lean: [-1, -3, 4, 5, 2, 0][i], bob: [0, 0, 2, 3, 1, 0][i], arm: [20, -80, 30, 62, 70, 84][i], glow: [1, 2, 2, 2, 1, 1][i], slam: [0, 0, 1, 2, 0, 0][i] })); // lifts a fist overhead and brings it down
  s.anim('hurt', 3, look.hurt, (a, t, i) => { draw(a, { lean: [-2, -4, -2][i], bob: 1, arm: 100, glow: 2 }); if (!i) flash(a); });
  s.anim('death', 6, [120, 160, 300, 120, 140, 600], (a, t, i) => { // staggers, drops to its knees as the core goes dark, tips forward and breaks into rubble
    if (i < 3) return draw(a, [{ lean: -2, bob: 1, glow: 2 }, { kneel: 0.55, lean: 1, glow: 1, arm: 95 }, { kneel: 1, lean: 2, bob: 2, glow: 0, arm: 100 }][i]);
    if (i < 5) { const up = a.blank(); body(up, { kneel: 1, lean: 2, bob: 2, glow: 0, arm: 70 }); return grounded(a.draw(up.turn([24, 52][i - 3], FX + 10, FY, [1, 4][i - 3], 0)), FY); }
    for (const [bx, by, w, h, c] of [[-6, -9, 20, 9, 2], [14, -7, 13, 7, 3], [-17, -6, 11, 6, 1], [3, -17, 14, 9, 3], [26, -5, 8, 5, 2], [-3, -22, 8, 6, 1], [19, -13, 9, 6, 2]]) a.box(FX + bx, FY + by, w, h, [ROCK[0], ROCK[c], ROCK[Math.min(4, c + 1)]]);
    a.ball(FX + 22, FY - 3, 2.5, 2.5, [ROCK[0], ROCK[1]]).rect(FX - 16, FY - 7, 5, 1, '#5daf8d').outline(); // the dead core lies among the stones
  });
  return s;
}

module.exports = kit => [
  slime(kit, { name: 'slime', gel: '#59c135', bud: '#f5a097', palette: look.palette }),
  slime(kit, { name: 'ember-slime', gel: '#df3e23', leaf: '#fa6a0a', bud: '#ffd541', palette: look.palette }),
  bat(kit), ghost(kit), mushroom(kit), golem(kit),
];
