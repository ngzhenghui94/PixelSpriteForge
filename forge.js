#!/usr/bin/env node
'use strict';
// Command-line door for scripts and agents: a sprite goes in (as a project, as text, or as a script that draws it), game-ready files come out. No browser needed.
// shortcut: uses zlib.crc32, so it needs Node 20.15+ / 22.2+; add a CRC table if older Node must run it.
const fs = require('node:fs'), path = require('node:path'), { parseArgs } = require('node:util'), { execFileSync } = require('node:child_process');
const Core = require('./core.js'), { png } = require('./gen.js');

const USAGE = `Usage:
  node forge.js <input> [outputs] [options]       turn sprites into files
  node forge.js --pack DIR [--title "Name"]       wrap a folder made with --out into something to sell: README, licence, cover picture, zip

Input (one):
  script.js         a sprite script: a program that draws one or more sprites with draw.js. See sprites/ for examples.
                    It exports a function that gets the drawing kit and returns a sprite or a list of sprites.
  sprite.psf.json   a project saved by the editor
  sprite.json       a text sprite (see below); - reads a project or text sprite from stdin
  --make "words"    let the image models draw it instead. Costs money and needs OPENROUTER_API_KEY. See "Image models" below.

Outputs (at least one):
  --out DIR         everything, in one folder per sprite: DIR/<name>/
                      <name>.png          sprite sheet, one row per animation
                      <name>.json         where each frame sits, how long it shows, the animations ("tags") and the anchor point
                      <name>.gif          all frames, enlarged, to look at
                      <name>-preview.png  the sheet enlarged on a grey background, to check by eye
                      <name>.psf.json     project file, opens in Pixel Sprite Forge for touching up by hand
                      strips/, gifs/      one PNG strip and one GIF per animation
  --sheet out.png          all frames in one PNG            (this and the outputs below need exactly one sprite)
  --data out.json          frame positions, durations and tags, the same shape the editor exports
  --gif out.gif            looping animated GIF
  --project out.psf.json   project file to open and keep editing in Pixel Sprite Forge
  --text out.json          the text sprite format below, layers flattened and unscaled,
                           so a drawing made in the editor can be read and edited as text
  --look out.png           animations enlarged on a grey background, one row each, to check a drawing by eye.
                           --tags idle,walk_S picks which, in that order (walk alone takes every direction of it)
Options:
  --cols N                 frames per row for --sheet and --look (default 0 = one row; --look: the longest animation)
  --scale N                enlarge each pixel N times for --sheet, --gif and --look (default 1; --look: as large as fits)
  --sprite NAME            use only this sprite of a script that draws several
  --set key=value          an option for a script (repeatable), e.g. --set dirs=4 --set anims="idle,walk"; numbers and true/false are read as such
  --title, --author, --note   for --pack: the pack's name, who made it, and one line on how it was made

A text sprite is one string per pixel row, one character per pixel, each character named in "palette" (null = transparent):
  {
    "durations": [150, 100],
    "tags": [{ "name": "bounce", "from": 0, "to": 1, "direction": "pingpong" }],
    "palette": { ".": null, "k": "#000000", "r": "#e03c3c" },
    "frames": [
      ["..kk..", ".krrk.", ".krrk.", "..kk.."],
      ["......", "..kk..", ".krrk.", "..kk.."]
    ]
  }
"durations" (milliseconds per frame) and "tags" are optional; "fps": N sets every frame instead.
Tag frame numbers count from 0; "direction" is forward (default), reverse or pingpong.
Every frame must be the same size, at most ${Core.MAX}x${Core.MAX}. Existing output files are overwritten.

Image models (only with --make):
  --preset NAME     what it is: Character, Battler, Creature, "Top-down hero", "RTS soldier", "RTS vehicle", "RTS building", Effect, Item, Prop, Building, Portrait, Tile
  --size N          longest side of the subject in pixels (default: the preset's)
  --dirs 1|4|8      directions it faces. West-facing ones are the east-facing ones mirrored.
  --anim NAME       an animation, once per animation: idle, walk, run, attack, cast, hurt, death, move, fire,
                    or your own as name="what happens". Each costs about 5 cents per direction; a still or a turn about 2.5.
  --palette P       a number of colours (default 32, 0 keeps all) or DB16, DB32, PICO-8, EDG32, ARNE16, AAP-64, "Game Boy", NES
  --view, --shading, --outline, --style "extra words", --name NAME
  --ref FILE        a picture whose art style the new sprite should match (repeatable)
  --raw DIR         where the model's pictures are kept (default with --out: DIR/<name>/raw). Pictures found there are reused,
                    so a second run only pays for what is missing: delete a bad picture and run again to redo just that one.
  --parallel N      animations asked for at once (default 2; use 1 when the key has a low spending limit)`;

