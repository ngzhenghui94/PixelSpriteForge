'use strict';
// Skeleton rig: a person made of bones in 3D, posed with joint angles and drawn from any direction and camera height.
// One pose gives every direction, so 4- and 8-direction sheets match frame for frame. Built-in motions animate it in one call or from a few words.
//   const hero = rig({ height: 40, shirt: '#3a6ea5', weapon: 'sword' });
//   return hero.sheet({ name: 'hero', anims: ['idle', 'walk', 'attack=heavy overhead slash', 'death'], dirs: 8, view: 'top' });
// Soldiers: weapon rifle|smg|mg|sniper|launcher|flamer holds itself (the arms are solved to the gun) and fires with the shoot, burst and spray motions.
// Proportions: head (1.5 is chunky), build (thickness), legs (below 1 for short, stocky legs).
// Gear: hat helmet|cap|beret|boonie (colour from helmet), sleeves long, belt (webbing with pouches; straps too with back), back pack|tanks, gear.
// style: 'bold' shades in flat bands, draws a dark line where one part crosses another, cleans stray pixels and inks the outline darker
// (the hand-made look); 'soft' (the default) is the original smooth shading. roster([[rig, sheetOptions], ...]) gives a cast one shared cell.
//
// A pose is a plain object. Every field is optional; all zero is standing straight, arms down. Angles in degrees.
// Distances (x, lift, crouch, foot) are pixels of a 40-pixel-tall figure and grow with the figure.
//   lean, twist      the upper body tips forward / turns right from the hips (negative the other way)
//   pitch            the whole body tips forward; 90 lies face down
//   nod, look        the head tips forward / turns right
//   armR, armL       [swing, bend, spread]: swing 0 hangs, 90 points forward, 180 straight up; bend folds the elbow; spread lifts it out sideways
//   legR, legL       [swing, bend, spread]: swing forward, then the knee folds back by bend
//   footR, footL     [forward, up]: where the foot goes instead; the knee bends to reach it (use this for standing and walking, legs for kneeling and kicks)
//   crouch           how far the hips sink, with footR/footL
//   aim              the weapon's angle beside the body: 0 forward, 90 up, -90 down
//   lift, x          raised off the ground / moved forward. Otherwise the lowest part of the body always rests on the ground.
//   pin: 'knees'     keep the knees in place instead of the hips, for tipping over them
//   glow             0..1, a spell glowing in the hands
const D = require('./draw.js');
const { Art, sprite, ramp, mix, clamp, DIRS, scan } = D;

const sin = d => Math.sin(d * Math.PI / 180), cos = d => Math.cos(d * Math.PI / 180);
const pitch = ([x, y, z], a) => [x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a)]; // the top goes forward
const roll = ([x, y, z], a) => [x, y * cos(a) + z * sin(a), z * cos(a) - y * sin(a)]; // the top goes right
const yaw = ([x, y, z], a) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z]; // forward turns right
const add = (p, d, k = 1) => p.map((v, i) => v + d[i] * k);
const VIEWS = { side: 0.15, low: 0.4, top: 0.65, iso: 0.5 }; // how far the camera looks down: 0 level, 1 straight down. iso is the 2:1 isometric angle (30 degrees)
const INK = '#0a0910', FIRE = ['#be4a2f', '#f77622', '#feae34', '#fee761', '#ffffff'];

// Guns: parts along the barrel [from, to, radius, material, up, up at the end]. from/to are shares of the height along the gun from the grip;
// radius and up are pixels of a 40-pixel figure (up < 0 hangs below, a magazine). carry and fire name the HOLDS used moving and shooting.
const GUNS = {
  rifle: { carry: 'low', fire: 'shoulder', muzzle: 0.48, fx: 'flash', parts: [[-0.16, 0.02, 1.1, 'wood'], [0.02, 0.46, 0.6, 'metal'], [0.1, 0.13, 0.6, 'metal', -1.2, -2.4]] },
  smg: { carry: 'low', fire: 'shoulder', muzzle: 0.3, fx: 'flash', parts: [[-0.1, 0.26, 1, 'metal'], [0.08, 0.1, 0.6, 'metal', -1.5, -3.6]] },
  mg: { carry: 'low', fire: 'hip', muzzle: 0.62, fx: 'flash', parts: [[-0.16, 0.32, 1.3, 'metal'], [0.32, 0.6, 0.6, 'metal'], [0.1, 0.16, 1.4, 'gear', -1.8, -2.4], [0.5, 0.52, 0.5, 'metal', -0.8, -3.4]] },
  sniper: { carry: 'low', fire: 'shoulder', muzzle: 0.66, fx: 'flash', parts: [[-0.18, 0.06, 1.1, 'wood'], [0.06, 0.62, 0.55, 'metal'], [0, 0.2, 0.7, 'dark', 1.9, 1.9]] },
  launcher: { carry: 'onshoulder', fire: 'onshoulder', muzzle: 0.42, fx: 'blast', parts: [[-0.3, 0.4, 2, 'tube'], [-0.32, -0.25, 2.2, 'wood'], [0.34, 0.42, 2.2, 'wood'], [0, 0.06, 0.7, 'metal', -2, -3.6]] },
  flamer: { carry: 'low', fire: 'hip', muzzle: 0.44, fx: 'flame', parts: [[-0.08, 0.4, 0.6, 'metal'], [0.02, 0.14, 1.1, 'tank', -1.4, -1.4]] },
};
// Holds: where the grip sits from the chest [forward, right, up] in pixels of a 40-pixel figure, the gun's angle, and where each hand takes it
// [share of the height along the gun, pixels above it]. The arms are solved to reach those spots, so a pose only says which hold.
const HOLDS = {
  low: { at: [4.3, 2.1, -4.3], aim: -22, R: [0, 0], L: [0.2, -0.6] }, // walking, the muzzle down and ahead
  shoulder: { at: [3.6, 2.9, 0.7], aim: 0, R: [0, 0], L: [0.22, -0.7] }, // aimed, the stock in the shoulder
  hip: { at: [4.3, 2.9, -3.6], aim: 0, R: [0, 0], L: [0.2, -0.9] }, // a heavy gun fired from the hip
  onshoulder: { at: [0, 4, 3.7], aim: 3, R: [0.03, -2.3], L: [0.2, -2.3] }, // a launcher resting on the right shoulder
};
const FACES = { 1: ['E'], 2: ['E', 'W'], 4: ['S', 'E', 'N', 'W'], 8: Object.keys(DIRS) };

