'use strict';
// Effects and icons of the Wandering Blades pack: things that are drawn over the units. Same palette as everything else.
// Run: node forge.js packs-src/wandering-blades/effects.js --out packs/wandering-blades
const look = require('./look.js');
module.exports = kit => {
  const { sprite, rng } = kit, palette = look.palette, ICE = ['#20d6c7', '#a6fcdb', '#ffffff'];
  const turn = (x, y, deg, len) => [x + len * Math.cos(deg * Math.PI / 180), y + len * Math.sin(deg * Math.PI / 180)];

  const slash = sprite({ w: 64, h: 64, name: 'fx-slash', anchor: [32, 32], palette }).anim('slash', 5, 50, (a, t, i) => { // a crescent that sweeps round, swells and thins out
    const from = -115 + i * 28, span = [40, 85, 95, 70, 35][i], thick = [3, 7, 8, 5, 2][i], outer = [], inner = [];
    for (let k = 0; k <= 14; k++) { const u = k / 14; outer.push(turn(32, 32, from + span * u, 26)); inner.unshift(turn(32, 32, from + span * u, 26 - 1 - thick * Math.sin(Math.PI * u))); }
    a.poly([...outer, ...inner], '#8fd0ff');
    for (let k = 0; k < 14; k++) a.line(...outer[k], ...outer[k + 1], '#ffffff');
    if (i > 2) a.each((c, x, y) => c && (x + y) % (i === 3 ? 4 : 2) === 0 ? null : undefined); // breaks up as it fades
  });
  const hit = sprite({ w: 32, h: 32, name: 'fx-hit', anchor: [16, 16], palette }).anim('hit', 4, 50, (a, t, i) => { // a star that bursts and scatters
    const rays = (n, from, to, c) => { for (let k = 0; k < n; k++) a.line(...turn(16, 16, k * 360 / n + i * 11, from), ...turn(16, 16, k * 360 / n + i * 11, to), c); };
    if (i === 0) { rays(4, 2, 6, '#ffffff'); a.ball(16, 16, 2.5, 2.5, ['#ffd541', '#ffffff']); }
    if (i === 1) { rays(8, 4, 11, '#ffd541'); rays(4, 3, 13, '#ffffff'); a.ball(16, 16, 5, 5, ['#fa6a0a', '#ffd541', '#ffffff']); }
    if (i === 2) { rays(8, 8, 13, '#ffd541'); a.ball(16, 16, 6.5, 6.5, ['#ffd541']).ball(16, 16, 4.5, 4.5, [null]); }
    if (i === 3) for (let k = 0; k < 8; k++) a.px(...turn(16, 16, k * 45 + 20, 12 + k % 2 * 2), k & 1 ? '#fa6a0a' : '#ffd541');
  });
  const bolt = sprite({ w: 48, h: 24, name: 'fx-bolt', anchor: [34, 12], palette }).anim('fly', 4, 70, (a, t, i) => { // a magic bolt flying right, with a wobbling tail; loops
    for (let k = 5; k >= 1; k--) a.ball(34 - k * 5.5, 12 + Math.sin(i * 1.57 + k * 1.3) * (1 + k * 0.4), 4.2 - k * 0.65, 4.2 - k * 0.65, k > 2 ? [ICE[0]] : [ICE[0], ICE[1]]);
    a.ball(34, 12, 5.5, 5.5, ICE).px(40 + (i & 1), 9 + i, '#ffffff').px(27 - i, 6 + (i & 1) * 12, ICE[1]);
  });
  const arrow = sprite({ w: 32, h: 9, name: 'fx-arrow', anchor: [16, 4], palette }).frame(100, a => a.line(5, 4, 26, 4, '#bb7547').line(5, 5, 26, 5, '#71413b') // an arrow flying right
    .poly([[26, 1.5], [31.5, 4.5], [26, 7.5]], '#b3b9d1').px(28, 3, '#ffffff').line(2, 2, 6, 4, '#e3dcc8').line(2, 7, 6, 5, '#e3dcc8').line(1, 3, 4, 4, '#bc4a9b').outline());
  const heal = sprite({ w: 40, h: 56, name: 'fx-heal', anchor: [20, 52], palette }).anim('heal', 6, 90, (a, t, i) => { // green crosses and sparkles that rise from the feet and fade
    const rand = rng(5);
    for (let k = 0; k < 7; k++) {
      const x = 5 + rand() * 30, age = (t + rand()) % 1, y = 50 - age * 44, big = k < 3 && age < 0.7;
      if (big) a.rect(x - 1, y - 3, 2, 7, '#59c135').rect(x - 3, y - 1, 6, 2, '#59c135').px(x - 1, y - 2, '#d6f264').px(x - 2, y - 1, '#d6f264');
      else a.px(x, y, age < 0.5 ? '#ffffff' : '#d6f264').px(x, y + 1, '#9cdb43');
    }
    a.oval(20, 51, 14 - i, 2, i < 4 ? '#9cdb43' : '#59c135').oval(20, 51, 10 - i, 1, null); // a ring on the ground that closes
  });
  const dust = sprite({ w: 48, h: 20, name: 'fx-dust', anchor: [24, 18], palette }).anim('puff', 5, 70, (a, t, i) => { // puffs kicked out to both sides along the ground
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
      const r = (3.6 - k * 0.7) * (1 - t * 0.75);
      if (r > 0.8) a.ball(24 + side * (4 + k * 3 + i * (3 - k * 0.5)), 15 - k * 2 - i * 0.8, r, r, ['#a08662', '#c7b08b', '#e4d2aa']);
    }
  });
  const explosion = require('../../sprites/examples/explosion.js')(kit, { name: 'fx-explosion', palette });
  const icons = require('../../sprites/examples/items.js')(kit, { name: 'icons', palette });
  return [slash, hit, bolt, arrow, heal, dust, explosion, icons];
};
