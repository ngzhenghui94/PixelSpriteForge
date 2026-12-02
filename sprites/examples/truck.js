'use strict';
// A strategy-game rocket-launcher truck facing eight directions: idle (a blinking beacon), move (wheels, bounce and dust) and fire (flash, backblast and recoil).
// Run: node forge.js sprites/examples/truck.js --out build
module.exports = ({ sprite, model, tone, DIRS }, o = {}) => {
  const { name = 'rocket-truck', body = '#b89a55', pod = '#566b5e', metal = '#4a4e5a', glass = '#6fb7d6', mark = '#e4572e' } = o;
  const W = 72, H = 60, CX = 36, CY = 37, dark = '#2a2c36', tyre = '#33353f';
  const PITCH = 24 * Math.PI / 180, L0 = -5, L1 = 13, PW = 4.5, PH = 5; // the launcher pod: how far it is tipped up, where it starts and ends along its own length, half its width, its height

  // a soft ball of loose pixels (smoke, dust, fire): lighter on top, darker underneath
  const ball = (m, c, r, colours) => { for (let dx = -r; dx <= r; dx += 0.7) for (let dy = -r; dy <= r; dy += 0.7) for (let dz = -r; dz <= r; dz += 0.7) if (dx * dx + dy * dy + dz * dz <= r * r) m.dot(c[0] + dx, c[1] + dy, c[2] + dz, colours[Math.min(colours.length - 1, Math.floor((r - dz) / (2 * r + 0.01) * colours.length))]); };
  // dust thrown up behind the back wheels: one cloud per side that grows and thins as it falls behind, the two sides out of step
  const dust = i => { const m = model(); for (const side of [-1, 1]) { const k = (i + (side > 0 ? 2 : 0)) % 4; ball(m, [-15 - 2 * k, side * 5.5, 1 + 0.4 * k], [1.3, 1.8, 2.2, 1.5][k], k < 3 ? ['#d8cba6', '#b9aa82'] : ['#b9aa82']); } return m; };

  // spin: how far the wheels have turned (quarter turns); lift: body bounced up; kick: body pushed back by a launch;
  // beacon: roof light on; fire: 0 none, 1 flash, 2 flash and rocket leaving, 3 and 4 smoke clearing
  const truck = ({ spin = 0, lift = 0, kick = 0, beacon = true, fire = 0 } = {}) => {
    const m = model();
    const B = (x0, x1, y0, y1, z0, z1, c) => m.box(x0 - kick, x1 - kick, y0, y1, z0 + lift, z1 + lift, c); // a box that is part of the body
    const V = (x, y, z) => [x - kick, y, z + lift]; // a point on the body
    const P = (l, y, n) => V(-5 + l * Math.cos(PITCH) - n * Math.sin(PITCH), y, 8.5 + l * Math.sin(PITCH) + n * Math.cos(PITCH)); // a point on the pod: l along it, y across, n up from its floor
    const puff = (c, r, colours) => ball(m, c, r, colours);
    const cloud = (c, r, colours) => { puff(c, r, colours); puff([c[0] - r * 0.8, c[1] + r * 0.5, c[2] + r * 0.5], r * 0.65, colours); puff([c[0] + r * 0.5, c[1] - r * 0.6, c[2] + r * 0.7], r * 0.55, colours); }; // three balls make a lumpy cloud

    for (const x of [10, -4, -10]) for (const side of [-1, 1]) { // six wheels: eight-sided, lying on their side
      const ring = Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) / 8 * 2 * Math.PI; return [x + 3 * Math.cos(a), 3 + 3 * Math.sin(a)]; });
      ring.forEach((p, i) => { const q = ring[(i + 1) % 8]; m.face([[p[0], side * 4, p[1]], [q[0], side * 4, q[1]], [q[0], side * 7, q[1]], [p[0], side * 7, p[1]]], tyre); });
      m.face(ring.map(p => [p[0], side * 7, p[1]]), tyre);
      const a = spin * Math.PI / 2;
      m.dot(x, side * 7.2, 3, '#8b93a3').dot(x + 1.6 * Math.cos(a), side * 7.2, 3 + 1.6 * Math.sin(a), '#c0c8d4').dot(x - 1.6 * Math.cos(a), side * 7.2, 3 - 1.6 * Math.sin(a), '#5a6272'); // hub and two wheel nuts that go round
    }
    B(-14, 14, -4, 4, 2, 5, metal); // chassis
    B(14, 15, -6, 6, 2.5, 4.5, tone(metal, -1)); // bumper
    B(-14, 6.5, -6, 6, 5, 6.5, tone(body, -1)); // flat bed
    B(7, 14, -6, 6, 5, 8.5, body); // cab, lower half
    m.face([V(7, -5.5, 12), V(12, -5.5, 12), V(12, 5.5, 12), V(7, 5.5, 12)], body).face([V(7, -5.5, 8.5), V(7, 5.5, 8.5), V(7, 5.5, 12), V(7, -5.5, 12)], body); // cab roof and back
    for (const y of [-5.5, 5.5]) {
      m.face([V(7, y, 8.5), V(14, y, 8.5), V(12, y, 12), V(7, y, 12)], body);
      m.line(V(8.5, y * 1.03, 10), V(11.5, y * 1.03, 10), glass).line(V(8.5, y * 1.03, 11), V(11, y * 1.03, 11), glass); // side window
    }
    m.face([V(14, -5.5, 8.5), V(14, 5.5, 8.5), V(12, 5.5, 12), V(12, -5.5, 12)], glass); // sloped windscreen
    m.line(V(13, 0, 10.4), V(13, 0, 10.4), tone(glass, 2));
    for (const y of [-4, 4]) m.dot(...V(15.2, y, 4), '#fff6c8').dot(...V(-14.2, y, 5.6), '#e43b44'); // headlights and tail lights
    for (const [k, c] of ['#ff6a4a', '#ffe0c0', '#ff6a4a'].entries()) if (beacon || k < 2) m.dot(...V(9, -3, 12.7 + 0.7 * k), beacon ? c : '#7a2a26'); // lit: taller and bright // beacon on the cab roof

    m.drum(-5 - kick, 0, 4, 6.5 + lift, 8.5 + lift, metal); // turntable
    const q = (l, y, n) => P(l, y * PW, n * PH); // pod corners: y is -1 or 1, n is 0 or 1
    m.face([q(L0, -1, 1), q(L1, -1, 1), q(L1, 1, 1), q(L0, 1, 1)], pod).face([q(L0, -1, 0), q(L1, -1, 0), q(L1, 1, 0), q(L0, 1, 0)], pod); // top and floor
    for (const y of [-1, 1]) m.face([q(L0, y, 0), q(L1, y, 0), q(L1, y, 1), q(L0, y, 1)], pod);
    for (const l of [L0, L1]) m.face([q(l, -1, 0), q(l, 1, 0), q(l, 1, 1), q(l, -1, 1)], l === L1 ? dark : tone(pod, -1)); // the open front of the tubes and the back plate
    for (const y of [-3, -1, 1, 3]) for (const n of [1.4, 3.6]) m.dot(...P(L1 + 0.3, y, n), fire > 1 && n > 2 ? '#14151c' : '#d8404a'); // rocket noses; the top row is gone after a launch
    m.line(P(L0, 0, PH + 0.1), P(L1, 0, PH + 0.1), tone(pod, -2)); // seam down the lid
    for (const l of [L1 - 3, L1 - 4]) m.line(P(l, -PW, PH + 0.1), P(l, PW, PH + 0.1), mark); // marking band

    if (fire === 1 || fire === 2) { // muzzle flash: a bundle of lines that is longest in the middle
      const len = fire === 1 ? 8 : 5;
      for (let y = -4; y <= 4; y += 0.7) for (let n = 0.3; n <= 4.8; n += 0.7) {
        const far = Math.hypot(y / 4.2, (n - 2.5) / 2.6), reach = len * (1 - far * far);
        if (reach > 0.5) m.line(P(L1 + 0.6, y, n), P(L1 + 0.6 + reach, y, n), far < 0.45 ? '#fff6c8' : far < 0.8 ? '#fee761' : '#feae34');
      }
      puff(P(L0 - 2.5, 0, 2.5), fire === 1 ? 2.2 : 3, ['#fff6c8', '#fee761', '#feae34', '#f77622']); // backblast
    }
    if (fire === 2) for (const y of [-3, 3]) m.line(P(L1 + 9, y, 3.6), P(L1 + 15, y, 3.6), '#ffffff').line(P(L1 + 6, y, 3.6), P(L1 + 9, y, 3.6), '#fee761'); // two rockets on their way out
    if (fire >= 2) { // smoke rolls out behind and drifts up
      const SMOKE = fire === 4 ? ['#cfd6dd', '#a3adb9'] : ['#e6ebf0', '#b4bec9', '#b4bec9', '#7d8896'];
      cloud(P(L0 - [0, 0, 6, 8, 10][fire], -1, [0, 0, 1, 3.5, 6][fire]), [0, 0, 2.2, 2.8, 1.7][fire], SMOKE);
      if (fire > 2) puff(P(L0 - [0, 0, 0, 12, 15][fire], 2.5, [0, 0, 0, 1, 3][fire]), [0, 0, 0, 1.8, 1.2][fire], SMOKE);
      if (fire === 3) puff(P(L1 + 3, 0, 4), 2, SMOKE); // a wisp at the muzzle
    }
    return m;
  };

  const s = sprite({ w: W, h: H, name, anchor: [CX, CY] });
  // the truck is outlined on its own layer, so whatever is drawn under it (dust) stays soft
  const draw = (a, m, d, under) => { if (under) under.draw(a, CX, CY, DIRS[d]); const t = a.blank(); m.draw(t, CX, CY, DIRS[d]); a.draw(t.outline()); };
  for (const d of Object.keys(DIRS)) s.anim(`idle_${d}`, 2, 400, (a, t, i) => draw(a, truck({ beacon: !i }), d));
  for (const d of Object.keys(DIRS)) s.anim(`move_${d}`, 4, 90, (a, t, i) => draw(a, truck({ spin: i, lift: i === 1 ? 1.4 : 0 }), d, dust(i)));
  for (const d of Object.keys(DIRS)) s.anim(`fire_${d}`, 4, [50, 60, 90, 120], (a, t, i) => draw(a, truck({ fire: i + 1, kick: [1, 2, 1, 0][i] }), d));
  return s;
};
