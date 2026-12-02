'use strict';
// The generator: asks OpenRouter for pictures and turns them into one sprite with directions and animations.
// Used by forge.js (command line) and server.js (the editor). Needs OPENROUTER_API_KEY in the environment and Node 20.15+ (fetch, zlib.crc32).
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const Core = require('./core.js'), Presets = require('./presets.js');
// Two models, picked by trying them on 2026-12-02. Stills and turns: Hy Image 3.5 drew the truest pixel grid of six models at about 2.4 cents a picture,
// but asked to animate it only repeats its reference. Animations: GPT Image 2.6 Flare sends back a real animated GIF of the reference, about 5 cents
// at low quality (9 at its default, with nothing gained once the frames are shrunk to sprite size).
const STILL = process.env.IMAGE_MODEL || 'tencent/hy-image-v3.5-preview', ANIM = process.env.ANIM_MODEL || 'openai/gpt-image-2.6-flare';
const API = process.env.OPENROUTER_URL || 'https://openrouter.ai/api/v1/images';
const fail = (status, message) => Object.assign(new Error(message), { status });
const kind = bytes => bytes[0] === 0x47 ? 'gif' : 'png';

function png(px, w, h) { // RGBA, 8 bits per channel
  const stride = w * 4 + 1, rows = Buffer.alloc(stride * h), bytes = Buffer.from(px.buffer, px.byteOffset, px.byteLength);
  for (let y = 0; y < h; y++) bytes.copy(rows, y * stride + 1, y * w * 4, (y + 1) * w * 4); // byte 0 of each row is the filter type, 0 = none
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(zlib.crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

// shortcut: reads 8-bit PNGs that are not interlaced, which is what the image models send; add 16-bit and Adam7 if a model ever sends those
function unpng(buf) { // untrusted input: sizes are checked before anything is unpacked
  const bad = why => { throw fail(502, `cannot read this PNG: ${why}`); };
  if (buf.length < 33 || buf.readUInt32BE(0) !== 0x89504e47) bad('it is not a PNG');
  let head, colours, alphas;
  const idat = [];
  for (let p = 8; p + 12 <= buf.length;) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') head = data; else if (type === 'PLTE') colours = data; else if (type === 'tRNS') alphas = data; else if (type === 'IDAT') idat.push(data);
    p += len + 12;
  }
  if (!head || head.length < 13) bad('it has no header');
  const w = head.readUInt32BE(0), h = head.readUInt32BE(4), type = head[9], ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!w || !h || w > 8192 || h > 8192) bad(`it is ${w}x${h}, and 8192 is the most per side`);
  if (head[8] !== 8 || !ch || head[12] || (type === 3 && !colours)) bad('only 8-bit PNGs without interlacing are supported');
  const stride = w * ch, px = new Uint32Array(w * h);
  let raw, above = Buffer.alloc(stride);
  try { raw = zlib.inflateSync(Buffer.concat(idat), { maxOutputLength: (stride + 1) * h }); } catch { bad('its data is damaged'); }
  if (raw.length !== (stride + 1) * h) bad('it is cut short');
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) { // undo the row filter; a Buffer wraps at 256 by itself
      const a = i >= ch ? line[i - ch] : 0, b = above[i], c = i >= ch ? above[i - ch] : 0, pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      line[i] += f === 1 ? a : f === 2 ? b : f === 3 ? a + b >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0;
    }
    for (let x = 0, i = 0; x < w; x++, i += ch) {
      const v = line[i], r = type === 3 ? colours[v * 3] : v, g = type === 3 ? colours[v * 3 + 1] : ch < 3 ? v : line[i + 1], b = type === 3 ? colours[v * 3 + 2] : ch < 3 ? v : line[i + 2];
      const a = type === 3 ? alphas?.[v] ?? 255 : ch === 2 ? line[i + 1] : ch === 4 ? line[i + 3] : 255;
      px[y * w + x] = (a << 24 | b << 16 | g << 8 | r) >>> 0;
    }
    above = line;
  }
  return { px, w, h };
}

