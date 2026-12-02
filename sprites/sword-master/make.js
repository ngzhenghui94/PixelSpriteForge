#!/usr/bin/env node
'use strict';
// Draws the sword master from posed body parts and prints a forge.js text sprite (frames, durations, tags).
// Rebuild: node make.js > sword-master.json && node ../../forge.js sword-master.json --sheet sheet.png --data sheet.json --project sword-master.psf.json --cols 6 --scale 4
// (the editor shows the project as "sprite" until renamed; idle/walk/attack/hurt GIFs come from the editor's GIF export, one per tag)
const W = 48, H = 48, GROUND = 45;
const palette = {
  '.': null, k: '#1b1424', s: '#f2c49b', S: '#c98e6b', h: '#dcdce6', H: '#9c9cb4', g: '#2e4a8c', G: '#1f3163',
  r: '#c8323c', p: '#3d3550', P: '#2a2439', b: '#5a3a2a', w: '#eef3f8', W: '#9fb1c4', y: '#e0b040', n: '#4a2c22',
  x: '#ffffff', X: '#bfe3ff',
};

function frame(pose) {
  // each body part is drawn on its own sheet and outlined on its own, so an arm in front of the torso still reads
  const sheets = [];
  const part = () => { const g = Array.from({ length: H }, () => Array(W).fill('.')); sheets.push(g); return g; };
  let px;
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) px[y][x] = c; };
  const rect = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, c); };
  const line = (x0, y0, x1, y1, c, t = 1) => { // thick Bresenham
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, o = t >> 1;
    for (let err = dx + dy; ;) {
      rect(x0 - o, y0 - o, t, t, c);
      if (x0 === x1 && y0 === y1) return;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };
  const inDisc = (x, y, r) => x * x + y * y <= r * r + r * 0.8;

  const { hx, hy, lean = 0, back, front, hand, offHand, angle, smear, flash } = pose;
  const sh = { x: hx + lean, y: hy - 9 }; // shoulders
  const leg = (foot, pants, shade) => {
    px = part();
    line(hx, hy, foot.x, foot.y - 2, pants, 3);
    line(hx - 1, hy + 1, foot.x - 1, foot.y - 2, shade, 1);
    rect(foot.x - 1, foot.y - 1, 4, 2, 'b');
  };
  const sword = () => {
    px = part();
    const a = angle * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    line(hand.x - dx * 3, hand.y - dy * 3, hand.x, hand.y, 'n', 2); // grip
    line(hand.x + dx + nx * 2, hand.y + dy + ny * 2, hand.x + dx - nx * 2, hand.y + dy - ny * 2, 'y', 1); // guard
    line(hand.x + dx * 2, hand.y + dy * 2, hand.x + dx * 15, hand.y + dy * 15, 'W', 2);
    line(hand.x + dx * 2 + nx * 0.6, hand.y + dy * 2 + ny * 0.6, hand.x + dx * 14 + nx * 0.6, hand.y + dy * 14 + ny * 0.6, 'w', 1); // edge shine
  };
  const arm = (h, sleeve, skin) => {
    px = part();
    const ex = (sh.x + h.x) / 2 - 1, ey = (sh.y + h.y) / 2 + 2; // elbow sags a little
    line(sh.x, sh.y + 1, ex, ey, sleeve, 3); line(ex, ey, h.x, h.y, sleeve, 2); rect(h.x - 1, h.y - 1, 2, 2, skin);
  };

  leg(back, 'P', 'P');                      // far leg, in shadow
  arm(offHand, 'G', 'S');                   // far arm
  if (pose.swordBehind) sword();
  // torso: gi with a dark back edge and a light chest fold, red sash, flared hakama top
  px = part();
  line(hx, hy - 1, sh.x, sh.y + 2, 'g', 7);
  line(hx - 3, hy - 1, sh.x - 3, sh.y + 2, 'G', 1);
  line(sh.x + 1, sh.y + 1, sh.x + 2, sh.y + 4, 's', 1); // collar V
  rect(hx - 4, hy - 3, 9, 2, 'r');
  rect(hx - 5, hy - 1, 11, 2, 'p');
  // head: round face, silver hair cap over the top and back, bun, red headband with tails streaming behind
  px = part();
  const cx = sh.x + 1, cy = sh.y - 5, tail = pose.tail ?? 0;
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (inDisc(x, y, 4)) put(cx + x, cy + y, y <= -2 || x <= -1 ? (x <= -3 ? 'H' : 'h') : 's');
  put(cx + 2, cy, 'k'); put(cx + 3, cy + 2, 'S'); put(cx + 4, cy + 1, 's');  // eye, jaw, nose
  rect(cx - 6, cy - 4, 3, 2, 'h'); put(cx - 5, cy - 5, 'h'); put(cx - 5, cy - 2, 'H'); // bun at the back
  rect(cx - 4, cy - 2, 9, 1, 'r');                                           // headband
  line(cx - 5, cy - 2, cx - 8, cy - 1 + tail, 'r'); line(cx - 5, cy - 1, cx - 7, cy + 1 + tail, 'r');
  leg(front, 'p', 'P');                     // near leg
  if (!pose.swordBehind) sword();
  arm(hand, 'g', 's');                      // sword arm on top

  const out = Array.from({ length: H }, () => Array(W).fill('.'));
  for (const g of sheets) {
    const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g[y][x] !== '.';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (g[y][x] !== '.') out[y][x] = g[y][x];
      else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) out[y][x] = 'k';
    }
  }
  if (flash) for (const r of out) r.forEach((c, x) => { if (c !== '.' && c !== 'k') r[x] = 'x'; }); // hit flash
  // slash trail: an arc swept by the blade tip, brightest at the leading edge
  if (smear) {
    const [a0, a1] = smear;
    for (let a = a0; a <= a1; a += 2) for (let r = 11; r <= 16; r++) {
      const t = (a - a0) / (a1 - a0), x = Math.round(hand.x + Math.cos(a * Math.PI / 180) * r), y = Math.round(hand.y + Math.sin(a * Math.PI / 180) * r);
      if (r >= 16 - t * 4 && x >= 0 && y >= 0 && x < W && y < H && out[y][x] === '.') out[y][x] = t > 0.6 ? 'x' : 'X';
    }
  }
  return out.map(r => r.join(''));
}

