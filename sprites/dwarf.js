'use strict';
// A stout dwarf axeman, chibi build, side view facing right: steel helm with a crest, a huge beard, a broad single-bit axe.
// Animations: idle, and attack: a leaping ground slam that bursts the ground into rubble and dust which then settles.
// Four colour schemes from one template (gold, ash, steel, ember); pick one with --set scheme=steel, or get all four by default.
// Run: node forge.js sprites/dwarf.js --out sprites/out
const SCHEMES = {
  gold: { beard: '#f2c53d', crest: '#f2c53d', armour: '#868a94', helm: '#a3a9b4', cloth: '#e9e1cd', boots: '#6b4630', band: '#c8303a', rock: '#8a8580' },
  ash: { beard: '#f5dd93', crest: '#f5dd93', armour: '#a7a9ad', helm: '#c2c6cc', cloth: '#f4efe2', boots: '#8a6a4c', band: '#e06048', rock: '#aaa49a' },
  steel: { beard: '#dfe6f0', crest: '#c0cbdc', armour: '#4a5068', helm: '#7a86a0', cloth: '#8b9bb4', boots: '#3a4466', band: '#c8303a', rock: '#5c6274' },
  ember: { beard: '#f7962f', crest: '#f7962f', armour: '#b4202a', helm: '#d04a3a', cloth: '#f2c9a0', boots: '#5a2a2a', band: '#fee761', rock: '#8e3a32' },
};

module.exports = (kit, o = {}) => {
  const schemes = o.scheme ? [o.scheme] : Object.keys(SCHEMES);
  for (const k of schemes) if (!SCHEMES[k]) throw new Error(`dwarf: no scheme "${k}"; try ${Object.keys(SCHEMES).join(', ')}`);
  const out = schemes.map(k => dwarf(kit, { name: `dwarf_${k}`, ...SCHEMES[k], ...o }));
  return out.length === 1 ? out[0] : out;
};