const fail = message => { throw new Error(message); };
const safe = s => String(s).replace(/[^\w.-]+/g, '_').replace(/^[_.]+|[_.]+$/g, '') || 'sprite'; // sprite names become folder and file names

function fromText(d) { // untrusted input: name the exact frame and row that is wrong so the caller can fix it
  if (!Array.isArray(d.frames) || !d.frames.length || d.frames.length > 1024) fail('"frames" must be a list of 1 to 1024 frames');
  const colours = new Map(Object.entries(d.palette).map(([ch, hex]) => {
    if ([...ch].length !== 1) fail(`palette key "${ch}" must be a single character`);
    if (hex !== null && !/^#[0-9a-f]{6}$/i.test(hex)) fail(`palette colour for "${ch}" must be null or look like "#e03c3c"`);
    return [ch, hex === null ? 0 : Core.hexToU32(hex)];
  }));
  const first = d.frames[0], h = Array.isArray(first) ? first.length : 0, w = h ? [...String(first[0])].length : 0;
  if (h < 1 || h > Core.MAX || w < 1 || w > Core.MAX) fail(`frames must be lists of row strings, 1 to ${Core.MAX} pixels on each side`);
  const frames = d.frames.map((rows, f) => {
    if (!Array.isArray(rows) || rows.length !== h) fail(`frame ${f + 1} must have ${h} rows like frame 1`);
    const px = new Uint32Array(w * h);
    rows.forEach((row, y) => {
      const chars = [...String(row)];
      if (chars.length !== w) fail(`frame ${f + 1} row ${y + 1} is ${chars.length} wide, expected ${w}`);
      chars.forEach((ch, x) => { if (!colours.has(ch)) fail(`frame ${f + 1} row ${y + 1} uses "${ch}", which is not in the palette`); px[y * w + x] = colours.get(ch); });
    });
    return [px];
  });
  const palette = [...new Set(Object.values(d.palette).filter(Boolean).map(hex => hex.toLowerCase()))].slice(0, 96);
  return { name: 'sprite', w, h, ...Core.timing(d, frames.length), layers: [{ name: 'Layer 1', visible: true, opacity: 1 }], frames, palette };
}

const CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#@%&*+=~^:;!?$';
function toText(doc, frames) {
  const chars = new Map([[0, '.']]), palette = { '.': null };
  const rows = frames.map(px => Array.from({ length: doc.h }, (_, y) => Array.from({ length: doc.w }, (_, x) => {
    const c = px[y * doc.w + x], key = c >>> 24 < 128 ? 0 : (c | 0xff000000) >>> 0; // text sprites have no partial transparency
    if (!chars.has(key)) {
      if (chars.size > CHARS.length) fail(`--text can name at most ${CHARS.length} colours and this sprite has more`);
      chars.set(key, CHARS[chars.size - 1]); palette[chars.get(key)] = Core.u32ToHex(key);
    }
    return chars.get(key);
  }).join('')));
  return JSON.stringify({ durations: doc.durations, tags: doc.tags, palette, frames: rows }, null, 2);
}

const flatten = doc => doc.frames.map(f => Core.composite(f, doc.layers, doc.w, doc.h));
function sheetPng(frames, s, w, h, n = 1, back = 0) { // frames laid out by s, each pixel n times bigger, on a background colour (0 = see-through)
  const out = new Uint32Array(s.width * n * s.height * n).fill(back);
  s.frames.forEach((r, i) => Core.blit(out, s.width * n, s.height * n, Core.scale(frames[i], w, h, n), w * n, h * n, r.x * n, r.y * n));
  return png(out, s.width * n, s.height * n);
}
const fit = (side, into) => Math.max(1, Math.min(8, Math.floor(into / side))); // how much to enlarge something so it is easy to look at

function writeSet(doc, root) { // everything a game or a store page needs for one sprite, in its own folder
  const name = safe(doc.name), dir = path.join(root, name), frames = flatten(doc), n = frames.length, { w, h } = doc, big = fit(Math.max(w, h), 192);
  const rows = doc.tags.some(t => t.to > t.from) && Core.tagRows(doc.tags, n, w, h); // one row per animation when the animations cover the frames in order
  const s = doc.cols ? Core.sheetLayout(n, doc.cols, w, h) : rows || Core.sheetLayout(n, n > 8 ? Math.ceil(Math.sqrt(n)) : 0, w, h);
  const put = (file, data) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), data); };
  put(`${name}.png`, sheetPng(frames, s, w, h));
  put(`${name}.json`, JSON.stringify(Core.sheetData(doc, s, `${name}.png`), null, 2));
  put(`${name}-preview.png`, sheetPng(frames, s, w, h, fit(s.width, 1600), 0xff493d3a));
  put(`${name}.psf.json`, Core.serialize({ ...doc, name }));
  if (n > 1) put(`${name}.gif`, Core.gif(frames.map(f => Core.scale(f, w, h, big)), w * big, h * big, doc.durations));
  for (const t of doc.tags) if (t.to > t.from) {
    const seq = Core.tagFrames(t), tag = safe(t.name);
    put(`strips/${name}_${tag}.png`, sheetPng(seq.map(i => frames[i]), Core.sheetLayout(seq.length, 0, w, h), w, h));
    put(`gifs/${name}_${tag}.gif`, Core.gif(seq.map(i => Core.scale(frames[i], w, h, big)), w * big, h * big, seq.map(i => doc.durations[i])));
  }
  return `${dir}: ${n} frame(s) of ${w}x${h}px${doc.tags.length ? `, animations: ${doc.tags.map(t => `${t.name} (${t.to - t.from + 1})`).join(', ')}` : ''}`;
}

