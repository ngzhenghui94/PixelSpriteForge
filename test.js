'use strict';
// Run: node test.js
const assert = require('node:assert/strict');
const Core = require('./core.js');

const pts = fn => { const out = []; fn((x, y) => out.push(`${x},${y}`)); return out; };

assert.equal(Core.hexToU32('#ff8000'), 0xff0080ff);
assert.equal(Core.u32ToHex(Core.hexToU32('#12ab9f')), '#12ab9f');

assert.deepEqual(pts(p => Core.line(0, 0, 3, 1, p)), ['0,0', '1,0', '2,1', '3,1']);
assert.deepEqual(pts(p => Core.line(2, 2, 2, 2, p)), ['2,2']);
assert.deepEqual([Core.constrain(0, 0, 9, 2, false), Core.constrain(0, 0, 1, -9, false), Core.constrain(0, 0, 5, -4, false), Core.constrain(2, 2, 0, 7, true)], [[9, 0], [0, -9], [5, -5], [-3, 7]]);
assert.equal(pts(p => Core.rect(3, 3, 0, 0, false, p)).length, 12);
assert.equal(pts(p => Core.rect(0, 0, 3, 3, true, p)).length, 16);

// 4x4 ellipse: corners cut, outline hollow, mirror-symmetric
const ring = pts(p => Core.ellipse(0, 0, 3, 3, false, p));
assert.equal(ring.length, 8);
assert.ok(!ring.includes('0,0') && !ring.includes('1,1'));
assert.ok(ring.every(s => { const [x, y] = s.split(',').map(Number); return ring.includes(`${3 - x},${y}`) && ring.includes(`${x},${3 - y}`); }));
assert.equal(pts(p => Core.ellipse(0, 0, 3, 3, true, p)).length, 12);

// flood fill stops at walls and does not wrap round row ends
const px = new Uint32Array(16);
for (let y = 0; y < 4; y++) px[y * 4 + 2] = 9;
Core.floodFill(px, 4, 0, 0, 5);
assert.deepEqual([...px.subarray(0, 4)], [5, 5, 9, 0]);
assert.equal(px.filter(c => c === 5).length, 8);

const grid = Uint32Array.from({ length: 6 }, (_, i) => i + 1); // 3 wide, 2 high
assert.deepEqual([...Core.flip(grid, 3, 2, true)], [3, 2, 1, 6, 5, 4]);
assert.deepEqual([...Core.flip(grid, 3, 2, false)], [4, 5, 6, 1, 2, 3]);
assert.deepEqual([...Core.resize(grid, 3, 2, 2, 3)], [1, 2, 4, 5, 0, 0]);
assert.deepEqual([...Core.crop(grid, 3, { x: 1, y: 0, w: 2, h: 2 })], [2, 3, 5, 6]);
const dst = new Uint32Array(4);
Core.blit(dst, 2, 2, Uint32Array.of(7, 0, 8, 9), 2, 2, 1, 0); // clipped on the right, zero skipped
assert.deepEqual([...dst], [0, 7, 0, 8]);

const sheet = Core.sheetLayout(5, 2, 8, 4);
assert.deepEqual([sheet.cols, sheet.rows, sheet.width, sheet.height], [2, 3, 16, 12]);
assert.deepEqual(sheet.frames[4], { x: 0, y: 8, w: 8, h: 4 });
assert.equal(Core.sheetLayout(5, 0, 8, 4).width, 40);

// GIF round trip through a minimal decoder; 100x100 noise fills the 4096-code table and forces a reset
function decodeGif(b) {
  let p = 13 + 768;
  const table = b.subarray(13, p), frames = [];
  while (b[p] !== 0x3b) {
    if (b[p] === 0x21) { p += 2; while (b[p]) p += b[p] + 1; p++; continue; }
    assert.equal(b[p], 0x2c);
    p += 10;
    const min = b[p++], data = [];
    while (b[p]) { for (let i = 1; i <= b[p]; i++) data.push(b[p + i]); p += b[p] + 1; }
    p++;
    const clear = 1 << min, eoi = clear + 1, out = [];
    let size, dict, prev, cur = 0, bits = 0, i = 0;
    const reset = () => { dict = Array.from({ length: eoi + 1 }, (_, k) => [k]); size = min + 1; prev = null; };
    reset();
    for (;;) {
      while (bits < size) { cur |= data[i++] << bits; bits += 8; }
      const code = cur & (1 << size) - 1;
      cur >>= size; bits -= size;
      if (code === clear) { reset(); continue; }
      if (code === eoi) break;
      const entry = code < dict.length ? dict[code] : [...prev, prev[0]];
      for (const v of entry) out.push(v);
      if (prev && dict.length < 4096) dict.push([...prev, entry[0]]);
      if (dict.length === 1 << size && size < 12) size++;
      prev = entry;
    }
    frames.push(out.map(k => k ? (0xff000000 | table[k * 3 + 2] << 16 | table[k * 3 + 1] << 8 | table[k * 3]) >>> 0 : 0));
  }
  return { w: b[6] | b[7] << 8, h: b[8] | b[9] << 8, frames };
}
let seed = 1;
const rand = n => (seed = seed * 1103515245 + 12345 >>> 0) % n;
const noise = () => Uint32Array.from({ length: 10000 }, () => rand(10) ? (0xff000000 | rand(200) * 0x010203) >>> 0 : 0);
const frames = [noise(), noise()];
const decoded = decodeGif(Core.gif(frames, 100, 100, [120, 120]));
assert.deepEqual([decoded.w, decoded.h, decoded.frames.length], [100, 100, 2]);
frames.forEach((f, i) => assert.deepEqual(decoded.frames[i], [...f]));
// more than 255 colours falls back to the colour cube instead of overflowing the palette
const many = Uint32Array.from({ length: 400 }, (_, i) => (0xff000000 | i * 0x030507) >>> 0);
assert.equal(decodeGif(Core.gif([many], 20, 20, [100])).frames[0].length, 400);
// each frame keeps its own delay, in hundredths of a second, never under 2
const delays = b => { const out = []; for (let i = 0; i < b.length - 5; i++) if (b[i] === 0x21 && b[i + 1] === 0xf9) out.push(b[i + 4] | b[i + 5] << 8); return out; };
assert.deepEqual(delays(Core.gif([new Uint32Array(1), new Uint32Array(1), new Uint32Array(1)], 1, 1, [250, 40, 10])), [25, 4, 2]);

// tags: play order per direction, and frames inserted or deleted keep tags on the right frames
assert.deepEqual([Core.tagFrames({ from: 2, to: 5, direction: 'forward' }), Core.tagFrames({ from: 2, to: 5, direction: 'reverse' }), Core.tagFrames({ from: 2, to: 5, direction: 'pingpong' }), Core.tagFrames({ from: 3, to: 3, direction: 'pingpong' })],
  [[2, 3, 4, 5], [5, 4, 3, 2], [2, 3, 4, 5, 4, 3], [3]]);