// Blending poses: numbers and [a, b, c] lists move in a straight line; other fields come from the nearer pose
const DEFAULT = { aim: -40 };
function blend(a, b, k) {
  const out = {};
  for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const p = a[f] ?? (Array.isArray(b[f]) ? b[f].map(() => 0) : DEFAULT[f] ?? 0), q = b[f] ?? (Array.isArray(p) ? p.map(() => 0) : DEFAULT[f] ?? 0);
    out[f] = typeof p === 'number' && typeof q === 'number' ? p + (q - p) * k : Array.isArray(p) && Array.isArray(q) ? p.map((v, i) => v + (q[i] - v) * k) : k < 0.5 ? p : q;
  }
  return out;
}
// The pose a run of key poses reaches at u (0 = the first key, 1 = the last); loop: true comes back round to the first
function tween(keys, u, loop = false) {
  const n = loop ? keys.length : keys.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(Math.floor(f), n - (loop ? 0 : 1));
  return blend(keys[i % keys.length], keys[(i + 1) % keys.length], f - i);
}

// The motions one call can make. Cyclic ones are a pose for each point of the loop; the rest are key poses, one per frame, and resample to other frame counts.
// words: what to call it in plain text. Feet are [forward, up]; a walking foot is planted for the first half of its loop and swings through the second.
const step = (t, stride, up) => { t = (t % 1 + 1) % 1; return t < 0.5 ? [stride - 4 * stride * t, 0] : [-stride + 4 * stride * (t - 0.5), up * Math.sin((t - 0.5) * 2 * Math.PI)]; };
const READY = { lean: 4, crouch: 2, footR: [5, 0], footL: [-5, 0], armR: [40, 50, 10], armL: [10, 30, 10], aim: 30 };
const MOTIONS = {
  idle: { words: 'idle stand standing breathe breathing wait waiting rest still', frames: 4, ms: 180, cycle: t => { const b = (1 - Math.cos(2 * Math.PI * t)) / 2; return { lean: 3, nod: b * 3, crouch: 0.5 + b, footR: [3, 0], footL: [-3, 0], armR: [14 + b * 3, 30 + b * 8, 6], armL: [-6, 18 + b * 6, 8], aim: -35, hold: 'carry' }; } },
  walk: { words: 'walk walking walks stroll step steps march marching patrol wander', frames: 6, ms: 110, cycle: t => ({ lean: 5, crouch: 1 + 0.8 * Math.cos(4 * Math.PI * t), footR: step(t, 6, 3), footL: step(t + 0.5, 6, 3), armR: [-20 * Math.cos(2 * Math.PI * t), 25, 6], armL: [20 * Math.cos(2 * Math.PI * t), 25, 6], aim: -45, hold: 'carry' }) },
  run: { words: 'run running runs sprint sprinting dash dashing jog charge flee', frames: 6, ms: 90, cycle: t => ({ lean: 14, crouch: 2.5 + Math.cos(4 * Math.PI * t), lift: 1.5 * Math.max(0, Math.sin(4 * Math.PI * t)), footR: step(t, 9, 6), footL: step(t + 0.5, 9, 6), armR: [-35 * Math.cos(2 * Math.PI * t), 85, 8], armL: [35 * Math.cos(2 * Math.PI * t), 85, 8], aim: -20, hold: 'carry' }) },
  slash: { words: 'slash slashes attack attacks swing swings strike strikes cut cuts chop chops hack', ms: [90, 100, 50, 60, 120, 150], keys: [
    READY,
    { lean: -6, twist: -20, crouch: 2, footR: [4, 0], footL: [-6, 0], armR: [165, 40, 15], armL: [30, 40, 10], aim: 120 },
    { lean: 12, twist: 15, crouch: 3, footR: [8, 0], footL: [-6, 0], armR: [100, 0, 8], armL: [-15, 30, 10], aim: 15 },
    { lean: 14, twist: 20, crouch: 3, footR: [8, 0], footL: [-6, 0], armR: [55, 0, 8], armL: [-20, 30, 10], aim: -25 },
    { lean: 13, twist: 18, crouch: 3, footR: [8, 0], footL: [-6, 0], armR: [50, 5, 8], armL: [-20, 30, 10], aim: -28 },
    { ...READY, crouch: 3 }] },
  thrust: { words: 'thrust thrusts stab stabs lunge lunges poke pokes pierce jab', ms: [90, 110, 50, 140, 150], keys: [
    { ...READY, armR: [50, 60, 10], aim: 0 },
    { lean: -4, crouch: 2, footR: [4, 0], footL: [-6, 0], armR: [10, 100, 10], armL: [20, 40, 10], aim: 0 },
    { lean: 14, crouch: 4, footR: [11, 0], footL: [-7, 0], armR: [85, 0, 5], armL: [-20, 30, 10], aim: 0 },
    { lean: 15, crouch: 4, footR: [11, 0], footL: [-7, 0], armR: [85, 0, 5], armL: [-20, 30, 10], aim: -3 },
    { ...READY, armR: [50, 60, 10], aim: 0 }] },
  cast: { words: 'cast casts casting spell spells magic summon summons channel heal heals', ms: [140, 140, 120, 90, 180, 160], keys: [
    { crouch: 1, footR: [4, 0], footL: [-4, 0], armR: [30, 30, 15], armL: [30, 30, 15], aim: 60 },
    { crouch: 3, nod: 10, footR: [4, 0], footL: [-4, 0], armR: [60, 70, 25], armL: [60, 70, 25], aim: 70, glow: 0.4 },
    { lean: -6, nod: -15, crouch: 1, footR: [4, 0], footL: [-4, 0], armR: [150, 20, 20], armL: [150, 20, 20], aim: 90, glow: 0.8 },
    { lean: 10, crouch: 3, footR: [7, 0], footL: [-5, 0], armR: [95, 0, 10], armL: [95, 0, 10], aim: 10, glow: 1 },
    { lean: 10, crouch: 3, footR: [7, 0], footL: [-5, 0], armR: [92, 0, 10], armL: [92, 0, 10], aim: 10, glow: 0.5 },
    { crouch: 1, footR: [4, 0], footL: [-4, 0], armR: [30, 30, 15], armL: [30, 30, 15], aim: 60 }] },
  punch: { words: 'punch punches box boxing jab', ms: [100, 60, 120, 140], keys: [
    { crouch: 2, footR: [4, 0], footL: [-5, 0], armR: [55, 110, 15], armL: [70, 120, 15], aim: 60 },
    { lean: 10, twist: 25, crouch: 3, footR: [6, 0], footL: [-5, 0], armR: [90, 0, 5], armL: [60, 120, 15], aim: 10 },
    { lean: 11, twist: 26, crouch: 3, footR: [6, 0], footL: [-5, 0], armR: [90, 0, 5], armL: [60, 120, 15], aim: 10 },
    { crouch: 2, footR: [4, 0], footL: [-5, 0], armR: [55, 110, 15], armL: [70, 120, 15], aim: 60 }] },
  kick: { words: 'kick kicks kicking stomp', ms: [100, 90, 60, 140, 140], keys: [
    { crouch: 2, footR: [4, 0], footL: [-5, 0], armR: [40, 60, 15], armL: [40, 70, 15], aim: 40 },
    { lean: -6, footL: [-1, 0], legR: [75, 105, 0], armR: [30, 70, 25], armL: [50, 80, 25], aim: 40 },
    { lean: -14, footL: [-1, 0], legR: [85, 5, 0], armR: [-10, 60, 30], armL: [40, 80, 25], aim: 30 },
    { lean: -13, footL: [-1, 0], legR: [83, 8, 0], armR: [-10, 60, 30], armL: [40, 80, 25], aim: 30 },
    { crouch: 2, footR: [4, 0], footL: [-5, 0], armR: [40, 60, 15], armL: [40, 70, 15], aim: 40 }] },
  hurt: { words: 'hurt hit hits damage damaged flinch flinches recoil recoils ouch stagger', ms: [70, 120, 150], keys: [
    { lean: -14, nod: -15, x: -2, crouch: 1, footR: [3, 0], footL: [-5, 0], armR: [40, 40, 25], armL: [30, 50, 25], aim: 10 },
    { lean: -8, nod: -6, x: -1, crouch: 2, footR: [3, 0], footL: [-5, 0], armR: [25, 35, 15], armL: [15, 40, 15], aim: -10 },
    { lean: 2, crouch: 1.5, footR: [3, 0], footL: [-4, 0], armR: [15, 30, 8], armL: [-5, 20, 8], aim: -35 }] },
  // to the knees (held longest before the end), over the knees and face down, then still: the way every death in this project goes
  death: { words: 'death die dies dying dead fall falls killed defeat defeated faint collapse', ms: [100, 110, 420, 110, 110, 600], keys: [
    { lean: -10, nod: -12, x: -1, crouch: 1, footR: [2, 0], footL: [-4, 0], armR: [30, 20, 10], armL: [-20, 20, 10], aim: -20 },
    { lean: 8, nod: 10, crouch: 8, footR: [3, 0], footL: [-3, 0], armR: [10, 10, 12], armL: [5, 10, 12], aim: -60 },
    { lean: 12, nod: 25, pin: 'knees', legR: [0, 92, 6], legL: [0, 92, 6], armR: [5, 5, 10], armL: [5, 5, 10], aim: -80 },
    { pitch: 40, nod: 12, pin: 'knees', legR: [40, 90, 6], legL: [40, 90, 6], armR: [45, 10, 15], armL: [45, 10, 15], aim: -60 },
    { pitch: 70, nod: 5, pin: 'knees', legR: [55, 75, 6], legL: [55, 75, 6], armR: [80, 10, 18], armL: [80, 10, 18], aim: -40 },
    { pitch: 88, nod: 6, pin: 'knees', legR: [5, 7, 6], legL: [3, 5, 6], armR: [-4, 10, 22], armL: [-6, 10, 20], aim: -88 }] },
  jump: { words: 'jump jumps jumping leap leaps hop hops', ms: [90, 70, 120, 90, 90, 120], keys: [
    { lean: 10, crouch: 8, footR: [2, 0], footL: [-2, 0], armR: [-30, 20, 10], armL: [-30, 20, 10], aim: -40 },
    { lean: 4, lift: 4, footR: [1, 1], footL: [-1, 1], armR: [140, 10, 15], armL: [140, 10, 15], aim: 40 },
    { lean: 2, lift: 12, footR: [3, 7], footL: [-1, 6], armR: [120, 30, 20], armL: [120, 30, 20], aim: 30 },
    { lean: 4, lift: 6, footR: [3, 2], footL: [-2, 2], armR: [80, 20, 25], armL: [80, 20, 25], aim: 0 },
    { lean: 12, crouch: 7, footR: [3, 0], footL: [-3, 0], armR: [20, 30, 20], armL: [20, 30, 20], aim: -30 },
    { lean: 4, crouch: 2, footR: [3, 0], footL: [-3, 0], armR: [10, 25, 8], armL: [-5, 20, 8], aim: -40 }] },
  wave: { words: 'wave waves waving greet greets hello hi bye goodbye', frames: 4, ms: 150, cycle: t => ({ lean: 2, crouch: 1, footR: [3, 0], footL: [-3, 0], armR: [14, 30, 6], armL: [150, 35 + 30 * Math.sin(2 * Math.PI * t), 30], aim: -35, nod: -4 }) },
  crouch: { words: 'crouch crouches crouching duck ducks kneel squat', ms: [120, 400], keys: [
    { lean: 10, crouch: 5, footR: [4, 0], footL: [-4, 0], armR: [30, 40, 10], armL: [20, 40, 10], aim: -20 },
    { lean: 18, crouch: 9, footR: [5, 0], footL: [-5, 0], armR: [40, 60, 12], armL: [30, 60, 12], aim: 0 }] },
  victory: { words: 'victory win wins cheer cheers celebrate celebrates triumph', frames: 4, ms: 140, cycle: t => ({ lean: -4, nod: -10, lift: 3 * Math.max(0, Math.sin(2 * Math.PI * t)), crouch: 2 * Math.max(0, -Math.sin(2 * Math.PI * t)), footR: [2, 0], footL: [-2, 0], armR: [165, 15, 25], armL: [165, 15, 25], aim: 90 }) },
  // guns (weapon: rifle, smg, mg, sniper, launcher, flamer): the arms hold the gun by themselves; fire 0..1 lights the muzzle
  shoot: { words: 'shoot shoots shooting fire fires firing shot shots gunfire', ms: [90, 50, 70, 160], keys: [0, 1, 0.4, 0].map(f => ({ lean: 4 - 2 * f, x: -0.8 * f, crouch: 1, footR: [4, 0], footL: [-4, 0], hold: 'fire', fire: f === 1 ? 1 : 0 })) },
  burst: { words: 'burst bursts automatic rattle volley', ms: [90, 50, 50, 50, 50, 50, 50, 160], keys: Array.from({ length: 8 }, (_, i) => ({ lean: 7, crouch: 2, x: i % 2 ? -0.6 : 0, footR: [5, 0], footL: [-5, 0], hold: 'fire', fire: i % 2 && i < 7 ? 1 : 0 })) },
  spray: { words: 'spray sprays flame flames torch scorch', ms: [90, 70, 70, 70, 70, 140], keys: [0, 0.5, 0.8, 1, 1, 0.5].map(f => ({ lean: 6, crouch: 1.5, footR: [5, 0], footL: [-4, 0], hold: 'fire', fire: f })) },
};
// Words that change how a motion goes: speed stretches the frame times, amp scales every movement, the rest is added to each pose
const MODS = {
  speed14: { words: 'slow slowly lazy lazily sluggish', speed: 1.4 },
  heavy: { words: 'heavy heavily', speed: 1.25, amp: 1.25 },
  fast: { words: 'fast quick quickly rapid rapidly swift swiftly frantic hurried', speed: 0.7 },
  big: { words: 'big wide huge strong mighty powerful power overhead hard', amp: 1.3 },
  small: { words: 'small light subtle gentle gently tiny short soft', amp: 0.7 },
  sneak: { words: 'sneak sneaks sneaking sneaky creep creeps creeping stealthy crouched crouching', speed: 1.3, amp: 0.8, add: { crouch: 7, lean: 12 } },
  tired: { words: 'tired weary exhausted limp limping wounded', speed: 1.4, amp: 0.7, add: { lean: 10, nod: 12 } },
  proud: { words: 'proud proudly confident confidently bold', add: { lean: -4, nod: -6 } },
};
const scale = (pose, k) => Object.fromEntries(Object.entries(pose).map(([f, v]) => [f, f === 'aim' || f === 'pitch' ? v : typeof v === 'number' ? v * k : Array.isArray(v) ? v.map(x => x * k) : v]));

