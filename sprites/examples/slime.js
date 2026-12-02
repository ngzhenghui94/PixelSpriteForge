'use strict';
// A side-view slime monster battle unit with a flower bud growing out of its head: idle, walk (a hop), attack (a lunge), hurt and death (melts).
// Run: node forge.js sprites/examples/slime.js --out build
module.exports = ({ sprite, ramp }, o = {}) => {
  const { name = 'slime', gel = '#3fb7a4', leaf = '#8fce3a', bud = '#f0628f', palette = 32 } = o;
  const GEL = ramp(gel, 5), LEAF = ramp(leaf, 4), BUD = ramp(bud, 4), INK = '#181425';
  const W = 88, H = 64, FX = 36, FY = 58; // the slime rests on (FX, FY)

  // The outline of a dome: w wide, h tall, standing on `base`, its top pushed `lean` pixels forward.
  // The bottom is flat on the ground and hangs down `belly` pixels in the air.
  const dome = (cx, base, w, h, lean = 0, belly = 0) => {
    const pts = [];
    for (let k = 0; k <= 20; k++) {
      const th = Math.PI * k / 20, c = Math.cos(th), up = Math.sin(th) ** 0.8;
      pts.push([cx + Math.sign(c) * Math.abs(c) ** 0.85 * w / 2 + lean * up, base - h * up]);
    }
    if (belly) for (let k = 1; k < 10; k++) pts.push([cx - Math.cos(Math.PI * k / 10) * w / 2, base + belly * Math.sin(Math.PI * k / 10)]);
    return pts;
  };

  // One pose. x: pushed forward; y: lifted off the ground; w, h: size of the body (squash and stretch); lean: top pushed forward;
  // eyes: open, angry, wince or dead; mouth: smile, open or flat; droop: how far the bud has fallen over (0..3); sway: bud pushed sideways
  function slime(a, { x = 0, y = 0, w = 38, h = 28, lean = 0, eyes = 'open', mouth = 'smile', droop = 0, sway = 0, streak = 0 }) {
    const cx = FX + x, base = FY - y, tx = cx + lean, ty = base - h, belly = Math.min(3, y);
    if (streak) for (const [dy, len] of [[-h * 0.75, streak], [-h * 0.45, streak + 4], [-h * 0.15, streak - 2]]) a.line(cx - w / 2 - 4, base + dy, cx - w / 2 - 4 - len, base + dy, GEL[4]); // speed lines behind a lunge

    a.poly(dome(cx, base, w, h, lean, belly), GEL[1]); // the whole body in the shadow tone
    if (h > 6) a.poly(dome(cx - 1.5, base - 2, w - 5, h - 3, lean, belly), GEL[2]); // the lit part: leaves a dark rim at the bottom and on the right
    else a.line(cx - w * 0.38, base - h + 1, cx + w * 0.1, base - h + 1, GEL[2]).line(cx - w * 0.3, base - h + 1, cx - w * 0.12, base - h + 1, GEL[3]); // a puddle: just a wet shine on top
    if (h > 12) {
      a.oval(cx - w * 0.2 + lean * 0.7, base - h * 0.7, w * 0.17, h * 0.13, GEL[3]); // gloss
      a.rect(cx - w * 0.27 + lean * 0.7, base - h * 0.76, 3, 1, '#ffffff');
      a.px(cx - w * 0.3, base - 5, GEL[3]).px(cx - w * 0.16, base - 8, GEL[3]).px(cx - w * 0.2, base - 3, GEL[3]); // bubbles in the gel
      for (let k = 0; k < 5; k++) a.px(cx + w * 0.36 - k * 1.6 + lean * 0.2, base - 3 - (4 - k) * 0.9 + belly * 0.5, GEL[2]); // light coming back through the gel, low on the dark side
    }
    if (!belly) a.line(cx - w / 2 + 2, base, cx + w / 2 - 2, base, GEL[0]); // where it meets the ground

    // the bud: a stem, two leaves and a pink ball; it falls over backward as droop grows
    const sx = tx - 1 + sway - droop * 3.5, sy = ty - 6 + droop * 2.2;
    a.line(tx - 1, ty, sx, sy, LEAF[1]);
    a.poly([[sx, sy + 2], [sx - 5, sy], [sx - 3, sy + 3]], LEAF[2]).poly([[sx, sy + 2], [sx + 5, sy - 1], [sx + 3, sy + 3]], LEAF[3]);
    a.ball(sx - droop * 0.6, sy - 2 + droop * 0.4, 3, 3, BUD);

    // the face sits toward the front (right) of the body
    const ey = Math.round(base - h * 0.5 - 2), e1 = Math.round(cx + w * 0.05 + lean * 0.5), e2 = e1 + 8;
    if (h < 10) return;
    for (const ex of [e1, e2]) {
      const front = ex === e2;
      if (eyes === 'open') a.rect(ex, ey, 3, 4, INK).px(ex, ey, '#ffffff');
      else if (eyes === 'angry') a.rect(ex, ey + 1, 3, 3, INK).px(ex + (front ? 2 : 0), ey + 2, '#ffffff').line(ex - 1, ey - 2 + (front ? 1 : 0), ex + 3, ey - 2 + (front ? 0 : 1), INK); // smaller eyes under brows slanting down to the middle
      else if (eyes === 'wince') a.line(ex + (front ? 2 : 0), ey, ex + (front ? 0 : 2), ey + 2, INK).line(ex + (front ? 0 : 2), ey + 2, ex + (front ? 2 : 0), ey + 4, INK); // > <
      else a.line(ex, ey, ex + 2, ey + 2, INK).line(ex + 2, ey, ex, ey + 2, INK); // dead: a cross
    }
    const mx = e1 + 5, my = ey + 6;
    if (h < 15) return;
    if (mouth === 'smile') a.line(mx - 1, my, mx + 1, my, INK).px(mx - 2, my - 1, INK).px(mx + 2, my - 1, INK);
    else if (mouth === 'open') a.rect(mx - 3, my - 1, 7, 5, INK).rect(mx - 2, my + 2, 5, 2, '#e43b44').px(mx - 2, my - 1, '#ffffff').px(mx + 2, my - 1, '#ffffff'); // a red tongue and two fangs
    else a.line(mx - 1, my, mx + 1, my, INK);
  }
  const draw = (a, pose) => { slime(a, pose); a.outline(); };

  const s = sprite({ w: W, h: H, name, anchor: [FX, FY], palette });
  s.anim('idle', 4, 180, (a, t, i) => draw(a, { w: [38, 39, 40, 39][i], h: [28, 27, 26, 27][i], sway: [0, 0, 1, 1][i] })); // breathing
  // a hop: crouch, push off, top of the jump, coming down, squashed landing, back up
  s.anim('walk', 6, 110, (a, t, i) => draw(a, { w: [43, 33, 35, 34, 45, 39][i], h: [22, 33, 30, 32, 19, 27][i], y: [0, 4, 11, 5, 0, 0][i], lean: [1, 2, 1, 0, 0, 0][i], sway: [0, -1, 0, 1, 1, 0][i], eyes: i === 4 ? 'wince' : 'open' }));
  // a lunge: shrink back, shrink further, shoot forward with the mouth open, hit, slide back, rest
  s.anim('attack', 6, [110, 90, 50, 60, 90, 120], (a, t, i) => draw(a, { x: [-2, -6, 16, 23, 10, 0][i], y: [0, 0, 4, 2, 0, 0][i], w: [41, 44, 50, 43, 40, 38][i], h: [24, 22, 23, 28, 27, 28][i], lean: [-2, -4, 8, 3, 1, 0][i],
    eyes: i < 5 ? 'angry' : 'open', mouth: i > 0 && i < 4 ? 'open' : 'flat', sway: [1, 2, -3, -1, 0, 0][i], streak: [0, 0, 10, 6, 0, 0][i] }));
  s.anim('hurt', 3, [70, 110, 110], (a, t, i) => { draw(a, { x: [-2, -5, -2][i], w: [41, 44, 40][i], h: [24, 21, 25][i], lean: [-3, -6, -2][i], eyes: 'wince', mouth: 'flat', sway: 2 }); if (!i) a.recolour(() => '#ffffff'); });
  // melts into a puddle around the anchor; the last frame lies still
  s.anim('death', 5, [100, 100, 110, 140, 400], (a, t, i) => draw(a, { w: [42, 50, 58, 64, 66][i], h: [22, 16, 11, 7, 4][i], eyes: 'dead', mouth: 'flat', droop: [0.5, 1.2, 2, 2.6, 3][i] }));
  return s;
};