const walk = { name: 'walk', from: 2, to: 4, direction: 'forward' }, run = { name: 'run', from: 5, to: 6, direction: 'forward' };
const span = ts => ts.map(t => `${t.name}:${t.from}-${t.to}`);
assert.deepEqual(span(Core.tagsInsert([walk, run], 5)), ['walk:2-5', 'run:6-7']); // new frame after walk's last frame joins walk
assert.deepEqual(span(Core.tagsInsert([walk, run], 1)), ['walk:3-5', 'run:6-7']);
assert.deepEqual(span(Core.tagsRemove([walk, run], 2)), ['walk:2-3', 'run:4-5']);
assert.deepEqual(span(Core.tagsRemove([walk, { ...run, from: 5, to: 5 }], 5)), ['walk:2-4']); // a tag that loses its only frame goes
// old files only have fps; bad durations or tags are refused with a reason
assert.deepEqual(Core.timing({ fps: 4 }, 2), { durations: [250, 250], tags: [] });
assert.throws(() => Core.timing({ durations: [100] }, 2), /"durations" must list 2/);
assert.throws(() => Core.timing({ tags: [{ name: 'x', from: 1, to: 0 }] }, 2), /tag 1 needs/);
assert.throws(() => Core.timing({ tags: [{ name: 'x', from: 0, to: 1, direction: 'sideways' }] }, 2), /tag 1 "direction"/);

// layer flattening: opaque covers, hidden is skipped, half opacity over nothing keeps colour and halves alpha
const RED = 0xff0000ff, BLUE = 0xffff0000, on = { visible: true, opacity: 1 };
assert.deepEqual([...Core.composite([Uint32Array.of(RED, RED), Uint32Array.of(BLUE, 0)], [on, on], 2, 1)], [BLUE, RED]);
assert.deepEqual([...Core.composite([Uint32Array.of(RED), Uint32Array.of(BLUE)], [on, { visible: false, opacity: 1 }], 1, 1)], [RED]);
assert.deepEqual([...Core.composite([Uint32Array.of(RED)], [{ visible: true, opacity: 0.5 }], 1, 1)], [0x800000ff]);
assert.equal(Core.composite([Uint32Array.of(RED), Uint32Array.of(BLUE)], [on, { visible: true, opacity: 0.5 }], 1, 1)[0], 0xff800080);
assert.deepEqual([...Core.scale(Uint32Array.of(1, 2), 2, 1, 2)], [1, 1, 2, 2, 1, 1, 2, 2]);