// Turns a few words into a motion: the first motion word it finds, changed by the other words, and "8 frames" sets the count
function motion(text) {
  const words = String(text).toLowerCase().match(/[a-z]+|\d+/g) || [], has = (list, w) => list.split(' ').includes(w);
  const name = words.map(w => Object.keys(MOTIONS).find(k => k === w || has(MOTIONS[k].words, w))).find(Boolean)
    || (words.some(w => has(MODS.sneak.words, w)) ? 'walk' : null);
  if (!name) throw new Error(`no motion in "${text}"; say one of: ${Object.keys(MOTIONS).join(', ')} (or a word like ${Object.values(MOTIONS).map(m => m.words.split(' ')[1]).join(', ')})`);
  const m = MOTIONS[name], mods = Object.values(MODS).filter(x => words.some(w => has(x.words, w)));
  const speed = mods.reduce((k, x) => k * (x.speed || 1), 1), amp = mods.reduce((k, x) => k * (x.amp || 1), 1), extra = Object.assign({}, ...mods.map(x => x.add || {}));
  const count = +(String(text).match(/(\d+)\s*frames?/i) || [])[1] || (m.cycle ? m.frames : m.keys.length);
  const ms = Array.from({ length: count }, (_, i) => {
    const base = m.cycle ? m.ms : m.keys.length === count ? m.ms[i] : m.ms[Math.round(i / Math.max(1, count - 1) * (m.keys.length - 1))] * m.keys.length / count;
    return Math.max(20, Math.round(base * speed / 10) * 10);
  });
  const pose = i => {
    const p = scale(m.cycle ? m.cycle(i / count) : m.keys.length === count ? m.keys[i] : tween(m.keys, i / Math.max(1, count - 1)), amp);
    for (const [f, v] of Object.entries(extra)) p[f] = (p[f] || 0) + v;
    return p;
  };
  return { name, frames: count, ms, pose };
}