// One picture from OpenRouter. o: { model, refs: [{ bytes }] pictures to follow, ...anything else the Images API takes }
async function picture(prompt, { model = STILL, refs = [], ...extra } = {}) {
  if (!process.env.OPENROUTER_API_KEY) throw fail(503, 'OPENROUTER_API_KEY is not set. Add it to your shell profile, then start Pixel Sprite Forge again.');
  const body = { model, prompt, aspect_ratio: '1:1', resolution: '1K', ...extra }; // 1K on purpose: bigger pictures come with finer pixels, which shrink into muddier sprites
  if (refs.length) body.input_references = refs.map(r => ({ type: 'image_url', image_url: { url: `data:image/${kind(r.bytes)};base64,${r.bytes.toString('base64')}` } }));
  const r = await fetch(API, { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(240000), body: JSON.stringify(body) })
    .catch(err => { throw fail(502, `could not reach OpenRouter: ${err.message}`); });
  const out = await r.json().catch(() => null), pic = out?.data?.[0];
  if (!r.ok || !pic?.b64_json) throw fail(502, `OpenRouter answered ${r.status}: ${JSON.stringify(out?.error?.message ?? out).slice(0, 300)}`);
  return { bytes: Buffer.from(pic.b64_json, 'base64'), type: pic.media_type || 'image/png', cost: out.usage?.cost || 0 };
}

async function pool(jobs, n) { // run the jobs at most n at a time, answers in the order asked
  const out = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => { while (next < jobs.length) { const i = next++; out[i] = await jobs[i](); } }));
  return out;
}

function animOf(text) { // "walk" names a preset; "spin=turning once on the spot" describes a new animation
  const [name, ...rest] = String(text).split('='), about = rest.join('=').trim(), preset = Object.hasOwn(Presets.animations, name) && Presets.animations[name];
  if (!/^[a-z][a-z0-9]{0,15}$/.test(name) || (!preset && !about) || about.length > 300) throw fail(400, `animation "${String(text).slice(0, 40)}" must be one of ${Object.keys(Presets.animations).join(', ')}, or look like name=what happens`);
  return { frames: 6, ms: 100, ...preset, name, ...(about && { about }) };
}

function check(o) { // untrusted: this comes from the command line or from the web page
  const bad = m => { throw fail(400, m); }, sub = Object.hasOwn(Presets.subjects, o?.subject) && Presets.subjects[o.subject];
  const pick = (set, v, label) => Object.hasOwn(set, v) ? v : bad(`"${label}" must be one of: ${Object.keys(set).join(', ')}`);
  if (!sub) bad(`"subject" must be one of: ${Object.keys(Presets.subjects).join(', ')}`);
  const what = typeof o.what === 'string' ? o.what.trim() : '', size = o.size ?? sub.size, dirs = o.dirs ?? 1, palette = o.palette ?? 32, style = o.style ?? '', refs = o.refs ?? [], cut = o.cut ?? sub.cut;
  if (!what || what.length > 400) bad('"what" must be 1 to 400 characters');
  if (!Number.isInteger(size) || size < 8 || size > 256) bad('"size" must be a whole number, 8 to 256');
  if (!Object.hasOwn(Presets.directions, dirs)) bad('"dirs" must be 1, 4 or 8');
  if (!Object.hasOwn(Presets.palettes, palette) && !(Number.isInteger(palette) && (palette === 0 || (palette >= 2 && palette <= 96)))) bad(`"palette" must be 0 (keep every colour), a number of colours from 2 to 96, or one of: ${Object.keys(Presets.palettes).join(', ')}`);
  if (!Array.isArray(o.anims ?? []) || (o.anims ?? []).length > 8) bad('"anims" must be a list of at most 8 animations');
  const anims = (o.anims ?? []).map(animOf);
  if (new Set(anims.map(a => a.name)).size !== anims.length) bad('each animation can only be asked for once');
  if ((sub.animated || !cut) && (anims.length || dirs > 1)) bad(`a ${o.subject}${cut ? '' : ' without cut-out'} cannot have directions or animations`);
  if (typeof style !== 'string' || style.length > 300) bad('"style" must be at most 300 characters');
  if (!Array.isArray(refs) || refs.length > 4 || !refs.every(r => Buffer.isBuffer(r?.bytes))) bad('"refs" must be at most 4 pictures');
  return { subject: o.subject, what, size, dirs, palette, anims, style, refs, cut, base: o.base, name: String(o.name || what).slice(0, 60),
    view: pick(Presets.views, o.view ?? sub.view, 'view'), shading: pick(Presets.shadings, o.shading ?? 'Detailed', 'shading'), outline: pick(Presets.outlines, o.outline ?? 'Coloured outline', 'outline'),
    colours: Presets.palettes[palette]?.length ?? palette };
}

