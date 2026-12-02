'use strict';
// An explosion: a flash, a fireball that breaks into smoke, and sparks. Run: node forge.js sprites/examples/explosion.js --out build
module.exports = ({ sprite, rng }, o = {}) => {
  const { name = 'explosion', size = 48, frames = 9, seed = 7, palette } = o, c = size / 2;
  const FIRE = ['#9e2835', '#e43b44', '#f77622', '#feae34', '#fee761', '#ffffff'], SMOKE = ['#262b44', '#3a4466', '#5a6988', '#8b9bb4'];
  const rand = rng(seed), puffs = Array.from({ length: 16 }, () => ({ a: rand() * 6.283, far: 0.25 + rand() * 0.75, r: 0.1 + rand() * 0.1, late: rand() }));
  const sparks = Array.from({ length: 12 }, () => ({ a: rand() * 6.283, v: 0.6 + rand() * 0.5 }));
  return sprite({ w: size, h: size, name, anchor: [c, c], palette }).anim('explode', frames, 60, (a, t) => {
    const seen = [];
    for (const p of puffs) { // each puff flies out fast and slows, swells and then shrinks away, and cools from white fire to smoke while it drifts up
      const age = Math.max(0, t * 1.25 - p.late * 0.35), out = 1 - (1 - Math.min(1, age * 1.6)) ** 2, r = size * p.r * (age < 0.35 ? 0.6 + age * 1.2 : 1.02 - (age - 0.35) * 1.35), heat = 1 - age * 1.7;
      if (r >= 1) seen.push({ heat, r, x: c + Math.cos(p.a) * c * 0.62 * p.far * out, y: c + Math.sin(p.a) * c * 0.55 * p.far * out - age * age * size * 0.16,
        colours: heat > 0.55 ? FIRE.slice(2) : heat > 0.25 ? FIRE.slice(1, 5) : heat > 0 ? [SMOKE[1], FIRE[0], FIRE[1], FIRE[2]] : SMOKE });
    }
    for (const p of seen.sort((p, q) => p.heat - q.heat)) a.ball(p.x, p.y, p.r, p.r, p.colours); // the hottest on top
    if (t < 0.2) a.ball(c, c, size * (0.1 + t * 0.8), size * (0.1 + t * 0.8), ['#fee761', '#ffffff', '#ffffff']); // the flash in the middle
    for (const k of sparks) { const d = c * 0.95 * k.v * Math.min(1, t * 1.6); if (t > 0.1 && t < 0.7) a.px(c + Math.cos(k.a) * d, c + Math.sin(k.a) * d + t * t * 6, t < 0.4 ? '#fee761' : '#f77622'); }
  });
};