function pack(o) { // a folder of sprites made with --out becomes something to put on a store page
  const root = o.pack, title = o.title || path.basename(path.resolve(root)), zip = `${safe(title).toLowerCase()}.zip`;
  const names = fs.readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory() && fs.existsSync(path.join(root, e.name, `${e.name}.psf.json`))).map(e => e.name).sort();
  if (!names.length) fail(`no sprites in ${root}. Make them first: node forge.js <input> --out ${root}`);
  const docs = names.map(n => Core.parseProject(fs.readFileSync(path.join(root, n, `${n}.psf.json`), 'utf8')));

  // cover: the first frame of every sprite, cropped to what it shows, as large as fits. 630x500 is the cover size itch.io asks for
  const CW = 630, CH = 500, cover = new Uint32Array(CW * CH).fill(0xff2d2523), cols = Math.ceil(Math.sqrt(docs.length * CW / CH)), cell = [CW / cols, CH / Math.ceil(docs.length / cols)];
  docs.forEach((d, i) => {
    // the fullest frame of the first animation: the first frame of an explosion is only a spark
    const first = d.tags[0] ? Core.tagFrames(d.tags[0]) : [0], filled = px => px.reduce((n, c) => n + (c >>> 24 >= 128), 0);
    const flat = first.map(f => Core.composite(d.frames[f], d.layers, d.w, d.h)).reduce((a, b) => filled(b) > filled(a) ? b : a), b = Core.bounds(flat, d.w, d.h), n = Math.max(1, Math.floor(0.8 * Math.min(cell[0] / b.w, cell[1] / b.h)));
    Core.blit(cover, CW, CH, Core.scale(Core.crop(flat, d.w, b), b.w, b.h, n), b.w * n, b.h * n, Math.round((i % cols + 0.5) * cell[0] - b.w * n / 2), Math.round((Math.floor(i / cols) + 0.5) * cell[1] - b.h * n / 2));
  });
  fs.writeFileSync(path.join(root, 'cover.png'), png(cover, CW, CH));

  const pad = Math.max(...names.map(n => n.length)) + 2, FACING = /_(N|NE|E|SE|S|SW|W|NW)$/;
  const anims = d => { // "walk (4), attack (3), each in 8 directions" rather than every direction spelled out
    const each = new Map(d.tags.map(t => [t.name.replace(FACING, ''), t.to - t.from + 1])), ways = new Set(d.tags.map(t => FACING.exec(t.name)?.[1]).filter(Boolean)).size;
    return each.size ? `: ${[...each].map(([name, n]) => `${name} (${n})`).join(', ')}${ways > 1 ? `, each in ${ways} directions` : ''}` : '';
  };
  fs.writeFileSync(path.join(root, 'README.txt'), [title, '='.repeat(title.length), '',
    `${docs.length} pixel art sprite${docs.length > 1 ? 's' : ''}${o.author ? ` by ${o.author}` : ''}.`, '',
    'EACH SPRITE HAS ITS OWN FOLDER', '  <name>.png          sprite sheet: one row per animation, every frame the same size',
    '  <name>.json         where each frame sits in the sheet, how long it shows (ms), and the animations ("tags", frames counted from 0)',
    '  <name>.gif          all frames enlarged, to look at', '  <name>-preview.png  the sheet enlarged', '  strips/             one PNG strip per animation', '  gifs/               one GIF per animation', '',
    'THE ANCHOR', '  "anchor" in the JSON is the point of a frame that stays put from frame to frame: the feet of a character,', '  the middle of a vehicle or an effect. Put that point on the object\'s position in your game.',
    '  Tags ending in a compass letter (walk_N, walk_SE, ...) are the same animation facing that way; S faces the viewer.', '',
    'SPRITES', ...docs.map((d, i) => `  ${names[i].padEnd(pad)}${d.w}x${d.h} px, ${d.frames.length} frame${d.frames.length > 1 ? 's' : ''}${anims(d)}`), '',
    'LICENCE', '  See LICENSE.txt.', '', 'HOW THESE WERE MADE', `  ${o.note || 'Drawn with Pixel Sprite Forge, with the help of AI.'}`, ''].join('\n'));
  // the seller may have written their own licence: keep it
  if (!fs.existsSync(path.join(root, 'LICENSE.txt'))) fs.writeFileSync(path.join(root, 'LICENSE.txt'), [`${title}: licence`, '',
    'You may use these sprites in your own games and other projects, free or commercial, and change them to fit.',
    'You may not resell or share the sprites themselves, changed or not, as a sprite pack or as part of one, or say that you made them.', 'Credit is welcome but not required.', ''].join('\n'));
  fs.rmSync(path.join(root, zip), { force: true }); // zip adds to an archive that is already there, which would keep sprites that have since been removed
  try { execFileSync('zip', ['-r', '-q', '-X', zip, '.', '-x', '*.zip', '*/raw/*', '*.psf.json', 'cover.png', '*.DS_Store'], { cwd: root }); } catch (err) { fail(`could not make the zip (is the "zip" program installed?): ${err.message}`); }
  console.log(`${docs.length} sprite(s) packed in ${root}: README.txt, LICENSE.txt, cover.png (630x500) and ${zip} (${Math.ceil(fs.statSync(path.join(root, zip)).size / 1024)} KB)`);
}