// ---- pictures to frames ----
function frames(bytes) { // every frame of a model picture, as whole pictures
  if (kind(bytes) === 'gif') try { return Core.ungif(bytes); } catch (err) { throw fail(502, err.message); }
  const p = unpng(bytes);
  return { w: p.w, h: p.h, frames: [p.px] };
}
const area = px => { let n = 0; for (let i = 0; i < px.length; i++) n += px[i] >>> 24 >= 128; return n; };
const middle = list => list.slice().sort((a, b) => a - b)[list.length >> 1];
function union(c) { // the box that holds what any frame shows, so every frame is cropped the same way and nothing shifts between them
  const any = new Uint32Array(c.w * c.h);
  for (const px of c.frames) for (let i = 0; i < px.length; i++) if (px[i] >>> 24 >= 128) any[i] = 0xff000000;
  return Core.bounds(any, c.w, c.h);
}
function place(c, k, centred) { // shrink a clip by k and find its anchor in the first frame: the feet, or the middle for things that turn on the spot
  const u = union(c), w = Math.max(1, Math.round(u.w / k)), h = Math.max(1, Math.round(u.h / k));
  const shrunk = c.frames.map(px => Core.shrink(Core.crop(px, c.w, u), u.w, u.h, w, h)), b = Core.bounds(shrunk[0], w, h);
  let n = 0, sx = 0, sy = 0;
  shrunk[0].forEach((p, i) => { if (p >>> 24 >= 128) { n++; sx += i % w; sy += i / w | 0; } });
  return { frames: shrunk, w, h, ax: n ? Math.round(sx / n) : w >> 1, ay: !centred ? b.y + b.h : n ? Math.round(sy / n) : h >> 1 };
}
function build(parts, spec, anchored) { // parts: [{ tag, ms, flip, frames, w, h, ax, ay }] -> a document whose frames all share one size and one anchor
  const half = Math.max(1, ...parts.map(p => Math.max(p.ax, p.w - p.ax))), up = Math.max(...parts.map(p => p.ay)), W = anchored ? 2 * half : parts[0].w, H = Math.max(1, up + Math.max(...parts.map(p => p.h - p.ay)));
  if (W > Core.MAX || H > Core.MAX) throw fail(400, `the frames came out ${W}x${H}, and ${Core.MAX} is the most per side. Ask for a smaller size`);
  const cells = [], durations = [], tags = [];
  for (const p of parts) {
    if (p.tag) tags.push({ name: p.tag, from: cells.length, to: cells.length + p.frames.length - 1, direction: 'forward' });
    for (const px of p.frames) {
      const cell = new Uint32Array(W * H);
      Core.blit(cell, W, H, px, p.w, p.h, anchored ? half - p.ax : 0, up - p.ay);
      cells.push(p.flip ? Core.flip(cell, W, H, true) : cell); durations.push(p.ms);
    }
  }
  // one palette for every frame, so colours cannot flicker from frame to frame
  const all = new Uint32Array(cells.length * W * H), named = Presets.palettes[spec.palette];
  cells.forEach((c, i) => all.set(c, i * W * H));
  const done = named ? Core.remap(all, named.map(Core.hexToU32)) : spec.palette ? Core.quantize(all, spec.palette) : all;
  return { name: spec.name, w: W, h: H, layers: [{ name: 'Layer 1', visible: true, opacity: 1 }], frames: cells.map((_, i) => [done.slice(i * W * H, (i + 1) * W * H)]), durations, tags,
    palette: named || [...new Set(done)].filter(c => c >>> 24).map(Core.u32ToHex).slice(0, 96), ...(anchored && { anchor: { x: half, y: up } }) };
}