function rig(o = {}) {
  const { height: H = 40, head = 1, build = 1, skin = '#e8b796', hair = '#5a3a2a', hairStyle = 'short', shirt = '#3a6ea5', pants = '#4a4458', boots = '#5a3a2a', gloves = skin,
    helmet = null, hat = null, weapon = null, shield = null, metal = '#c0cbdc', wood = '#8f563b', gem = '#2ce8f5', eyes = '#181425',
    legs = 1, sleeves = 'short', belt = null, back = null, gear = '#5e5236', gunmetal = '#3e4250', launcher = '#3b3f36', style = 'soft' } = o;
  const k = H / 40, R = H * 0.1 * head, body = (H - 2 * R - H * 0.03) / (0.43 * legs + 0.34); // the head takes its share first; the body shares the rest (legs < 1: stockier, the trunk gets what the legs give up)
  const T = { thigh: Math.max(1, 0.05 * H * build), shin: Math.max(0.9, 0.04 * H * build), arm: Math.max(0.8, 0.036 * H * build), fore: Math.max(0.8, 0.032 * H * build), waist: 0.085 * H * build, chest: 0.1 * H * build };
  const L = { thigh: 0.22 * body * legs, shin: 0.21 * body * legs, spine: 0.3 * body, neck: 0.04 * body, upperArm: 0.17 * body, foreArm: 0.15 * body, foot: 0.07 * H, hip: 0.06 * H * build, shoulder: T.chest + T.arm * 0.4 };
  const SIZE = { head: R, chest: T.chest, root: T.waist, kneeR: T.thigh, kneeL: T.thigh, ankleR: T.shin, ankleL: T.shin, toeR: T.shin * 0.8, toeL: T.shin * 0.8, handR: T.fore, handL: T.fore };

  function bones(pose) { // where every joint is, standing on the ground at (0, 0, 0)
    const p = { lean: 0, twist: 0, pitch: 0, nod: 0, look: 0, lift: 0, x: 0, crouch: 0, aim: -40, armR: [0, 0, 0], armL: [0, 0, 0], legR: [0, 0, 0], legL: [0, 0, 0], ...pose };
    const whole = v => pitch(v, p.pitch), upper = v => whole(pitch(yaw(v, p.twist), p.lean)), J = { root: [0, 0, 0], neck: upper([0, 0, L.spine]), chest: upper([0, 0, L.spine - T.chest * 0.6]) };
    for (const [s, side] of [['R', 1], ['L', -1]]) {
      let [swing, bend, spread] = p['leg' + s];
      const hip = whole([0, side * L.hip, 0]), foot = p['foot' + s];
      if (foot) { // reach for the foot's place: the knee bends forward by however much the leg is too long for it
        const fx = foot[0] * k, fz = -(L.thigh + L.shin) + (foot[1] + p.crouch) * k, d = clamp(Math.hypot(fx, fz), 1e-3, (L.thigh + L.shin) * 0.999), at = Math.atan2(fx, -fz) * 180 / Math.PI;
        const a = Math.acos(clamp((L.thigh ** 2 + d * d - L.shin ** 2) / (2 * L.thigh * d), -1, 1)) * 180 / Math.PI, b = Math.acos(clamp((L.shin ** 2 + d * d - L.thigh ** 2) / (2 * L.shin * d), -1, 1)) * 180 / Math.PI;
        swing = at + a; bend = a + b; spread = spread || 3;
      }
      const dir = a => whole(roll(pitch([0, 0, -1], -a), -side * spread)), shin = swing - bend, knee = add(hip, dir(swing), L.thigh), ankle = add(knee, dir(shin), L.shin);
      const flat = clamp((shin + 90) / 45, 0, 1); // the foot stays level while standing and points back along the shin when kneeling
      Object.assign(J, { ['hip' + s]: hip, ['knee' + s]: knee, ['ankle' + s]: ankle, ['toe' + s]: add(ankle, dir(shin + flat * (90 - 0.7 * shin)), L.foot) });
      const [aSwing, aBend, aSpread] = p['arm' + s], adir = a => upper(roll(pitch([0, 0, -1], -a), -side * aSpread));
      const shoulder = upper([0, side * L.shoulder, L.spine - T.chest * 0.55]), elbow = add(shoulder, adir(aSwing), L.upperArm);
      Object.assign(J, { ['shoulder' + s]: shoulder, ['elbow' + s]: elbow, ['hand' + s]: add(elbow, adir(aSwing + aBend), L.foreArm) });
    }
    const turn = v => upper(pitch(yaw(v, p.look), p.nod)), up = turn([0, 0, 1]);
    J.head = add(J.neck, up, L.neck + R);
    let low = Infinity;
    for (const [n, v] of Object.entries(J)) low = Math.min(low, v[2] - (SIZE[n] ?? 1));
    const shift = [p.x * k - (p.pin === 'knees' ? (J.kneeR[0] + J.kneeL[0]) / 2 : 0), 0, p.lift * k - low];
    for (const n in J) J[n] = add(J[n], shift);
    return { J, p, front: turn([1, 0, 0]), right: turn([0, 1, 0]), up, aim: upper(pitch([1, 0, 0], -p.aim)), across: upper(pitch([1, 0, 0], -p.aim - 90)), side: upper([0, 1, 0]), forward: upper([1, 0, 0]) };
  }

  // A gun's hold: where the grip sits and the arms solved so both hands reach it. Bodies of one size share the answers.
  const solved = new Map();
  function held(pose) {
    const gun = GUNS[weapon], name = gun && pose.hold && ({ carry: gun.carry, fire: gun.fire }[pose.hold] || pose.hold), h = HOLDS[name];
    if (!h) return null;
    const key = `${H}|${build}|${head}|${name}|${JSON.stringify(pose)}`;
    if (solved.has(key)) return solved.get(key);
    const out = { ...pose, aim: h.aim }, b = bones(out), grip = gripOf(b, h);
    for (const s of ['R', 'L']) { // coarse to fine over [swing, bend, spread], a little biased toward relaxed elbows
      const goal = add(add(grip, b.aim, h[s][0] * H), b.across, h[s][1] * k);
      const cost = arm => dist(bones({ ...out, ['arm' + s]: arm }).J['hand' + s], goal) + 0.004 * (Math.abs(arm[2]) + arm[1] * 0.3);
      let best = [30, 60, 10], bc = cost(best);
      for (const step of [20, 8, 3, 1]) {
        const c0 = best;
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let m = -2; m <= 2; m++) {
          const arm = [c0[0] + i * step, clamp(c0[1] + j * step, 0, 150), clamp(c0[2] + m * step, -50, 60)], v = cost(arm);
          if (v < bc) { bc = v; best = arm; }
        }
      }
      out['arm' + s] = best;
    }
    const got = { pose: out, at: h };
    solved.set(key, got);
    return got;
  }
  const gripOf = (b, h) => { const u = add(b.J.neck, b.J.chest, -1), n = Math.hypot(...u); return add(add(add(b.J.chest, b.forward, h.at[0] * k), b.side, h.at[1] * k), u, h.at[2] * k / n); };

  // The camera for one drawing: screen x, y and how near the camera, for any point of the body
  function camera(a, { dir = 'E', view = 'side', tilt = VIEWS[view] ?? 0.15, at = [a.w / 2, a.h - 3] } = {}) {
    const deg = typeof dir === 'number' ? dir : DIRS[dir], c = cos(deg), s = sin(deg), ky = tilt, kz = Math.sqrt(1 - tilt * tilt);
    return { P: ([x, y, z]) => { const X = x * c - y * s, Y = x * s + y * c; return [at[0] + X, at[1] + Y * ky - z * kz, Y * kz + z * ky]; }, toward: ([x, y, z]) => (x * s + y * c) * kz + z * ky };
  }
  // Where the gun is: the grip, the way it points, and a point d (share of height) along it, u pixels above it
  function gunAt(pose) {
    const hold = held(pose), b = bones(hold ? hold.pose : pose), grip = hold ? gripOf(b, hold.at) : b.J.handR;
    return { b, pose: hold ? hold.pose : pose, along: (d, u = 0) => add(add(grip, b.aim, d * H), b.across, u * k) };
  }

  // Draws one pose. dir: a compass name or degrees (see DIRS); view: 'side', 'low', 'top', 'iso' or tilt: 0..1; at: where the feet stand on the drawing
  function draw(a, pose = {}, opts = {}) {
    const g = gunAt(pose), { J, p, front, right, up, aim, across, side, forward } = g.b, { P, toward } = camera(a, opts), bold = style === 'bold';
    const near = new Float32Array(a.w * a.h).fill(-Infinity);
    const put = (x, y, d, colour) => { if (x >= 0 && y >= 0 && x < a.w && y < a.h && d >= near[y * a.w + x]) { near[y * a.w + x] = d; a.px(x, y, colour); } };
    // bold shading snaps the light to four flat bands, the way a pixel artist shades cloth, instead of a smooth roll-off
    const light = bold ? v => v > 0.55 ? 0.9 : v > 0 ? 0.35 : v > -0.4 ? -0.15 : -0.6 : v => v;
    // bold materials have five tones: a near-black cool shadow, a shadow, the colour, a light and a pale glint that only the tops of round forms catch
    const shade = (c, n) => bold ? [mix(c, '#07080f', 0.66), mix(c, '#111530', 0.4), c, mix(c, '#f2f0dc', 0.36), mix(c, '#f4fbff', 0.7)] : ramp(c, n);
    const band = (v, lit) => lit > 0.93 ? 4 : v > 0.55 ? 3 : v > 0.12 ? 2 : v > -0.25 ? 1 : 0; // the glint follows the true light only, never a fold
    const tube = (p0, p1, r0, r1, colours, clip = false, cloth = false) => { // cloth: folds that run along the bone, like sleeves and trousers // clip: leave out what is under the ground (a blade pointing down) // a rounded bone shaded like a lit cylinder; nearer pixels win, so parts can be drawn in any order
      const A = P(p0), B = P(p1), dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy, n = colours.length, m = Math.max(r0, r1) + 1;
      for (let y = Math.floor(Math.min(A[1], B[1]) - m); y <= Math.max(A[1], B[1]) + m; y++) for (let x = Math.floor(Math.min(A[0], B[0]) - m); x <= Math.max(A[0], B[0]) + m; x++) {
        const u = l2 ? clamp(((x + 0.5 - A[0]) * dx + (y + 0.5 - A[1]) * dy) / l2, 0, 1) : 0, r = r0 + (r1 - r0) * u + 0.25;
        const nx = (x + 0.5 - A[0] - dx * u) / r, ny = (y + 0.5 - A[1] - dy * u) / r, q = nx * nx + ny * ny;
        if (q > 1 || clip && p0[2] + (p1[2] - p0[2]) * u < 0) continue;
        const nz = Math.sqrt(1 - q);
        const lit = -0.52 * nx - 0.6 * ny + 0.6 * nz;
        let v = bold ? lit - 0.35 * clamp(1 - (p0[2] + (p1[2] - p0[2]) * u) / (0.6 * H), 0, 1) : lit; // bold: darker toward the ground, which plants the figure
        if (cloth && bold && l2) v += 0.3 * Math.sin((nx * -dy + ny * dx) / Math.sqrt(l2) * Math.PI * 1.6 + 0.6); // across the bone, so the folds lie along it
        put(x, y, A[2] + (B[2] - A[2]) * u + nz * r, colours[bold && n === 5 ? band(v, lit) : clamp(Math.floor(light(v) * 0.62 * n + n * 0.42), 0, n - 1)]);
      }
    };
    const ball = (p0, r, colours) => tube(p0, p0, r, r, colours);
    const plate = (points, colours) => { // a flat face (a shield), lit on its top-left edge
      const S = points.map(P), [A, B, C] = S, det = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
      if (Math.abs(det) < 0.5) return; // seen edge-on
      const gx = ((B[2] - A[2]) * (C[1] - A[1]) - (C[2] - A[2]) * (B[1] - A[1])) / det, gy = ((C[2] - A[2]) * (B[0] - A[0]) - (B[2] - A[2]) * (C[0] - A[0])) / det;
      const flat = a.blank();
      scan(S, (x, y) => flat.px(x, y, colours[2]));
      flat.bevel(colours[3], colours[0]).each((col, x, y) => { if (col) put(x, y, A[2] + gx * (x + 0.5 - A[0]) + gy * (y + 0.5 - A[1]) + 0.3, col); });
    };
    const ring = (c, r, t, colours) => { for (let i = 0; i < 16; i++) tube(...[i, i + 1].map(j => add(add(c, front, r * cos(j * 22.5)), right, r * sin(j * 22.5))), t, t, colours); }; // a hat brim
    const bit = (p0, p1, r0, r1, colours) => tube(p0, p1, r0, r1, colours, true);
    const SH = shade(shirt), PA = shade(pants), BO = shade(boots, 3), HA = shade(hair), GL = shade(gloves), ME = ramp(metal), WO = shade(wood, 3), GE = ramp(gem);
    const SK = bold ? [mix(skin, '#7a2418', 0.5), mix(skin, '#b3482c', 0.36), skin, mix(skin, '#fff0d8', 0.3), mix(skin, '#fff8ec', 0.55)] : [mix(skin, '#4a2838', 0.42), mix(skin, '#6a3a34', 0.2), skin, mix(skin, '#fff4e0', 0.35)]; // brown shadows: ramp() turns skin shadows a hot red that reads as a visor

    for (const s2 of ['L', 'R']) {
      const knee = J['knee' + s2], ankle = J['ankle' + s2];
      tube(J['hip' + s2], knee, T.thigh, T.shin * 1.05, PA, false, true); tube(knee, ankle, T.shin, T.shin * 0.9, PA, false, true);
      tube(add(knee, add(ankle, knee, -1), 0.5), ankle, T.shin * 1.15, T.shin * 1.05, BO); tube(ankle, J['toe' + s2], T.shin * 0.95, T.shin * 0.8, BO); // boots
      tube(J['shoulder' + s2], J['elbow' + s2], T.arm * 1.1, T.arm, SH, false, true); tube(J['elbow' + s2], J['hand' + s2], T.fore, T.fore * 0.9, sleeves === 'long' ? SH : SK, false, sleeves === 'long'); ball(J['hand' + s2], T.fore * 1.2, GL);
    }
    ball(J.root, T.waist, PA); tube(add(J.root, add(J.chest, J.root, -1), 0.35), J.chest, T.waist, T.chest, SH, false, true); // hips and chest
    tube(J.chest, J.neck, T.arm, T.arm, SK); ball(J.head, R, SK);
    const H2 = (f, u2) => add(add(J.head, front, f * R), up, u2 * R), HE = shade(helmet || hair), kind = hat ?? (helmet ? 'helmet' : null);
    // hats sit above the brow so the eyes show under them
    if (kind === 'helmet') { ball(H2(-0.08, 0.42), R * 1.04, HE); ring(H2(-0.05, 0.32), R * 1.08, R * 0.2, HE); }
    else if (kind === 'cap') { ball(H2(-0.15, 0.6), R * 0.95, HE); tube(add(H2(0.8, 0.45), right, -0.45 * R), add(H2(0.8, 0.45), right, 0.45 * R), R * 0.16, R * 0.16, [HE[1], HE[2], HE[2]]); } // the visor
    else if (kind === 'beret') ball(add(H2(-0.1, 0.5), right, -0.3 * R), R * 0.95, HE);
    else if (kind === 'boonie') { ball(H2(-0.08, 0.45), R * 1.02, HE); ring(H2(-0.05, 0.42), R * 1.3, R * 0.2, HE); }
    else if (hairStyle !== 'none') {
      ball(H2(-0.3, 0.28), R * 1.0, HA);
      if (hairStyle === 'long') tube(H2(-0.45, 0), H2(-0.55, -1.7), R * 0.8, R * 0.55, HA);
    }
    const spine = add(J.neck, J.chest, -1), upper = spine.map(v => v / Math.hypot(...spine)), waist = t => add(J.root, add(J.chest, J.root, -1), t);
    const pack = add(add(J.chest, forward, -(T.chest + 0.05 * H)), upper, -0.02 * H);
    if (belt) { // webbing: a belt with two pouches, and straps over the shoulders when something is carried on the back
      const BE = shade(belt);
      tube(waist(0.3), waist(0.42), T.waist * 1.08, T.waist * 1.12, BE);
      for (const e of [-1, 1]) ball(add(add(waist(0.33), forward, T.waist * 0.95), side, e * T.waist * 0.55), 0.035 * H, BE);
      if (back) for (const [s2, e] of [['R', 1], ['L', -1]]) tube(add(J['shoulder' + s2], forward, T.chest * 0.8), add(add(waist(0.42), forward, T.waist), side, -e * T.waist * 0.4), T.arm * 0.32, T.arm * 0.32, [BE[1], BE[1], BE[2]]); // flat: one-pixel straps speckle when banded
    }
    if (back === 'pack') tube(add(pack, upper, 0.06 * H), add(pack, upper, -0.05 * H), 0.07 * H, 0.07 * H, shade(gear));
    if (back === 'tanks') for (const e of [-1, 1]) tube(add(add(pack, side, e * 0.045 * H), upper, 0.07 * H), add(add(pack, side, e * 0.045 * H), upper, -0.09 * H), 0.04 * H, 0.04 * H, shade('#7d7f72'));

    const along = (d) => add(J.handR, aim, d * H);
    if (weapon === 'sword') { bit(along(-0.06), along(0.04), 0.6, 0.6, [eyes, WO[0]]); bit(add(along(0.045), across, -0.06 * H), add(along(0.045), across, 0.06 * H), 0.6, 0.6, ramp('#feae34', 3)); bit(along(0.06), along(0.5), 0.8, 0.45, ME); }
    if (weapon === 'spear') { bit(along(-0.35), along(0.62), 0.55, 0.55, WO); bit(along(0.6), along(0.8), 1.3, 0.2, ME); }
    if (weapon === 'staff') { bit(along(-0.3), along(0.45), 0.6, 0.6, WO); bit(along(0.5), along(0.5), 0.07 * H, 0.07 * H, GE); }
    if (weapon === 'axe') { bit(along(-0.08), along(0.42), 0.6, 0.6, WO); bit(add(along(0.36), across, -0.02 * H), add(along(0.33), across, -0.15 * H), 1.4, 2.4, ME); }
    if (GUNS[weapon]) {
      const mat = { wood: WO, metal: shade(gunmetal), gear: shade(gear), dark: ['#181425', '#23232b', '#33333d'], tube: shade(launcher), tank: shade('#7d7f72') };
      for (const [d0, d1, r, m, u0 = 0, u1 = u0] of GUNS[weapon].parts) bit(g.along(d0, u0), g.along(d1, u1), r * k, r * k, mat[m]);
      if (weapon === 'flamer') bit(add(pack, upper, -0.08 * H), g.along(0, -1), T.arm * 0.3, T.arm * 0.3, mat.dark); // the hose from the tanks
    }
    if (shield) { // a round shield on the left forearm, facing out to the side
      const at2 = add(add(J.elbowL, add(J.handL, J.elbowL, -1), 0.5), side, -1.5), r = 0.17 * H;
      plate(Array.from({ length: 12 }, (_, i) => add(add(at2, forward, r * cos(i * 30)), [0, 0, 1], r * sin(i * 30))), ramp(shield));
      ball(add(at2, side, -0.6), Math.max(0.8, 0.03 * H), ME);
    }
    if (p.glow > 0) for (const h of [J.handR, J.handL]) ball(add(h, forward, T.fore * 1.5), (0.05 + 0.06 * p.glow) * H, [GE[2], GE[3], mix(gem, '#ffffff', 0.8), '#ffffff']);
    // bold: a dark line where one part passes in front of another, like the lines a pixel artist draws between an arm and the chest
    if (bold) a.each((c, x, y) => {
      const d = near[y * a.w + x];
      if (c && d > -Infinity && [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => (near[(y + dy) * a.w + x + dx] ?? -Infinity) > d + 0.05 * H)) return mix(c, INK, bold ? 0.8 : 0.55); // not tone(): it turns skin red
    });
    // Eyes, placed like a pixel artist would: on the row under the brow, inside the run of bare skin there, spaced by how far the head is turned.
    // Only skin is painted, so a hat brim, a hand or the outline is never covered.
    const bare = new Set(SK.map(c => u32hex(c))), skinAt = (x, y) => bare.has(a.at(x, y));
    const tilted = (opts.tilt ?? VIEWS[opts.view] ?? 0.15) * R * 0.4, face = add(P(add(add(J.head, front, 0.92 * R), up, (kind ? 0.02 : 0.1) * R)), [0, -tilted, 0]), turn = (P(add(J.head, front, R))[0] - P(J.head)[0]) / R; // -1 looking left .. 1 looking right
    // the first row under the brim's shadow with at least three pixels of skin near the middle of the face
    const run = (x, y) => { let lo = x, hi = x; while (skinAt(lo - 1, y)) lo--; while (skinAt(hi + 1, y)) hi++; return [lo, hi]; };
    let row = null;
    for (let dy = 0; dy <= 5 && !row; dy++) for (let d = 0; d <= 3 && !row; d++) for (const x of [Math.round(face[0]) - d, Math.round(face[0]) + d]) {
      const y = Math.round(face[1]) + dy;
      if (skinAt(x, y)) { const [lo, hi] = run(x, y); if (hi - lo >= 2) { row = [lo, hi, y]; break; } }
    }
    if (toward(front) > -0.15 && row) {
      const [lo, hi, y0] = row, w = hi - lo + 1, xs = toward(front) < 0.3 || Math.abs(turn) > 0.85 ? [turn > 0 ? hi - 1 : lo + 1] // in profile only the near eye shows
        : (() => { const c = (lo + hi) / 2 + turn * w * 0.22, g = Math.max(1, Math.round(w * 0.22 * (1 - Math.abs(turn) * 0.5))); return [Math.round(c - g), Math.round(c + g)]; })();
      for (const x of xs) for (let j = 0; j < (R >= 3.5 ? 2 : 1); j++) if (skinAt(x, y0 + j)) a.px(x, y0 + j, eyes);
    }
    return a;
  }

  // Fire for a pose with `fire` (0..1): a muzzle flash, a launcher's back-blast, or a flame. Drawn after the outline so it stays bright.
  function effects(a, pose = {}, opts = {}) {
    const gun = GUNS[weapon];
    if (!gun || !(pose.fire > 0)) return a;
    const { P } = camera(a, opts), g = gunAt(pose), f = pose.fire, at = d => P(g.along(d));
    if (gun.fx === 'flame') for (let j = 1; j <= Math.round(6 * f); j++) { const [x, y] = at(gun.muzzle + j * 0.1); a.ball(x, y + ((j % 3) - 1) * 0.5, (1 + j * 0.45) * k, (0.8 + j * 0.35) * k, FIRE.slice(0, j > 4 ? 3 : 4)); }
    else { const [x, y] = at(gun.muzzle); a.ball(x, y, (1.4 + 1.6 * f) * k, (1.4 + 1.6 * f) * k, FIRE.slice(1)); }
    if (gun.fx === 'blast') { const [x, y] = at(-0.38); a.ball(x, y, 5.5 * f * k, 4.4 * f * k, ['#5a6988', '#8b9bb4', '#c0cbdc', '#ffffff']); }
    return a;
  }

  // Every animation in every direction, drawn on a large canvas; roster() crops them
  function render({ name = 'character', anims = ['idle', 'walk'], dirs = 1, view = 'side', tilt, palette, outline = true } = {}) {
    const ways = Array.isArray(dirs) ? dirs : FACES[dirs] || fail(`dirs must be 1, 2, 4, 8 or a list like ['S', 'E']`), big = Math.ceil(H * 4), at = [big / 2, Math.round(big * 0.62)], made = [];
    for (const spec of [anims].flat()) {
      const [tag, words] = spec.includes('=') ? spec.split('=').map(x => x.trim()) : [null, spec], m = motion(words);
      for (const d of ways) made.push({ tag: (tag || m.name) + (ways.length > 1 ? `_${d}` : ''), ms: m.ms, frames: m.ms.map((_, i) => {
        const pose = m.pose(i), opts = { dir: d, view, tilt, at }, a = draw(new Art(big, big), pose, opts);
        if (outline) style === 'bold' ? a.cleanup().outline(INK) : a.outline(); // bold: one near-black ink all round, as hand-made sprites do
        return effects(a, pose, opts);
      }) });
    }
    return { name, palette, big, at, made };
  }
  // One sprite with every animation in every direction, cropped to fit the widest frame. anims: motion words, or 'tag=words' to name the tag yourself
  const sheet = opts => crop([render(opts)])[0];
  const hold = pose => (held(pose) || { pose }).pose; // the pose with the arms solved to hold the gun
  return { draw, effects, sheet, render, bones, hold, height: H };
}
const fail = message => { throw new Error(message); };
const u32hex = hex => { const n = parseInt(hex.slice(1), 16); return (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >> 16) >>> 0; }; // '#rrggbb' as Art stores it
const dist = (p, q) => Math.hypot(...p.map((v, i) => v - q[i]));