const options = list => Object.fromEntries((list || []).map(kv => { // --set key=value, for scripts that take options
  const i = kv.indexOf('='); if (i < 1) fail(`--set wants key=value, got "${kv}"`);
  const v = kv.slice(i + 1); let parsed = v; try { parsed = JSON.parse(v); } catch {} // 4, true and [..] become what they look like; anything else stays text
  return [kv.slice(0, i), parsed];
}));
async function script(input, set) { // a sprite script (also run by server.js for the editor). It is a program and runs with your rights, so only run scripts you trust
  const made = require(path.resolve(input)), out = [typeof made === 'function' ? await made(require('./draw.js'), set) : made].flat();
  if (!out.length || !out.every(s => s && (typeof s.doc === 'function' || Array.isArray(s.frames)))) fail(`${input} must export a function that returns a sprite, or a list of sprites, made with the kit's sprite()`);
  // through the project format and back: the same checks a project file gets, so a script mistake is caught here and not in a game
  return out.map(s => { const d = typeof s.doc === 'function' ? s.doc() : s; return { ...Core.parseProject(Core.serialize(d)), name: safe(d.name), cols: Number.isInteger(d.cols) && d.cols > 0 ? d.cols : 0 }; });
}
async function load(o, input) { // every sprite the input holds, as checked documents
  if (o.make !== undefined) {
    const num = v => v === undefined ? undefined : Number(v), name = safe(o.name || o.make.slice(0, 40));
    const { doc, cost, asked } = await require('./gen.js').make({ what: o.make, subject: o.preset, size: num(o.size), dirs: num(o.dirs), anims: o.anim, palette: /^\d+$/.test(o.palette ?? '') ? Number(o.palette) : o.palette,
      view: o.view, shading: o.shading, outline: o.outline, style: o.style, name, refs: (o.ref || []).map(f => ({ bytes: fs.readFileSync(f) })) },
    { raw: o.raw ?? (o.out && path.join(o.out, name, 'raw')), parallel: num(o.parallel) || 2, log: line => console.error(`  ${line}`) });
    console.log(`asked the models for ${asked} picture(s), $${cost.toFixed(3)}`);
    return [doc];
  }
  if (/\.[cm]?js$/.test(input)) return script(input, options(o.set));
  const text = fs.readFileSync(input === '-' ? 0 : input, 'utf8'), raw = JSON.parse(text);
  return [raw && typeof raw.palette === 'object' && raw.palette && !Array.isArray(raw.palette) ? fromText(raw) : Core.parseProject(text)];
}