// ---- poses: hips at (hx, hy), feet on the ground, sword hand + angle (0 = right, -90 = up) ----
const HX = 19, HY = 34;
const stance = (bob = 0, extra = {}) => ({
  hx: HX, hy: HY + bob, back: { x: HX - 4, y: GROUND }, front: { x: HX + 4, y: GROUND },
  hand: { x: HX + 6, y: HY - 6 + bob }, offHand: { x: HX + 4, y: HY - 5 + bob }, angle: -40, tail: bob, ...extra,
});

const idle = [0, 0, 1, 1].map(b => stance(b));

const walk = [[-5, 5, 0], [-3, 3, -1], [0, 0, -1], [5, -5, 0], [3, -3, -1], [0, 0, -1]].map(([f, b, bob], i) => {
  const lift = i === 2 || i === 5 ? 2 : 0; // passing leg lifts
  return stance(bob, { front: { x: HX + f, y: GROUND - (i === 5 ? lift : 0) }, back: { x: HX + b, y: GROUND - (i === 2 ? lift : 0) }, tail: 1 + (i % 2) });
});

const attack = [
  stance(1, { hand: { x: HX + 3, y: HY - 4 }, angle: -60, offHand: { x: HX + 2, y: HY - 4 } }),                              // gather
  stance(1, { lean: -2, hand: { x: HX - 3, y: HY - 15 }, offHand: { x: HX - 2, y: HY - 13 }, angle: -150, swordBehind: true, front: { x: HX + 6, y: GROUND } }), // wind-up over the head
  stance(0, { lean: 2, hand: { x: HX + 8, y: HY - 9 }, offHand: { x: HX + 6, y: HY - 8 }, angle: 10, front: { x: HX + 8, y: GROUND }, smear: [-140, 10], tail: -1 }),   // slash
  stance(1, { lean: 3, hand: { x: HX + 8, y: HY - 4 }, offHand: { x: HX + 6, y: HY - 4 }, angle: 50, front: { x: HX + 8, y: GROUND }, smear: [-40, 50], tail: 0 }),      // follow-through
  stance(1, { lean: 2, hand: { x: HX + 7, y: HY - 4 }, offHand: { x: HX + 5, y: HY - 4 }, angle: 55, front: { x: HX + 7, y: GROUND } }),                            // hold
  stance(0, { lean: 1, hand: { x: HX + 6, y: HY - 5 }, angle: -10, front: { x: HX + 5, y: GROUND } }),                                                              // recover
];

const hurt = [
  stance(1, { lean: -3, hx: HX - 1, hand: { x: HX + 3, y: HY - 4 }, angle: 30, flash: true, tail: 2 }),
  stance(1, { lean: -3, hx: HX - 1, hand: { x: HX + 3, y: HY - 4 }, angle: 30, tail: 2 }),
];

const anims = [['idle', idle, [220, 220, 220, 220], 'pingpong'], ['walk', walk, [110, 110, 110, 110, 110, 110], 'forward'], ['attack', attack, [140, 160, 50, 70, 180, 140], 'forward'], ['hurt', hurt, [80, 240], 'forward']];
const frames = [], durations = [], tags = [];
for (const [name, poses, ms, direction] of anims) {
  tags.push({ name, from: frames.length, to: frames.length + poses.length - 1, direction });
  poses.forEach((p, i) => { frames.push(frame(p)); durations.push(ms[i]); });
}
process.stdout.write(JSON.stringify({ durations, tags, palette, frames }, null, 1));