// Sprites cut to one shared cell and anchor, so a cast of units lines up in the game (and each one is as small as the biggest frame of any allows)
function crop(sets) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const { big, at, made } of sets) for (const { frames } of made) for (const a of frames) for (let y = 0; y < big; y++) for (let x = 0; x < big; x++) if (a.data[y * big + x] >>> 24) {
    x0 = Math.min(x0, x - at[0]); y0 = Math.min(y0, y - at[1]); x1 = Math.max(x1, x - at[0]); y1 = Math.max(y1, y - at[1]);
  }
  x0 -= 1; y0 -= 1; // a pixel of air on every side
  return sets.map(({ name, palette, at, made }) => {
    const s = sprite({ w: x1 - x0 + 2, h: y1 - y0 + 2, name, anchor: [-x0, -y0], palette });
    for (const { tag, ms, frames } of made) s.anim(tag, frames.length, ms, (a, t, i) => a.draw(frames[i], -at[0] - x0, -at[1] - y0));
    return s;
  });
}
// roster([[rig, sheetOptions], ...]): one sprite per entry, all with the same cell size and anchor
const roster = list => crop(list.map(([r, opts]) => r.render(opts)));

module.exports = { rig, roster, motion, tween, blend, MOTIONS, MODS, VIEWS, GUNS, HOLDS };