async function main() {
  const str = { type: 'string' }, many = { type: 'string', multiple: true };
  const { values: o, positionals } = parseArgs({ allowPositionals: true, options: { sheet: str, data: str, gif: str, project: str, text: str, out: str, cols: { ...str, default: '0' }, scale: str, help: { type: 'boolean', short: 'h' },
    look: str, tags: str, sprite: str, pack: str, title: str, author: str, note: str, make: str, preset: { ...str, default: 'Character' }, size: str, dirs: str, anim: many, palette: str, view: str, shading: str, outline: str, style: str, name: str, ref: many, raw: str, parallel: str, set: many } });
  if (o.help) return console.log(USAGE);
  if (o.pack) return pack(o);
  const singles = ['sheet', 'data', 'gif', 'project', 'text', 'look'].map(k => o[k]).filter(Boolean);
  if (positionals.length !== (o.make === undefined ? 1 : 0) || !(singles.length || o.out)) fail('give one input (a file, or --make "words") and at least one output\n\n' + USAGE);
  const cols = Number(o.cols), n = Number(o.scale ?? 1);
  if (!Number.isInteger(cols) || cols < 0) fail('--cols must be a whole number, 0 or more');
  if (!Number.isInteger(n) || n < 1) fail('--scale must be a whole number, 1 or more');

  const all = await load(o, positionals[0]), docs = o.sprite ? all.filter(d => d.name === o.sprite) : all;
  if (!docs.length) fail(`no sprite named "${o.sprite}"; this input holds: ${all.map(d => d.name).join(', ')}`);
  if (o.out) for (const doc of docs) console.log(writeSet(doc, o.out));
  if (!singles.length) return;
  if (docs.length !== 1) fail(`--sheet, --data, --gif, --project, --text and --look need one sprite, and this input holds ${docs.length} (${docs.map(d => d.name).join(', ')}). Pick one with --sprite, or use --out for all of them`);
  const doc = docs[0], W = doc.w * n, H = doc.h * n, s = Core.sheetLayout(doc.frames.length, cols, doc.w, doc.h);
  if (Math.max(W, H) > 4096) fail(`--scale ${n} makes each frame ${W}x${H}; keep frames at 4096 or less per side`);
  if (o.sheet && Math.max(s.width, s.height) * n > 16384) fail(`the sheet would be ${s.width * n}x${s.height * n}; keep each side at 16384 or less with --cols or a lower --scale`);
  const flat = flatten(doc), big = { ...s, width: s.width * n, height: s.height * n, frames: s.frames.map(r => ({ x: r.x * n, y: r.y * n, w: W, h: H })) };
  if (o.sheet) fs.writeFileSync(o.sheet, sheetPng(flat, s, doc.w, doc.h, n));
  if (o.data) fs.writeFileSync(o.data, JSON.stringify(Core.sheetData(doc, big, o.sheet ? path.basename(o.sheet) : null), null, 2));
  if (o.gif) fs.writeFileSync(o.gif, Core.gif(flat.map(px => Core.scale(px, doc.w, doc.h, n)), W, H, doc.durations));
  if (o.project) fs.writeFileSync(o.project, Core.serialize(doc));
  if (o.text) fs.writeFileSync(o.text, toText(doc, flat));
  let looked = '';
  if (o.look) { // one row per animation, in the order asked for; without --tags every animation, or plain rows of 8 when the sprite has none
    const want = o.tags ? o.tags.split(',') : null, rank = t => want ? Math.min(...[t.name, t.name.replace(/_[NESW]{1,2}$/, '')].map(k => want.indexOf(k)).filter(k => k >= 0)) : 0;
    const tags = (want ? doc.tags.filter(t => rank(t) < Infinity) : doc.tags.some(t => t.to > t.from) && Core.tagRows(doc.tags, flat.length, 1, 1) ? doc.tags : []).slice().sort((p, q) => rank(p) - rank(q));
    if (want && !tags.length) fail(`--tags matched nothing; this sprite has: ${doc.tags.map(t => t.name).join(', ') || 'no animations'}`);
    const per = cols || (tags.length ? Math.max(...tags.map(t => Core.tagFrames(t).length)) : Math.min(flat.length, 8));
    // each animation starts a new row, so a short one leaves the rest of its row empty
    const cells = tags.length ? tags.flatMap(t => { const f = Core.tagFrames(t); return [...f, ...Array((per - f.length % per) % per).fill(-1)]; }) : flat.map((_, i) => i);
    const l = Core.sheetLayout(cells.length, per, doc.w, doc.h), k = o.scale ? n : fit(l.width, 1600);
    fs.writeFileSync(o.look, sheetPng(cells.map(i => i < 0 ? new Uint32Array(doc.w * doc.h) : flat[i]), l, doc.w, doc.h, k, 0xff6a6058));
    looked = `; look: ${tags.length ? `${tags.map(t => t.name).join(', ')}, one row each` : `${flat.length} frame(s)`}, ${k}x = ${l.width * k}x${l.height * k}px`;
  }
  console.log(`${doc.name}: ${flat.length} frame(s) of ${doc.w}x${doc.h}px, ${doc.tags.length} tag(s)${o.sheet ? `; sheet ${s.cols}x${s.rows} = ${big.width}x${big.height}px` : ''}${looked}; wrote ${singles.join(', ')}`);
}

if (require.main === module) main().catch(err => { console.error(`forge: ${err.message}`); process.exitCode = 1; });
else module.exports = { script };