// pixelate: a blurry 8x8 "AI picture" of a red square on white becomes a clean 2x2 sprite with no background
const WHITE = 0xffffffff, RED2 = 0xff1020e0, NEAR = 0xff1222e2;
const pic = Uint32Array.from({ length: 64 }, (_, i) => { const x = i % 8, y = i >> 3; return x >= 4 && y >= 4 ? (x === 4 ? NEAR : RED2) : WHITE; });
const cleared = Core.removeBackground(pic, 8, 8, 30);
assert.equal(cleared.filter(c => c === 0).length, 48);
assert.deepEqual([...Core.shrink(cleared, 8, 8, 2, 2)], [0, 0, 0, 0xff1121e1]); // the near-red pixels blend into one colour
assert.deepEqual([...Core.shrink(Uint32Array.of(RED2, RED2, 0, NEAR), 2, 2, 1, 1)], [0xff1121e1]); // a block that is mostly opaque keeps the average of its opaque pixels
// background trapped inside the subject (a 3x3 gap inside a red ring) goes only when asked for and big enough
const ringPic = Uint32Array.from({ length: 81 }, (_, i) => { const x = i % 9, y = i / 9 | 0, on = v => v >= 2 && v <= 6; return on(x) && on(y) && !(x > 2 && x < 6 && y > 2 && y < 6) ? RED : WHITE; });
assert.deepEqual([0, 5, 10].map(holes => Core.removeBackground(ringPic, 9, 9, 30, holes).filter(Boolean).length), [25, 16, 25]);
// quantize keeps transparency, never exceeds n colours, and keeps clearly different colours apart
const ramp = Uint32Array.from({ length: 300 }, (_, i) => i < 20 ? 0 : (0xff000000 | (i % 256) << 8 | (i * 7 % 256)) >>> 0);
const q = Core.quantize(ramp, 8);
assert.ok(new Set([...q].filter(Boolean)).size <= 8 && q.slice(0, 20).every(c => c === 0));
assert.deepEqual([...Core.quantize(Uint32Array.of(RED, BLUE, RED), 4)], [RED, BLUE, RED]);
// a fixed palette pulls every pixel to its nearest colour, and bounds finds the subject so the generator can crop to it
assert.deepEqual([...Core.remap(Uint32Array.of(0xff1010e0, 0, 0xffe01010), [RED, BLUE])], [RED, 0, BLUE]);
assert.deepEqual(Core.bounds(Uint32Array.of(0, 0, 0, 0, 0, RED, RED, 0, 0, 0, BLUE, 0), 4, 3), { x: 1, y: 1, w: 2, h: 2 });
assert.deepEqual(Core.bounds(new Uint32Array(6), 3, 2), { x: 0, y: 0, w: 3, h: 2 });
// editor transforms: a quarter turn and back, a canvas resize that keeps the drawing where asked, a sharp stretch, an outline
{
  const p = Uint32Array.of(1, 2, 3, 4, 5, 6), dot = new Uint32Array(9); // p is 3x2
  dot[4] = RED;
  assert.deepEqual([...Core.rotate(p, 3, 2, true)], [4, 1, 5, 2, 6, 3]);
  assert.deepEqual([...Core.rotate(Core.rotate(p, 3, 2, true), 2, 3, false)], [...p]);
  assert.deepEqual([...Core.resize(p, 3, 2, 5, 4, 1, 1)], [0, 0, 0, 0, 0, 0, 1, 2, 3, 0, 0, 4, 5, 6, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual([...Core.resize(p, 3, 2, 2, 1, -1, -1)], [5, 6]); // a negative offset crops
  assert.deepEqual([...Core.stretch(p, 3, 2, 6, 4)], [...Core.scale(p, 3, 2, 2)]);
  assert.deepEqual([...Core.stretch(Core.stretch(p, 3, 2, 6, 4), 6, 4, 3, 2)], [...p]);
  assert.deepEqual([...Core.outline(dot, 3, 3, BLUE)], [0, BLUE, 0, BLUE, RED, BLUE, 0, BLUE, 0]);
}
// wand, lasso and invert: selections that are not boxes carry a mask of the pixels they hold
{
  const R = RED, B = BLUE, px = Uint32Array.of(R, R, 0, R,  R, 0, 0, 0,  0, 0, B, R), bits = s => s && [s.x, s.y, s.w, s.h, [...s.mask].join('')]; // 4x3
  assert.deepEqual(bits(Core.wand(px, 4, 3, 0, 0, true)), [0, 0, 2, 2, '1110']); // the red patch in the corner, not the red pixels elsewhere
  assert.deepEqual(bits(Core.wand(px, 4, 3, 0, 0, false)), [0, 0, 4, 3, '110110000001']);
  assert.deepEqual(bits(Core.invert(Core.wand(px, 4, 3, 0, 0, false), 4, 3)), [0, 0, 4, 3, '001001111110']);
  assert.deepEqual(bits(Core.invert({ x: 1, y: 0, w: 3, h: 3 }, 4, 3)), [0, 0, 1, 3, '111']); // a box has no mask: all of it is selected
  assert.equal(Core.invert({ x: -5, y: -5, w: 20, h: 20 }, 4, 3), null);
  // a triangle drawn with three points: its outline and its inside, and nothing past the canvas edge
  assert.deepEqual(bits(Core.lasso([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 4 }], 5, 5)), [0, 0, 5, 5, '1111111110111001100010000']);
  assert.deepEqual(bits(Core.lasso([{ x: -9, y: -9 }, { x: 9, y: -9 }, { x: 9, y: 9 }, { x: -9, y: 9 }], 3, 2)), [0, 0, 3, 2, '111111']);
  assert.equal(Core.lasso([{ x: 1, y: 1 }, { x: 2, y: 2 }], 5, 5), null);
  // outlines: a box is one closed stroke; an L-shaped mask gets a stroke per straight stretch
  assert.equal(Core.edges({ x: 2, y: 1, w: 3, h: 2 }), 'M2 1h3v2h-3z');
  assert.equal(Core.edges({ x: 0, y: 0, w: 2, h: 2, mask: Uint8Array.of(1, 1, 1, 0) }), 'M0 0h2M1 1h1M0 2h1M0 0v2M1 1v1M2 0v1');
}
// pixel-perfect: only the elbow of an L comes out again, never a point on a straight or diagonal run
assert.deepEqual([Core.corner({ x: 0, y: 0 }, { x: 0, y: 1 }, 1, 1), Core.corner({ x: 0, y: 0 }, { x: 1, y: 0 }, 1, 1), Core.corner({ x: 0, y: 0 }, { x: 1, y: 1 }, 2, 2), Core.corner({ x: 0, y: 0 }, { x: 1, y: 0 }, 2, 0), Core.corner(undefined, { x: 0, y: 0 }, 1, 1)], [true, true, false, false, false]);
// shade tool: lighter is lighter and darker darker, see-through pixels keep their transparency, and nothing is drawn where nothing was
{
  const light = c => (c & 255) + (c >> 8 & 255) + (c >> 16 & 255), mid = Core.hexToU32('#3a6ea5');
  assert.ok(light(Core.shade(mid, 1)) > light(mid) && light(Core.shade(mid, -1)) < light(mid));
  assert.deepEqual([Core.shade(0, 1), Core.shade(0x80a56e3a, 1) >>> 24, Core.tone('#3a6ea5', 0)], [0, 0x80, '#3a6ea5']);
}
// palette files: Lospec .hex and GIMP .gpl lines are read, everything else and repeats are skipped
assert.deepEqual(Core.paletteText('GIMP Palette\nName: x\n#\n255 0 0 red\n  0 255   0\r\nff00ff\n#00FFff\n300 0 0\nzzzzzz\nff00ff\n'), ['#ff0000', '#00ff00', '#ff00ff', '#00ffff']);
assert.equal(Core.paletteText(Array.from({ length: 999 }, (_, i) => i.toString(16).padStart(6, '0')).join('\n')).length, Core.PALETTE_MAX);
// presets: palettes fit a project file, and every subject's starting choices exist
const Presets = require('./presets.js');
for (const [name, hexes] of Object.entries(Presets.palettes)) assert.ok(hexes.length <= 96 && new Set(hexes).size === hexes.length && hexes.every(c => /^#[0-9a-f]{6}$/.test(c)), name);
for (const [name, s] of Object.entries(Presets.subjects)) assert.ok(s.prompt.includes('{what}') && Presets.views[s.view] && [16, 24, 32, 48, 64, 96, 128].includes(s.size) && typeof s.cut === 'boolean' && s.example, name);

// project save -> load, and a size that does not match its pixels is refused
const proj = { w: 3, h: 2, durations: [70], tags: [{ name: 'idle', from: 0, to: 0, direction: 'pingpong' }], layers: [{ name: 'a', visible: true, opacity: 1 }], frames: [[grid]], palette: ['#000000'] };
const back = Core.parseProject(Core.serialize(proj));
assert.deepEqual([back.w, back.h, back.durations, back.tags, [...back.frames[0][0]], back.palette], [3, 2, [70], proj.tags, [...grid], ['#000000']]);
assert.throws(() => Core.parseProject(JSON.stringify({ ...JSON.parse(Core.serialize(proj)), w: 4 })), /not a Pixel Sprite Forge project/);

// forge.js end to end: text sprite in, every output out
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), zlib = require('node:zlib'), { spawnSync } = require('node:child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-test-')), at = name => path.join(dir, name);
const forge = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'forge.js'), ...args], { encoding: 'utf8' });
try {
  fs.writeFileSync(at('in.json'), JSON.stringify({ durations: [200, 100, 300], tags: [{ name: 'hop', from: 1, to: 2 }], palette: { '.': null, r: '#ff0000', b: '#0000ff' }, frames: [['r.', '.r'], ['bb', '..'], ['..', '.b']] }));
  const run = forge(at('in.json'), '--sheet', at('s.png'), '--data', at('s.json'), '--gif', at('s.gif'), '--project', at('s.psf.json'), '--cols', '2', '--scale', '2');
  assert.equal(run.status, 0, run.stderr);
  const file = fs.readFileSync(at('s.png')), stride = 8 * 4 + 1; // 2 cols x 2px x scale 2 = 8 wide, 2 rows = 8 high
  assert.deepEqual([file.readUInt32BE(16), file.readUInt32BE(20)], [8, 8]);
  const rows = zlib.inflateSync(file.subarray(41, 41 + file.readUInt32BE(33)));
  const pixel = (x, y) => rows.readUInt32LE(y * stride + 1 + x * 4);
  assert.deepEqual([pixel(0, 0), pixel(2, 0), pixel(3, 3), pixel(4, 0), pixel(4, 2), pixel(3, 7), pixel(0, 4)], [RED, 0, RED, BLUE, 0, BLUE, 0]);
  const data = JSON.parse(fs.readFileSync(at('s.json'), 'utf8'));
  assert.deepEqual([data.image, data.columns, data.rows, data.frames[2], data.tags], ['s.png', 2, 2, { x: 0, y: 4, w: 4, h: 4, duration: 300 }, [{ name: 'hop', from: 1, to: 2, direction: 'forward' }]]);
  const anim = decodeGif(fs.readFileSync(at('s.gif')));
  assert.deepEqual([anim.w, anim.frames.length, anim.frames[1][0], anim.frames[1][15]], [4, 3, BLUE, 0]);
  assert.deepEqual(delays(fs.readFileSync(at('s.gif'))), [20, 10, 30]);
  const saved = Core.parseProject(fs.readFileSync(at('s.psf.json'), 'utf8'));
  assert.deepEqual([saved.w, saved.frames.length, [...saved.frames[0][0]], saved.palette, saved.durations, saved.tags.length], [2, 3, [RED, 0, 0, RED], ['#ff0000', '#0000ff'], [200, 100, 300], 1]);
  // a saved project is accepted as input too, and mistakes come back as a pointed message with a failing exit code
  assert.equal(forge(at('s.psf.json'), '--sheet', at('again.png')).status, 0);
  assert.deepEqual(fs.readFileSync(at('again.png')).readUInt32BE(16), 6);
  // editor drawing -> text -> sheet gives the same pixels, and the input can come from stdin
  assert.equal(forge(at('s.psf.json'), '--text', at('t.json')).status, 0);
  const text = JSON.parse(fs.readFileSync(at('t.json'), 'utf8'));
  assert.deepEqual([text.frames[0], text.durations, text.tags[0].name], [['a.', '.a'], [200, 100, 300], 'hop']);
  const piped = spawnSync(process.execPath, [path.join(__dirname, 'forge.js'), '-', '--sheet', at('t.png')], { input: fs.readFileSync(at('t.json')), encoding: 'utf8' });
  assert.equal(piped.status, 0, piped.stderr);
  assert.deepEqual(fs.readFileSync(at('t.png')), fs.readFileSync(at('again.png')));
  fs.writeFileSync(at('bad.json'), JSON.stringify({ palette: { '.': null }, frames: [['.x']] }));
  const bad = forge(at('bad.json'), '--sheet', at('bad.png'));
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /frame 1 row 1 uses "x"/);
  fs.writeFileSync(at('badtag.json'), JSON.stringify({ palette: { '.': null }, frames: [['.']], tags: [{ name: 't', from: 0, to: 3 }] }));
  assert.match(forge(at('badtag.json'), '--sheet', at('bad.png')).stderr, /tag 1 needs/);
  assert.ok(!fs.existsSync(at('bad.png')));
} finally { fs.rmSync(dir, { recursive: true }); }