function dwarf({ sprite, ramp, tone, mix, rng }, o) {
  const { name, skin = '#e8b796', beard, crest, armour, helm, cloth, boots, band, rock, wood = '#8a5a3c', steel = '#c9d0da', palette } = o;
  const BEARD = ramp(beard, 5), CREST = ramp(crest), ARM = ramp(armour, 5), HELM = ramp(helm, 5), CLOTH = ramp(cloth), BOOT = ramp(boots, 3), WOOD = ramp(wood, 3),
    STEEL = ramp(steel, 5), SKIN = ramp(skin), ROCK = ramp(rock, 5), DARK = '#181425', GOLD = '#feae34';
  const W = 92, H = 72, FX = 34, FY = 66; // the feet stand on (FX, FY)
  const dir = deg => [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)];
  const turn = (x, y, deg, len) => { const [c, s] = dir(deg); return [x + len * c, y + len * s]; };
  const solid = (a, points, c) => a.draw(a.blank().poly(points, c[2]).bevel(c[3], c[0])); // a flat shape made to look solid

  // The axe, held at hand and pointing along aim; the edge leads a downward swing, so it faces aim + 90
  function axe(a, hand, aim) {
    const [du, dv] = dir(aim), [nu, nv] = dir(aim + 90), P = (u, v) => [hand[0] + du * u + nu * v, hand[1] + dv * u + nv * v];
    a.limb(...P(-5, 0), ...P(16, 0), 2, WOOD);
    solid(a, [P(10, 0), P(14, 0), P(13, -3), P(11, -3)], [STEEL[0], STEEL[1], STEEL[1], STEEL[2]]); // the back of the head
    solid(a, [P(10, 1), P(14, 1), P(17, 5), P(18, 10), P(13, 11), P(7, 10), P(9, 5)], [STEEL[1], STEEL[1], STEEL[2], STEEL[4]]); // the blade
    a.line(...P(17.5, 9.5), ...P(13, 10.5), '#ffffff').line(...P(13, 10.5), ...P(7.5, 9.5), STEEL[4]); // a bright edge
    a.px(...P(12, 4), STEEL[1]).px(...P(12, 0), DARK); // the rivet through the haft
  }

  // One pose. lift: off the ground; lean: upper body forward; crouch: body pressed down over bent legs;
  // legs: [near, far] as [step, lift]; arm: near arm angle (0 forward, 90 down, -90 up); aim: the axe haft's angle;
  // two: the far hand joins the grip; sway: how far the crest is blown back; nod: head tipped forward
  function figure(a, { lift = 0, lean = 0, crouch = 0, legs = [[3, 0], [-3, 0]], arm = 70, aim = 15, two = false, sway = 0, nod = 0 }) {
    const base = FY - lift, x = FX + lean, hipY = base - 9 + crouch, top = hipY - 10, hx = x + 2 + nod, hy = top - 8 + nod * 0.5;
    const shoulder = [x, top + 2], hand = turn(...shoulder, arm, 8), far = [x - 3, top + 1];
    const hand2 = two ? turn(...hand, aim + 180, 3) : turn(...far, 100, 6);

    a.limb(...far, ...hand2, 3, [ARM[0], ARM[0], ARM[1]]).ball(...hand2, 1.6, 1.6, [BOOT[0], BOOT[1]]); // far arm and glove
    legs.slice().reverse().forEach(([step, up], i) => { // far leg first
      const near = i === 1, hipX = FX + lean * 0.4 + (near ? 2 : -2), fx = hipX + step + (near ? 1 : -1) * crouch * 0.5, fy = base - up;
      a.limb(hipX, hipY, fx, fy - 3, 5, near ? CLOTH : [CLOTH[0], CLOTH[0], CLOTH[1], CLOTH[1]]); // baggy trousers
      const B = near ? BOOT : [BOOT[0], BOOT[0], BOOT[1]];
      a.box(Math.round(fx) - 3, fy - 4, 6, 4, B).rect(Math.round(fx) - 3, fy - 1, 8, 1, B[1]).rect(Math.round(fx) + 3, fy - 2, 1, 1, B[1]); // boot and its toe
    });
    solid(a, [[x - 7, hipY - 3], [x + 7, hipY - 3], [x + 8, hipY + 3], [x + 2, hipY + 2], [x - 8, hipY + 3]], CLOTH); // tunic skirt
    a.ball(x, top + 5, 7.5, 7.5, [ARM[0], ARM[1], ARM[2], ARM[3]]); // barrel chest in mail
    for (let r = top + 1; r < hipY - 3; r += 2) for (let c = x - 5 + (r & 2 ? 1 : 0); c < x + 6; c += 3) a.px(c, r, ARM[1]); // mail rings
    a.rect(x - 7, hipY - 4, 15, 2, BOOT[1]).rect(x - 7, hipY - 4, 15, 1, BOOT[2]).rect(x + 1, hipY - 5, 3, 4, GOLD).px(x + 2, hipY - 4, BOOT[0]); // belt and buckle

    a.ball(hx, hy, 8.2, 7.4, [HELM[0], HELM[1], HELM[2], HELM[3], HELM[4]]); // the helm
    a.rect(hx - 8, hy + 1, 16, 2, HELM[1]).rect(hx - 8, hy + 1, 16, 1, HELM[3]); // its rim
    a.rect(hx + 1, hy + 3, 7, 4, SKIN[2]).rect(hx + 1, hy + 3, 7, 1, SKIN[1]); // face, shadowed under the rim
    a.rect(hx + 2, hy + 4, 1, 2, DARK).rect(hx + 6, hy + 4, 1, 2, DARK).px(hx + 2, hy + 4, '#ffffff'); // eyes
    a.rect(hx + 4, hy + 1, 2, 6, HELM[2]).px(hx + 4, hy + 1, HELM[4]); // nose guard
    a.limb(...shoulder, ...hand, 3, [ARM[1], ARM[2], ARM[3]]); // near arm, under the beard
    a.ball(...shoulder, 3.6, 3, [HELM[1], HELM[2], HELM[3], HELM[4]]); // pauldron
    solid(a, [[hx - 4, hy + 4], [hx + 1, hy + 6], [hx + 9, hy + 6], [hx + 10, hy + 9], [hx + 8, hy + 15], [hx + 5, hy + 19], [hx + 2, hy + 15], [hx - 2, hy + 13], [hx - 5, hy + 8]],
      [BEARD[0], BEARD[1], BEARD[2], BEARD[4]]); // the beard, over the chest
    a.line(hx + 1, hy + 7, hx + 9, hy + 7, BEARD[4]).line(hx + 3, hy + 10, hx + 5, hy + 16, BEARD[1]).line(hx + 7, hy + 10, hx + 7, hy + 13, BEARD[1]); // moustache and strands
    a.rect(hx + 4, hy + 17, 3, 2, band); // a clasp on the braid
    solid(a, [[hx - 2, hy - 7], [hx + 3, hy - 9], [hx + 1, hy - 13], [hx - 6 - sway, hy - 15], [hx - 11 - sway * 1.5, hy - 12], [hx - 9 - sway, hy - 9], [hx - 7, hy - 6]], CREST); // the crest, swept back
    a.rect(hx - 3, hy - 9, 5, 2, band).px(hx - 2, hy - 9, tone(band, 2)); // band at its root

    axe(a, hand, aim);
    a.ball(...hand, 1.9, 1.9, BOOT); // glove round the haft
  }

  // The burst where the axe bites: k counts frames from the hit. Rocks fly out and fall, spikes of ground heave up then sink, dust spreads and thins.
  const IMPACT = [FX + 21, FY];
  const pieces = (() => { const r = rng(7); return Array.from({ length: 24 }, () => ({ vx: (r() - 0.45) * 7, vy: -3 - r() * 5, size: 1 + Math.floor(r() * 4), shade: 1 + Math.floor(r() * 3) })); })();
  function rubble(a, k) {
    const [px, py] = IMPACT;
    if (k <= 3) for (const [dx, h, w] of [[-7, 4, 3], [-1, 7, 4], [5, 12, 5], [11, 8, 4], [17, 5, 3], [-12, 3, 3]]) { // heaved ground: shards that rise and sink back
      const t = [0.85, 1, 0.6, 0.25][k], top = py - h * t;
      solid(a, [[px + dx - w, py], [px + dx - 1, top], [px + dx + 1, top + 1], [px + dx + w, py]], [ROCK[0], ROCK[1], ROCK[2], ROCK[3]]);
    }
    if (k >= 1) for (const p of pieces) { // rocks thrown out: t steps of flight under gravity, landing on the ground line
      const t = k * 1.6, x = px + p.vx * t, y = Math.min(py - 1, py - 2 + p.vy * t + 0.9 * t * t);
      if (k > 4 && p.size === 1) continue; // the small bits are lost first
      a.rect(Math.round(x), Math.round(y) - p.size + 1, p.size, p.size, ROCK[p.shade]).px(Math.round(x), Math.round(y) - p.size + 1, ROCK[p.shade + 1]);
      if (p.size > 2) a.px(Math.round(x) + p.size - 1, Math.round(y), ROCK[0]);
    }
  }
  function dust(a, k) { // drawn after the outline, so it stays soft
    const [px, py] = IMPACT, r = rng(11 + k);
    if (k === 0) for (const deg of [-165, -140, -115, -90, -65, -40, -15]) a.line(...turn(px, py - 2, deg, 5), ...turn(px, py - 2, deg, 12), deg % 50 ? '#ffffff' : tone(rock, 3)); // the crack of the hit
    if (k > 4) return;
    const spread = 6 + k * 6, thin = 0.25 + k * 0.17;
    for (let i = 0; i < 120; i++) {
      const u = r() * 2 - 1, x = Math.round(px + u * spread), y = Math.round(py - 1 - r() * (4 + k * 2) * (1 - Math.abs(u) * 0.6));
      if (r() > thin) a.px(x, y, [mix(rock, '#dfd6c8', 0.5), mix(rock, '#dfd6c8', 0.3), tone(rock, 1)][i % 3]);
    }
  }

  const s = sprite({ w: W, h: H, name, anchor: [FX, FY], palette });
  const draw = (a, pose, k = -1) => { figure(a, pose); if (k >= 0) rubble(a, k); a.each((c, x, y) => y > FY ? null : undefined).outline(); // the axe bites into the ground: nothing shows below it
    if (k >= 0) dust(a, k); return a; };
  s.anim('idle', 4, 190, (a, t, i) => draw(a, { crouch: [0, 0, 1, 1][i], arm: 40, aim: -15 + [0, 0, 3, 3][i], sway: [0, 1, 2, 1][i] }));

  // ready, heave the axe up, cock it behind the head, hop, top of the hop, slam, then the burst plays out while he holds, and he lifts the axe back
  const slam = { lean: 6, crouch: 3, arm: 35, aim: 40, legs: [[7, 0], [-4, 0]], two: true, nod: 1, sway: 0 };
  const keys = [
    { crouch: 2, arm: 45, aim: -8, sway: 0 },
    { lean: -1, arm: -30, aim: -70, two: true, sway: 1 },
    { lean: -2, crouch: 1, arm: -100, aim: -150, two: true, legs: [[4, 0], [-4, 0]], sway: 2 },
    { lift: 5, lean: 1, arm: -110, aim: -165, two: true, legs: [[5, 3], [-3, 1]], sway: 4 },
    { lift: 7, lean: 3, arm: -60, aim: -95, two: true, legs: [[6, 2], [-3, 3]], sway: 5 },
    slam, slam, slam, slam, slam,
    { ...slam, lean: 3, crouch: 1, arm: 45, aim: -5, two: false, nod: 0 },
  ];
  s.anim('attack', keys.length, [120, 110, 130, 70, 60, 50, 80, 90, 100, 120, 160], (a, t, i) => draw(a, keys[i], i >= 5 && i <= 9 ? i - 5 : i === 10 ? 6 : -1));
  return s;
}