// A whole sprite. o: { subject, what, size, view, shading, outline, palette, dirs, anims, style, refs, base (bytes of a first picture to use) }
// raw: folder that keeps every model picture and is read first next time, so a second run only pays for what is missing
// parallel: how many animations to ask for at once (a key with a low spending limit may only allow 1)
async function make(o, { raw, parallel = 2, log = () => {} } = {}) {
  const spec = check(o), sub = Presets.subjects[spec.subject], set = Presets.directions[spec.dirs], drawn = set.all.filter(d => !d.includes('W'));
  const named = (a, d) => d ? `${a}_${d}` : a;
  let cost = 0, asked = 0;
  const got = async (name, ask) => {
    if (raw) for (const ext of ['png', 'gif']) if (fs.existsSync(path.join(raw, `${name}.${ext}`))) { log(`${name}: reused`); return { bytes: fs.readFileSync(path.join(raw, `${name}.${ext}`)) }; }
    const p = await ask();
    cost += p.cost; asked++; log(`${name}: $${p.cost.toFixed(3)}`);
    if (raw) { fs.mkdirSync(raw, { recursive: true }); fs.writeFileSync(path.join(raw, `${name}.${kind(p.bytes)}`), p.bytes); }
    return p;
  };
  const moving = (count, ms, refs) => ({ model: ANIM, output_format: 'gif', frame_count: count, frame_duration_ms: ms, quality: process.env.ANIM_QUALITY || 'low', refs });
  const cutout = pic => { const f = frames(pic.bytes); return { ...f, frames: f.frames.map(px => Core.removeBackground(px, f.w, f.h, sub.tol ?? 140, f.w * f.h / 4000)) }; };

  const first = spec.base ? { bytes: spec.base } : await got(named('still', set.first), () => picture(Presets.prompt({ ...spec, styled: spec.refs.length > 0 }), sub.animated ? moving(sub.animated.frames, sub.animated.ms, spec.refs) : { refs: spec.refs }));
  let parts;
  if (!spec.cut) { // a tile: the whole picture, shrunk
    const p = frames(first.bytes), h = Math.max(1, Math.round(spec.size * p.h / p.w));
    parts = [{ ms: 100, frames: [Core.shrink(p.frames[0], p.w, p.h, spec.size, h)], w: spec.size, h, ax: 0, ay: h }];
  } else if (sub.animated) { // an effect: the first "picture" already is the animation
    const c = cutout(first), u = union(c);
    parts = [{ ms: sub.animated.ms, ...place(c, Math.max(u.w, u.h) / spec.size, true) }];
  } else {
    const still = { [set.first]: first };
    await pool(drawn.filter(d => d !== set.first).map(d => async () => { still[d] = await got(named('still', d), () => picture(Presets.turn(spec, d), { refs: [first] })); }), 4);
    const cut = Object.fromEntries(drawn.map(d => [d, cutout(still[d])])), b = Core.bounds(cut[set.first].frames[0], cut[set.first].w, cut[set.first].h), k = Math.max(b.w, b.h) / spec.size;
    const clips = await pool(spec.anims.flatMap(a => drawn.map(d => async () => {
      const c = cutout(await got(named(a.name, d), () => picture(Presets.animate(spec, a.about), moving(a.frames, a.ms, [still[d]]))));
      // the animation model draws at its own size: bring it back to the still's size by how much picture the subject covers
      return [named(a.name, d), place(c, k * Math.sqrt(middle(c.frames.map(area)) / (area(cut[d].frames[0]) || 1)) || k, sub.anchor === 'centre')];
    })), parallel);
    const placed = new Map(spec.anims.length ? clips : drawn.map(d => [named('idle', d), place(cut[d], k, sub.anchor === 'centre')]));
    parts = (spec.anims.length ? spec.anims : [{ name: 'idle', ms: 100 }]).flatMap(a => set.all.map(d =>
      ({ tag: spec.anims.length || spec.dirs > 1 ? named(a.name, d) : null, ms: a.ms, flip: d.includes('W'), ...placed.get(named(a.name, d.replace('W', 'E'))) })));
  }
  return { doc: build(parts, spec, spec.cut), cost, asked };
}

module.exports = { STILL, ANIM, png, unpng, picture, make };