// reading pictures back: GIFs (the animation model sends those) and PNGs with every row filter
const gen = require('./gen.js');
{
  const a = Uint32Array.from({ length: 64 }, (_, i) => i % 5 ? (0xff0000ff + (i << 8)) >>> 0 : 0), b = Uint32Array.from({ length: 64 }, (_, i) => i % 3 ? 0xff00ff00 : 0);
  const g = Core.ungif(Core.gif([a, b, a], 8, 8, [120, 70, 30]));
  assert.deepEqual([g.w, g.h, g.delays, g.frames.map(f => [...f])], [8, 8, [120, 70, 30], [[...a], [...b], [...a]]]);
  assert.throws(() => Core.ungif(Uint8Array.of(1, 2, 3)), /not a GIF/);
  const noisy = Uint32Array.from({ length: 48 * 40 }, (_, i) => (0xff000000 | (i * 2654435761 >>> 8 & 0xffffff)) >>> 0); // more colours than fit a table: both sides must still agree on the size
  assert.equal(Core.ungif(Core.gif([noisy], 48, 40, [50])).frames[0].length, 48 * 40);

  const px = Uint32Array.from({ length: 6 * 5 }, (_, i) => (i % 7 ? 0xff000000 | i * 0x070b0d : i * 0x11000000) >>> 0), plain = gen.unpng(gen.png(px, 6, 5));
  assert.deepEqual([plain.w, plain.h, [...plain.px]], [6, 5, [...px]]);
  // the same picture stored with each of the five row filters, the way real encoders do
  const bytes = Buffer.from(px.buffer), stride = 24, rows = Buffer.alloc((stride + 1) * 5), paeth = (a, b, c) => { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
  for (let y = 0; y < 5; y++) {
    rows[y * 25] = y;
    for (let i = 0; i < stride; i++) {
      const v = bytes[y * stride + i], l = i >= 4 ? bytes[y * stride + i - 4] : 0, u = y ? bytes[(y - 1) * stride + i] : 0, ul = y && i >= 4 ? bytes[(y - 1) * stride + i - 4] : 0;
      rows[y * 25 + 1 + i] = v - [0, l, u, l + u >> 1, paeth(l, u, ul)][y];
    }
  }
  const whole = gen.png(px, 6, 5), idat = zlib.deflateSync(rows), chunk = Buffer.alloc(idat.length + 12);
  chunk.writeUInt32BE(idat.length); chunk.write('IDAT', 4, 'latin1'); idat.copy(chunk, 8);
  assert.deepEqual([...gen.unpng(Buffer.concat([whole.subarray(0, 33), chunk, whole.subarray(whole.length - 12)])).px], [...px]);
  assert.throws(() => gen.unpng(Buffer.from('not a picture at all, just some words to fill it')), /not a PNG/);
}
assert.deepEqual(Core.tagRows([{ from: 0, to: 1 }, { from: 2, to: 4 }], 5, 8, 6), { cols: 3, rows: 2, width: 24, height: 12, frames: [{ x: 0, y: 0, w: 8, h: 6 }, { x: 8, y: 0, w: 8, h: 6 }, { x: 0, y: 6, w: 8, h: 6 }, { x: 8, y: 6, w: 8, h: 6 }, { x: 16, y: 6, w: 8, h: 6 }] });
assert.equal(Core.tagRows([{ from: 1, to: 2 }], 3, 8, 6), null); // frame 0 is in no animation, so rows would lose it
assert.deepEqual(Core.parseProject(Core.serialize({ ...proj, anchor: { x: 1, y: 2 } })).anchor, { x: 1, y: 2 });
assert.equal(Core.parseProject(Core.serialize({ ...proj, anchor: { x: 9, y: 2 } })).anchor, undefined);

// draw.js: the kit sprite scripts draw with
const kit = require('./draw.js');
{
  const light = hex => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16), shades = kit.ramp('#3a5a8c', 5);
  assert.ok(shades.every((c, i) => /^#[0-9a-f]{6}$/.test(c) && (!i || light(c) > light(shades[i - 1]))) && shades[2] === '#3a5a8c', shades.join(' ')); // dark to light around the colour itself
  assert.equal(kit.mix('#000000', '#ffffff', 0.5), '#808080');
  const count = a => a.data.reduce((n, c) => n + (c !== 0), 0), hexAt = (a, x, y) => a.at(x, y) ? Core.u32ToHex(a.at(x, y)) : null;
  const sq = new kit.Art(8, 8).poly([[2, 2], [6, 2], [6, 6], [2, 6]], '#ff0000');
  assert.deepEqual([count(sq), hexAt(sq, 2, 2), hexAt(sq, 5, 5), hexAt(sq, 6, 6), hexAt(sq, 1, 2)], [16, '#ff0000', '#ff0000', null, null]);
  sq.bevel('#ffffff', '#000000');
  assert.deepEqual([hexAt(sq, 2, 2), hexAt(sq, 3, 3), hexAt(sq, 5, 5), hexAt(sq, 5, 2)], ['#ffffff', '#ff0000', '#000000', '#ff0000']); // lit corner, middle, shaded corner, and a corner that is both stays as it was
  sq.outline('#00ff00');
  assert.deepEqual([count(sq), hexAt(sq, 1, 3), hexAt(sq, 1, 1)], [32, '#00ff00', null]); // a ring of 16 around the 16, corners left open
  assert.deepEqual([hexAt(new kit.Art(4, 4, true).px(5, -1, '#ff0000'), 1, 3), count(new kit.Art(4, 4).px(5, -1, '#ff0000'))], ['#ff0000', 0]); // wrap brings it back in, otherwise it is dropped
  const st = new kit.Art(3, 2).stamp(['a.b', '.a.'], 0, 0, { a: '#ff0000', b: '#0000ff' });
  assert.deepEqual([[...st.data], [...st.flip().data], [...st.turn(180).data]], [[RED, 0, BLUE, 0, RED, 0], [BLUE, 0, RED, 0, RED, 0], [0, RED, 0, BLUE, 0, RED]]);
  assert.equal(count(new kit.Art(9, 9).ball(4, 4, 3, 3, ['#111111', '#888888', '#ffffff'])), 37); // a round blob, not a diamond or a square
  // a model: the nearer block hides the farther one whichever was added first, and turning it moves what is seen
  const scene = order => { const m = kit.model(), far = () => m.box(-3, 3, -6, -2, 0, 4, '#ff0000'), near = () => m.box(-3, 3, 0, 4, 0, 8, '#0000ff'); order ? (far(), near()) : (near(), far()); const a = new kit.Art(24, 24); m.draw(a, 12, 14, 0); return a; };
  assert.deepEqual([...scene(true).data], [...scene(false).data]);
  assert.ok(new Set(scene(true).data).size >= 4); // faces are shaded apart: two lids, a wall, and the empty background
  const m = kit.model().box(0, 8, -1, 1, 0, 2, '#ff0000'), east = new kit.Art(24, 24), south = new kit.Art(24, 24);
  m.draw(east, 12, 12, kit.DIRS.E); m.draw(south, 12, 12, kit.DIRS.S);
  assert.deepEqual([Core.bounds(east.data, 24, 24).w > Core.bounds(east.data, 24, 24).h, Core.bounds(south.data, 24, 24).w < Core.bounds(south.data, 24, 24).h], [true, true]);
  const d = kit.sprite({ w: 4, h: 4, name: 'dot', palette: 'PICO-8', anchor: [2, 3] }).frame(90, a => a.px(1, 1, '#fe0048')).anim('blink', 2, [50, 70], (a, t, i) => a.px(i, 0, '#ffffff')).doc();
  assert.deepEqual([d.w, d.durations, d.tags, d.anchor, Core.u32ToHex(d.frames[0][0][5]), d.palette.length], [4, [90, 50, 70], [{ name: 'blink', from: 1, to: 2, direction: 'forward' }], { x: 2, y: 3 }, '#ff004d', 16]); // snapped to the named palette
}

// the rest of the kit: the skeleton rig and its motions, tilesets that join, editing, palettes, the UI font
{
  const r = kit.rig({ height: 40, weapon: 'sword' }), low = pose => Math.min(...Object.values(r.bones(pose).J).map(v => v[2]));
  for (const name of ['idle', 'walk', 'run', 'death', 'kick', 'hurt']) { // standing, walking or lying down, the body rests on the ground (joints sit their radius above it)
    const m = kit.motion(name);
    for (let i = 0; i < m.frames; i++) if (!m.pose(i).lift) assert.ok(low(m.pose(i)) > 0 && low(m.pose(i)) < 2.5, `${name} frame ${i}`);
  }
  const lying = r.bones(kit.motion('death').pose(5)).J;
  assert.ok(lying.head[0] > lying.ankleR[0] + 20 && lying.head[2] < 6 && lying.root[2] < 6); // the death ends face down, head forward of the feet
  const m = kit.motion('a quick heavy overhead slash, 8 frames');
  assert.deepEqual([m.name, m.frames, m.ms.length, kit.motion('sneak').name, kit.motion('he dies').name], ['slash', 8, 8, 'walk', 'death']);
  assert.ok(kit.motion('slow slash').ms[0] > kit.motion('slash').ms[0] && kit.motion('fast walk').ms[0] < kit.motion('walk').ms[0]);
  assert.throws(() => kit.motion('juggle'), /no motion in "juggle"/);
  const sheet = r.sheet({ name: 'k', anims: ['idle', 'attack=slash'], dirs: 8 }).doc();
  assert.deepEqual([sheet.tags.length, sheet.tags[8].name, sheet.frames.length], [16, 'attack_E', 8 * 4 + 8 * 6]);
  assert.ok(sheet.frames.every(f => f[0].some(c => c)) && sheet.anchor.y < sheet.h); // nothing drawn outside the cell

  // guns: the arms are solved so both hands reach the gun, firing lights the muzzle, and a roster shares one cell
  const gunner = kit.rig({ height: 40, weapon: 'rifle', style: 'bold' }), aimed = gunner.bones(gunner.hold(kit.motion('shoot').pose(1)));
  assert.ok(Math.hypot(...aimed.J.handR.map((v, i) => v - aimed.J.chest[i])) < 9, 'hand near the chest, holding the stock'); // unsolved arms would hang at the sides
  const fired = (p, d = 'E') => { const a = new kit.Art(120, 120); gunner.draw(a, p, { dir: d, view: 'low', at: [50, 90] }); return gunner.effects(a, p, { dir: d, view: 'low', at: [50, 90] }); };
  const lit = a => [...a.data].filter(c => (c & 255) > 230 && (c >> 8 & 255) > 200 && (c >>> 24)).length; // near white or yellow
  assert.ok(lit(fired({ ...kit.motion('shoot').pose(1) })) > lit(fired(kit.motion('shoot').pose(0))), 'a muzzle flash on the firing frame');
  const [r1, r2] = kit.roster([[gunner, { name: 'a', anims: ['idle'], dirs: 2 }], [kit.rig({ height: 40, weapon: 'mg' }), { name: 'b', anims: ['attack=burst'], dirs: 2 }]]).map(s => s.doc());
  assert.deepEqual([r1.w, r1.h, r1.anchor], [r2.w, r2.h, r2.anchor]);
  // cleanup: a stray shade inside a flat area joins it; a strong contrast (an eye) stays
  const flat = new kit.Art(5, 5).rect(0, 0, 5, 5, '#808080').px(1, 1, '#868686').px(3, 3, '#101010').cleanup();
  assert.deepEqual([flat.at(1, 1), flat.at(3, 3)], [flat.at(0, 0), new kit.Art(1, 1).px(0, 0, '#101010').at(0, 0)]);

  // a tile edge whose two corners are the same terrain looks exactly like that terrain's plain tile, so every tile joins every other
  const ts = kit.tileset({ size: 16 }).doc(), col = (k, x) => Array.from({ length: 16 }, (_, y) => ts.frames[k][0][y * 16 + x]);
  for (let k = 0; k < 16; k++) {
    if (!(k & 5)) assert.deepEqual(col(k, 0), col(0, 0), `wang_${k} left edge`);
    if ((k & 5) === 5) assert.deepEqual(col(k, 0), col(15, 0), `wang_${k} left edge`);
    if (!(k & 10)) assert.deepEqual(col(k, 15), col(0, 15), `wang_${k} right edge`);
  }
  const t = new kit.Art(32, 32); kit.texture(t, 'stone'); // seamless: the field repeats, so the right edge continues into the left
  assert.ok(t.data.every(c => c) && new Set(t.data).size >= 3);

  const art = new kit.Art(8, 8).rect(0, 0, 8, 4, '#ff0000').rect(0, 4, 8, 4, '#0000ff'), before = [...art.data];
  assert.deepEqual([...art.rect(2, 1, 4, 6, null).inpaint([2, 1, 4, 6]).data], before); // a hole across a straight edge heals back exactly
  assert.deepEqual([...new kit.Art(3, 1).rect(0, 0, 3, 1, '#00ff00').patch([1, 0, 1, 1], l => l.px(1, 0, '#ff0000')).data].map(Core.u32ToHex), ['#00ff00', '#ff0000', '#00ff00']);
  const two = kit.sprite({ w: 2, h: 1, palette: ['#000000', '#ffffff'] }).frame(100, a => a.px(0, 0, '#202020').px(1, 0, '#f0f0f0')).doc();
  assert.deepEqual([...two.frames[0][0]].map(Core.u32ToHex), ['#000000', '#ffffff']);
  assert.deepEqual(kit.paletteOf(art, 4).sort(), ['#0000ff', '#ff0000']);

  assert.deepEqual([kit.textWidth('AB'), kit.textWidth('MI'), kit.text(new kit.Art(8, 8), 'I', 0, 0).data.filter(c => c).length], [9, 9, 9]); // proportional: A, B 4 wide, M 5, I 3
  { const seg = v => kit.bar(new kit.Art(52, 8), 0, 0, 52, 8, v, { segments: 4 }).data; assert.equal(seg(0.8)[3 * 52 + 40], seg(0)[3 * 52 + 40]); } // no lone pixel just past a divider
  const bar = v => kit.bar(new kit.Art(12, 5), 0, 0, 12, 5, v).data, full = bar(0.5), empty = bar(0);
  assert.equal(full.filter((c, i) => c !== empty[i]).length, 15); // half of the 10 inner columns, 3 rows deep
}

// The largest hats and longest reaches still need a complete outline, and every fall lands at the same anchor.
{
  const make = require('./sprites/examples/chunky.js'), { head, weapon } = Presets.scripts['Chunky battle unit'].options;
  for (const hat of head) for (const item of weapon) {
    const d = make(kit, { head: hat, weapon: item }).doc();
    assert.deepEqual(d.tags.map(t => t.name), ['idle', 'walk', 'attack', 'hurt', 'death']);
    const boxes = d.frames.map(([px]) => Core.bounds(px, d.w, d.h));
    for (const [i, b] of boxes.entries()) {
      assert.ok(b && b.x > 0 && b.y > 0 && b.x + b.w < d.w && b.y + b.h < d.h, `${hat} ${item} frame ${i} clipped`);
    }
    const bottom = b => b.y + b.h - 1;
    assert.equal(bottom(boxes[0]), d.anchor.y);
    assert.equal(bottom(boxes.at(-1)), d.anchor.y);
    assert.ok(boxes.at(-1).w > boxes.at(-1).h);
    const attack = d.tags.find(t => t.name === 'attack');
    assert.ok(boxes.slice(attack.from, attack.to + 1).some(b => b.x + b.w > boxes[0].x + boxes[0].w));
  }
}

// Optional gear can be removed without erasing a hand. Tall hats and long props fit even in motion.
for (const build of ['compact', 'classic']) {
  const make = require('./sprites/examples/hero.js');
  const equipped = make(kit, { build, crown: 'wizard', back: 'wings', weapon: 'spear' });
  const bare = make(kit, { build, crown: '', back: '', weapon: '', shield: '' });
  for (const [i, frame] of equipped.frames.entries()) {
    const b = Core.bounds(Core.composite(frame, equipped.layers, 64, 64), 64, 64);
    assert.ok(b.x > 0 && b.y > 0 && b.x + b.w < 64 && b.y + b.h < 64, `hero frame ${i} clipped`);
    for (const name of ['Back', 'Weapon', 'Shield', 'Headwear']) {
      const layer = equipped.layers.findIndex(l => l.name === name);
      assert.ok(frame[layer].some(Boolean) && !bare.frames[i][layer].some(Boolean), `${name} frame ${i}`);
    }
  }
  for (const name of ['Body', 'Head', 'Arms']) {
    const layer = equipped.layers.findIndex(l => l.name === name);
    assert.deepEqual(equipped.frames[0][layer], bare.frames[0][layer]);
  }
  const fx = bare.layers.findIndex(l => l.name === 'Effects'), cast = bare.tags.find(t => t.name === 'cast');
  assert.ok(bare.frames[cast.from + 2][fx].some(Boolean) && !bare.frames[0][fx].some(Boolean));
  assert.throws(() => make(kit, { crown: '__proto__' }), /Invalid crown/);
}
// every script the editor's Generate panel offers draws with its starting options, and with each other choice of its drop-downs
{
  const { script } = require('./forge.js');
  (async () => {
    for (const [label, s] of Object.entries(Presets.scripts)) {
      const first = Object.fromEntries(Object.entries(s.options).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
      const quick = { ...first, ...(Array.isArray(s.options.dirs) && { dirs: s.options.dirs.at(-1) }) }; // the other choices in one direction, to keep this fast
      const sets = [first, ...Object.entries(s.options).flatMap(([k, v]) => Array.isArray(v) ? v.slice(1).map(alt => ({ ...quick, [k]: alt })) : [])];
      for (const set of sets) assert.ok((await script(path.join(__dirname, s.file), set)).length, `${label} ${JSON.stringify(set)}`);
      assert.ok(s.about, label);
    }
  })().catch(err => { console.error(err); process.exitCode = 1; });
}
// zip: what the editor's "export everything" writes is a real archive that unzip can check and read back, folders and all
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psf-zip-')), file = path.join(dir, 'a.zip'), noise = Uint8Array.from({ length: 70000 }, (_, i) => i * 31 % 251);
  try {
    fs.writeFileSync(file, Core.zip([{ name: 'héllo.txt', data: new TextEncoder().encode('pixel') }, { name: 'gifs/big.bin', data: noise }]));
    assert.match(spawnSync('unzip', ['-t', file], { encoding: 'utf8' }).stdout, /No errors detected/);
    assert.equal(spawnSync('unzip', ['-p', file, 'h*llo.txt'], { encoding: 'utf8' }).stdout, 'pixel');
    assert.deepEqual([...spawnSync('unzip', ['-p', file, 'gifs/big.bin']).stdout], [...noise]);
  } finally { fs.rmSync(dir, { recursive: true }); }
}
// forge.js with sprite scripts: one script, several sprites, a folder per sprite, then a pack to sell
const made = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-test-')), in2 = name => path.join(made, name);
try {
  fs.writeFileSync(in2('two.js'), `module.exports = ({ sprite }) => [
    sprite({ w: 6, h: 4, name: 'walker', anchor: [3, 4] }).anim('idle', 1, 100, a => a.rect(2, 0, 2, 4, '#ff0000')).anim('walk', 3, 80, (a, t, i) => a.rect(1 + i, 0, 2, 4, '#0000ff')),
    sprite({ w: 4, h: 4, name: 'bad name/..', cols: 2 }).frame(100, a => a.px(0, 0, '#ff0000')).frame(100, a => a.px(1, 1, '#ff0000')).frame(100, a => a.px(2, 2, '#ff0000'))];`);
  const run = forge(in2('two.js'), '--out', in2('pack'));
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(fs.readdirSync(in2('pack')).sort(), ['bad_name', 'walker']); // a sprite's name cannot climb out of the folder
  assert.deepEqual(fs.readdirSync(in2('pack/walker')).sort(), ['gifs', 'strips', 'walker-preview.png', 'walker.gif', 'walker.json', 'walker.png', 'walker.psf.json']);
  assert.deepEqual([fs.readdirSync(in2('pack/walker/strips')), fs.readdirSync(in2('pack/walker/gifs'))], [['walker_walk.png'], ['walker_walk.gif']]);
  const info = JSON.parse(fs.readFileSync(in2('pack/walker/walker.json'), 'utf8')), sheet = gen.unpng(fs.readFileSync(in2('pack/walker/walker.png')));
  assert.deepEqual([info.columns, info.rows, info.anchor, info.frames[1], info.tags.map(t => t.name), sheet.w, sheet.h], [3, 2, { x: 3, y: 4 }, { x: 0, y: 4, w: 6, h: 4, duration: 80 }, ['idle', 'walk'], 18, 8]); // one row per animation
  assert.deepEqual([sheet.px[2], sheet.px[4 * 18 + 1], sheet.px[4 * 18 + 6 + 2]], [RED, BLUE, BLUE]);
  assert.deepEqual([gen.unpng(fs.readFileSync(in2('pack/walker/strips/walker_walk.png'))).w, Core.ungif(fs.readFileSync(in2('pack/walker/gifs/walker_walk.gif'))).frames.length], [18, 3]);
  assert.deepEqual([gen.unpng(fs.readFileSync(in2('pack/bad_name/bad_name.png'))).w, gen.unpng(fs.readFileSync(in2('pack/bad_name/bad_name.png'))).h], [8, 8]); // cols: 2
  assert.match(forge(in2('two.js'), '--sheet', in2('x.png')).stderr, /this input holds 2/);
  assert.equal(forge(in2('two.js'), '--sprite', 'walker', '--look', in2('look.png'), '--tags', 'walk', '--scale', '2').status, 0);
  assert.deepEqual([gen.unpng(fs.readFileSync(in2('look.png'))).w, gen.unpng(fs.readFileSync(in2('look.png'))).h], [36, 8]); // the three walk frames, twice the size
  assert.match(forge(in2('two.js'), '--sprite', 'nobody', '--look', in2('look.png')).stderr, /no sprite named "nobody"; this input holds: walker, bad_name/);
  fs.writeFileSync(in2('junk.js'), 'module.exports = () => 42;');
  assert.match(forge(in2('junk.js'), '--out', in2('junk')).stderr, /must export a function that returns a sprite/);
  fs.writeFileSync(in2('huge.js'), 'module.exports = ({ sprite }) => sprite({ w: 9999, h: 4 }).frame(100, () => {});');
  assert.match(forge(in2('huge.js'), '--out', in2('junk')).stderr, /not a Pixel Sprite Forge project/);

  fs.writeFileSync(in2('pack/LICENSE.txt'), 'my own terms');
  const packed = forge('--pack', in2('pack'), '--title', 'Test Kit', '--author', 'Somebody');
  assert.equal(packed.status, 0, packed.stderr);
  const readme = fs.readFileSync(in2('pack/README.txt'), 'utf8'), cover = gen.unpng(fs.readFileSync(in2('pack/cover.png')));
  assert.match(readme, /^Test Kit\n=+\n\n2 pixel art sprites by Somebody\.[^]*walker +6x4 px, 4 frames: idle \(1\), walk \(3\)/);
  assert.deepEqual([cover.w, cover.h, new Set(cover.px).has(RED), fs.readFileSync(in2('pack/LICENSE.txt'), 'utf8')], [630, 500, true, 'my own terms']); // sprites are on the cover, and a licence already there is kept
  const listing = spawnSync('unzip', ['-Z1', in2('pack/test_kit.zip')], { encoding: 'utf8' }).stdout.split('\n');
  assert.ok(listing.includes('walker/walker.png') && listing.includes('README.txt') && listing.includes('LICENSE.txt') && !listing.some(f => /\.psf\.json$|\.zip$|cover\.png/.test(f)), listing.join(' '));
  assert.match(forge('--pack', in2('junk')).stderr, /no sprites in|ENOENT/);
  const opts = forge(path.join(__dirname, 'sprites/examples/rigged.js'), '--set', 'dirs=4', '--set', 'anims=idle,attack=fast thrust', '--set', 'weapon=spear', '--data', in2('rig.json'));
  assert.equal(opts.status, 0, opts.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(in2('rig.json'), 'utf8')).tags.map(t => t.name), ['idle_S', 'idle_E', 'idle_N', 'idle_W', 'attack_S', 'attack_E', 'attack_N', 'attack_W']);
  assert.match(forge(in2('two.js'), '--set', 'oops', '--out', in2('junk')).stderr, /--set wants key=value/);
  // every example script still draws
  for (const f of fs.readdirSync(path.join(__dirname, 'sprites/examples'))) assert.equal(forge(path.join(__dirname, 'sprites/examples', f), '--out', in2('examples')).status, 0, f);
  assert.ok(fs.readdirSync(in2('examples')).length >= 11);
} finally { fs.rmSync(made, { recursive: true }); }

// server.js: serves only the app's own files, and only its own page may spend the key (a fake OpenRouter stands in for the real one)
const http = require('node:http'), { spawn } = require('node:child_process'), { once } = require('node:events');
(async () => {
  const seen = [];
  const fake = http.createServer((req, res) => {
    let body = '';
    req.on('data', c => { body += c; }).on('end', () => { seen.push({ auth: req.headers.authorization, body: JSON.parse(body) }); res.end(JSON.stringify({ data: [{ b64_json: 'AAAA', media_type: 'image/png' }], usage: { cost: 0.01 } })); });
  }).listen(0, '127.0.0.1');
  await once(fake, 'listening');
  const child = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, PORT: '0', OPENROUTER_API_KEY: 'test-key', IMAGE_MODEL: 'test/model', OPENROUTER_URL: `http://127.0.0.1:${fake.address().port}` }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    const [line] = await once(child.stdout, 'data'), base = String(line).match(/http:\/\/[\d.:]+/)[0];
    const post = (body, origin = base) => fetch(base + '/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) });
    assert.match(await (await fetch(base)).text(), /<title>Pixel Sprite Forge/);
    assert.equal((await fetch(base + '/presets.js')).status, 200);
    assert.equal((await fetch(base + '/server.js')).status, 404);
    assert.equal((await fetch(base + '/sprites/sword-master/sheet.json')).status, 404);
    const ok = await post({ prompt: 'a red potion', count: 2 });
    assert.deepEqual([ok.status, await ok.json()], [200, { images: ['data:image/png;base64,AAAA', 'data:image/png;base64,AAAA'], cost: 0.02 }]);
    assert.deepEqual([seen.length, seen[0].auth, seen[0].body.prompt, seen[0].body.model], [2, 'Bearer test-key', 'a red potion', 'test/model']); // one request per picture
    assert.equal((await post({ prompt: 'x', count: 1 }, 'http://evil.example')).status, 403);
    assert.equal((await post({ prompt: 'x', count: 9 })).status, 400);
    assert.equal((await post({ prompt: '', count: 1 })).status, 400);
    const renamed = await new Promise(done => http.get(base, { headers: { Host: 'evil.example' } }, done)); // a site that points its own name at this computer
    assert.equal(renamed.statusCode, 403);
    renamed.resume();
    assert.equal(seen.length, 2); // refused requests never reach OpenRouter
    // the free generator: only scripts listed in presets.js run, only for this page, and what comes back opens as a project
    const draw = (body, origin = base) => fetch(base + '/api/script', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) });
    const slime = await draw({ file: 'sprites/examples/slime.js', set: { name: 'blob', gel: '#ff0000' } }), made = (await slime.json()).sprites.map(Core.parseProject);
    assert.deepEqual([slime.status, made.length, made[0].name, made[0].tags.map(t => t.name)], [200, 1, 'blob', ['idle', 'walk', 'attack', 'hurt', 'death']]);
    assert.equal((await draw({ file: 'sprites/examples/slime.js', set: {} }, 'http://evil.example')).status, 403);
    assert.equal((await draw({ file: 'server.js', set: {} })).status, 400);
    assert.equal((await draw({ file: '../../etc/passwd', set: {} })).status, 400);
    assert.equal((await draw({ file: 'sprites/examples/slime.js', set: { gel: { toString: 1 } } })).status, 400);
    assert.equal((await draw({ file: 'sprites/examples/slime.js', set: { palette: '/etc/hosts' } })).status, 400); // an option presets.js does not list
    assert.match((await (await draw({ file: 'sprites/dwarf.js', set: { scheme: 'nope' } })).json()).error, /no scheme "nope"/); // a script's own complaint reaches the page
  } finally { child.kill(); fake.close(); fake.closeAllConnections(); }
  // forge.js --make: stills, turns and animations come from the models, west is east mirrored, and a second run reuses the pictures
  const asked = [], blob = shift => { // a red block with a blue nose on its right, on white: lopsided, so a mirrored frame can be told apart
    const a = new kit.Art(64, 64).rect(0, 0, 64, 64, '#ffffff').rect(20 + shift, 20, 16, 30, '#ff0000').rect(36 + shift, 24, 6, 6, '#0000ff');
    return a.data;
  };
  const models = http.createServer((req, res) => {
    let body = '';
    req.on('data', c => { body += c; }).on('end', () => {
      const b = JSON.parse(body), moving = b.output_format === 'gif';
      asked.push({ model: b.model, refs: (b.input_references || []).length, frames: b.frame_count, prompt: b.prompt });
      res.end(JSON.stringify({ data: [{ b64_json: Buffer.from(moving ? Core.gif([blob(0), blob(4), blob(8)], 64, 64, [100, 100, 100]) : gen.png(blob(0), 64, 64)).toString('base64'), media_type: moving ? 'image/gif' : 'image/png' }], usage: { cost: moving ? 0.05 : 0.02 } }));
    });
  }).listen(0, '127.0.0.1');
  await once(models, 'listening');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-test-'));
  try {
    const env = { ...process.env, OPENROUTER_API_KEY: 'test-key', IMAGE_MODEL: 'test/still', ANIM_MODEL: 'test/anim', OPENROUTER_URL: `http://127.0.0.1:${models.address().port}` };
    const make = (...args) => new Promise(done => { const c = spawn(process.execPath, [path.join(__dirname, 'forge.js'), '--make', 'a red robot', '--preset', 'Top-down hero', '--name', 'robot', '--out', out, ...args], { env }); let text = ''; c.stdout.on('data', d => { text += d; }); c.stderr.on('data', d => { text += d; }); c.on('close', code => done({ code, text })); });
    const first = await make('--dirs', '4', '--anim', 'walk', '--size', '16', '--palette', '0');
    assert.equal(first.code, 0, first.text);
    assert.match(first.text, /asked the models for 6 picture\(s\), \$0\.210/); // 3 stills at 2 cents, 3 animations at 5
    assert.deepEqual(asked.map(a => [a.model, a.refs, a.frames]).sort(), [['test/anim', 1, 6], ['test/anim', 1, 6], ['test/anim', 1, 6], ['test/still', 0, undefined], ['test/still', 1, undefined], ['test/still', 1, undefined]].sort());
    assert.ok(asked.some(a => /a red robot.*facing the bottom of the picture/.test(a.prompt)) && asked.some(a => /turned so that it is facing the right edge/.test(a.prompt)) && asked.some(a => /Animate the exact pixel art sprite.*walk cycle/.test(a.prompt)));
    const doc = Core.parseProject(fs.readFileSync(path.join(out, 'robot/robot.psf.json'), 'utf8')), tag = name => doc.tags.find(t => t.name === name);
    assert.deepEqual([doc.tags.map(t => t.name), doc.frames.length, doc.durations[0]], [['walk_S', 'walk_E', 'walk_N', 'walk_W'], 12, 110]);
    assert.deepEqual([...doc.frames[tag('walk_W').from][0]], [...Core.flip(doc.frames[tag('walk_E').from][0], doc.w, doc.h, true)]); // west is east mirrored
    const b0 = Core.bounds(doc.frames[0][0], doc.w, doc.h), b2 = Core.bounds(doc.frames[2][0], doc.w, doc.h);
    assert.deepEqual([b0.h, b2.x - b0.x, doc.anchor.y, new Set(doc.frames[0][0]).has(0xffffffff)], [16, 4, 16, false]); // the still's size, the walk's movement kept (8 picture pixels = 4 sprite pixels), feet on the anchor, white background gone
    assert.deepEqual(fs.readdirSync(path.join(out, 'robot/raw')).sort(), ['still_E.png', 'still_N.png', 'still_S.png', 'walk_E.gif', 'walk_N.gif', 'walk_S.gif']);
    const again = await make('--dirs', '4', '--anim', 'walk', '--size', '16', '--palette', '0');
    assert.match(again.text, /asked the models for 0 picture\(s\)/);
    assert.equal(asked.length, 6);
    assert.match((await make('--anim', 'fly')).text, /animation "fly" must be one of/);
    assert.match((await make('--preset', 'Tile', '--dirs', '4')).text, /cannot have directions or animations/);
    assert.equal(asked.length, 6); // a bad request is refused before anything is paid for
  } finally { models.close(); models.closeAllConnections(); fs.rmSync(out, { recursive: true }); }
  console.log('core + draw + forge + models + server ok');
})();
