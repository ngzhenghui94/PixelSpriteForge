'use strict';
// Pixel Sprite Forge UI. Pixel maths lives in core.js.
// Rule that keeps undo cheap: a cel (one layer of one frame) is never edited in place once it is in the
// document, edits swap in a new array. Undo snapshots can then share every cel that did not change.
const $ = id => document.getElementById(id);
const el = (tag, props) => Object.assign(document.createElement(tag), props);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MAX = Core.MAX, KEY = 'pixel-sprite-forge';
const PALETTE = ['#000000', '#ffffff', '#8b8b8b', '#c9c9c9', '#7a1f2b', '#e03c3c', '#f08a2c', '#f7d44a', '#3fa34d', '#9bdc5a', '#2aa7c9', '#3454c4', '#7b3fa8', '#f29ac0', '#8a5a3c', '#e8d5a8'];
const TOOLS = [['pencil', '✏️', 'B'], ['eraser', '🧽', 'E'], ['fill', '🪣', 'G'], ['line', '╱', 'L', 'hold Shift to snap to 45°'], ['rect', '▭', 'R', 'hold Shift for a square'], ['ellipse', '◯', 'O', 'hold Shift for a circle'], ['picker', '💧', 'I'], ['select', '⬚', 'M', 'drag inside the box to move it'], ['move', '✥', 'V', 'moves the selection, or the whole layer']];

const view = $('view'), vctx = view.getContext('2d'), stage = $('stage'), dlg = $('dlg');
const tmp = document.createElement('canvas'), tctx = tmp.getContext('2d');
const colors = [Core.hexToU32('#000000'), Core.hexToU32('#ffffff')], undo = [], redo = [];
let doc, fi = 0, li = 0, tool = 'pencil', zoom = 12, sel = null, floating = null, clip = null, drag = null, timer = 0, playing = false, fitted = 0, saveTimer = 0;
let range = null, playTag = -1, cell = null; // shift-clicked frame range {a, b}; tag chosen in Loop (-1 = all frames); timeline cell being drawn on

const makeDoc = (w, h) => ({ name: 'sprite', w, h, layers: [{ name: 'Layer 1', visible: true, opacity: 1 }], frames: [[new Uint32Array(w * h)]], durations: [100], tags: [], palette: PALETTE.slice() });
const blank = () => new Uint32Array(doc.w * doc.h);
const cur = () => doc.frames[fi][li];
const setCur = px => (doc.frames[fi][li] = px);
const selFrames = () => { const n = doc.frames.length - 1, a = range ? Math.min(n, range.a) : fi, b = range ? Math.min(n, range.b) : fi; return [Math.min(a, b), Math.max(a, b)]; };
const loopFrames = () => doc.tags[playTag] ? Core.tagFrames(doc.tags[playTag]) : doc.frames.map((_, i) => i);

// ---- history ----
const snap = () => ({ doc: { ...doc, layers: doc.layers.map(l => ({ ...l })), frames: doc.frames.map(f => f.slice()), durations: doc.durations.slice(), tags: doc.tags.map(t => ({ ...t })), palette: doc.palette.slice() }, fi, li });
function commit(s = snap()) { undo.push(s); if (undo.length > 100) undo.shift(); redo.length = 0; }
function edit(fn) { const s = snap(); if (fn() === false) return; commit(s); refresh(); } // fn returns false when it had nothing to do
function restore(from, to) {
  if (!from.length) return;
  const { w, h } = doc;
  to.push(snap()); ({ doc, fi, li } = from.pop()); setSel(null); range = null;
  if (doc.w !== w || doc.h !== h) acts.fit(); else refresh(); // a different canvas size needs a new zoom
}
function load(d) { if (doc) commit(); doc = d; fi = li = 0; range = null; playTag = -1; setSel(null); acts.fit(); } // undoable, so New/Open cannot lose work

// ---- drawing to canvases ----
function stamp(ctx, cel, alpha) {
  if (tmp.width !== doc.w || tmp.height !== doc.h) { tmp.width = doc.w; tmp.height = doc.h; }
  tctx.putImageData(new ImageData(new Uint8ClampedArray(cel.buffer), doc.w, doc.h), 0, 0);
  ctx.globalAlpha = alpha; ctx.drawImage(tmp, 0, 0); ctx.globalAlpha = 1;
}
function paint(ctx, f, alpha = 1) { doc.layers.forEach((l, i) => l.visible && stamp(ctx, doc.frames[f][i], l.opacity * alpha)); }
function frameCanvas(f, scale = 1) {
  const c = el('canvas', { width: doc.w * scale, height: doc.h * scale }), ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false; ctx.scale(scale, scale); paint(ctx, f);
  return c;
}
function drawPreview(f) {
  const c = $('preview'), ctx = c.getContext('2d');
  if (c.width !== doc.w || c.height !== doc.h) { c.width = doc.w; c.height = doc.h; }
  ctx.clearRect(0, 0, doc.w, doc.h); paint(ctx, f);
}
function render() { // cheap repaint, called on every pointer move
  if (view.width !== doc.w || view.height !== doc.h) { view.width = doc.w; view.height = doc.h; }
  vctx.clearRect(0, 0, doc.w, doc.h);
  if ($('onion').checked && fi > 0) paint(vctx, fi - 1, 0.3);
  paint(vctx, fi);
  if (cell) { cell.clearRect(0, 0, doc.w, doc.h); stamp(cell, cur(), 1); }
  if (!playing) drawPreview(fi);
  stage.style.width = doc.w * zoom + 'px'; stage.style.height = doc.h * zoom + 'px';
  $('grid').hidden = !$('showGrid').checked || zoom < 6;
  $('grid').style.backgroundSize = `${zoom}px ${zoom}px`;
  $('selbox').hidden = !sel;
  if (sel) Object.assign($('selbox').style, { left: sel.x * zoom + 'px', top: sel.y * zoom + 'px', width: sel.w * zoom + 'px', height: sel.h * zoom + 'px' });
}
function refresh() { // full UI rebuild, called after every finished edit
  timeline();
  $('palette').replaceChildren(...doc.palette.map((hex, i) => {
    const b = el('button', { title: `${hex}: click = primary, right-click = secondary, Alt-click = remove`, ariaLabel: `Colour ${hex}` });
    b.style.background = hex;
    b.onclick = e => e.altKey ? edit(() => { doc.palette.splice(i, 1); }) : setColor(0, Core.hexToU32(hex));
    b.oncontextmenu = e => { e.preventDefault(); setColor(1, Core.hexToU32(hex)); };
    return b;
  }));
  $('opacity').value = doc.layers[li].opacity;
  $('duration').value = doc.durations[fi];
  if (playTag >= doc.tags.length) playTag = -1;
  $('loop').replaceChildren(el('option', { value: -1, textContent: 'All frames' }), ...doc.tags.map((t, i) => el('option', { value: i, textContent: `${t.name} (${t.direction})` })));
  $('loop').value = playTag;
  $('editTag').disabled = playTag < 0;
  $('name').value = doc.name;
  $('info').textContent = `${doc.w}×${doc.h}px · frame ${fi + 1}/${doc.frames.length} (${doc.durations[fi]} ms) · ${doc.layers[li].name} · zoom ${Math.round(zoom * 100)}%`;
  render();
  autosave();
}
// Aseprite-style timeline: tag bars on top, then frame numbers with durations, then one row per layer (top layer first).
// shortcut: repaints every cel thumbnail on each refresh; cache canvases per cel (cels are never edited in place) if long animations get slow
function timeline() {
  const n = doc.frames.length, [a, b] = selFrames(), parts = [], lanes = [];
  const at = (node, row, col) => { node.style.gridRow = row; node.style.gridColumn = col; parts.push(node); return node; };
  $('timeline').style.gridTemplateColumns = `minmax(110px, max-content) repeat(${n}, 36px)`;
  [...doc.tags.keys()].sort((x, y) => doc.tags[x].from - doc.tags[y].from).forEach(i => {
    const t = doc.tags[i];
    let lane = lanes.findIndex(end => end < t.from); // overlapping tags stack on separate rows
    if (lane < 0) lane = lanes.length;
    lanes[lane] = t.to;
    const bar = at(el('button', { className: 'tag' + (i === playTag ? ' on' : ''), textContent: t.name, title: `${t.name}: frames ${t.from + 1}–${t.to + 1}, ${t.direction}. Click to select and loop it, double-click to edit` }), lane + 1, `${t.from + 2} / ${t.to + 3}`);
    bar.onclick = () => { playTag = i; range = { a: t.from, b: t.to }; fi = t.from; refresh(); };
    bar.ondblclick = () => { playTag = i; acts.editTag(); };
  });
  const head = lanes.length + 1;
  at(el('span', { className: 'corner', textContent: 'frame · ms' }), head, 1);
  doc.durations.forEach((ms, i) => {
    const h = at(el('button', { className: 'fhead' + (i === fi ? ' on' : i >= a && i <= b ? ' in' : ''), title: `Frame ${i + 1}, ${ms} ms. Shift-click to select a range`, ariaLabel: `Frame ${i + 1}, ${ms} milliseconds` }), head, i + 2);
    h.append(el('b', { textContent: i + 1 }), el('small', { textContent: ms }));
    h.onclick = e => { range = e.shiftKey ? { a: range ? range.a : fi, b: i } : null; fi = i; refresh(); };
  });
  cell = null;
  for (let l = doc.layers.length - 1, row = head + 1; l >= 0; l--, row++) {
    const layer = doc.layers[l], label = at(el('div', { className: 'lname' + (l === li ? ' on' : '') }), row, 1);
    const eye = el('input', { type: 'checkbox', checked: layer.visible, title: 'Visible', ariaLabel: `Show ${layer.name}` }), name = el('button', { textContent: layer.name, title: layer.name });
    eye.onchange = () => { layer.visible = eye.checked; refresh(); };
    name.onclick = () => { li = l; refresh(); };
    label.append(eye, name);
    doc.frames.forEach((f, i) => {
      const here = i === fi && l === li, c = el('canvas', { width: doc.w, height: doc.h }), ctx = c.getContext('2d');
      const btn = at(el('button', { className: 'cel' + (here ? ' on' : i === fi || l === li ? ' cross' : ''), ariaLabel: `Frame ${i + 1}, ${layer.name}` }), row, i + 2);
      btn.append(c); stamp(ctx, f[l], 1);
      btn.onclick = () => { fi = i; li = l; range = null; refresh(); };
      if (here) cell = ctx;
    });
  }
  $('timeline').replaceChildren(...parts);
}
function setColor(i, c) { colors[i] = c; $('color' + i).value = Core.u32ToHex(c); }
function setTool(t) { tool = t; for (const b of $('tools').children) b.setAttribute('aria-pressed', b.dataset.do === t); }
function setSel(r) { sel = r; floating = null; }

// ---- selection: copy, paste, move ----
function region() { // the selection clipped to the canvas, or the whole canvas
  if (!sel) return { x: 0, y: 0, w: doc.w, h: doc.h };
  const x = Math.max(0, sel.x), y = Math.max(0, sel.y);
  return { x, y, w: Math.max(0, Math.min(doc.w, sel.x + sel.w) - x), h: Math.max(0, Math.min(doc.h, sel.y + sel.h) - y) };
}
const wipe = (px, r) => { for (let y = r.y; y < r.y + r.h; y++) px.fill(0, y * doc.w + r.x, y * doc.w + r.x + r.w); };
// Moved or pasted pixels float above `base` so repeated moves do not eat what is underneath.
// The float is stale as soon as anything else replaces the cel, which the identity check catches.
function lift() {
  if (floating && floating.cel === cur()) return;
  const r = region(), base = cur().slice(), buf = Core.crop(base, doc.w, r);
  wipe(base, r);
  floating = { base, buf, ...r, cel: cur() };
}
function place() {
  const px = floating.base.slice();
  Core.blit(px, doc.w, doc.h, floating.buf, floating.w, floating.h, floating.x, floating.y);
  floating.cel = setCur(px);
  if (sel) sel = { x: floating.x, y: floating.y, w: floating.w, h: floating.h };
}

// ---- pointer tools ----
function pos(e) { // pixel under the pointer, allowed a little outside so shapes can be dragged past the edge
  const r = view.getBoundingClientRect();
  return { x: clamp(Math.floor((e.clientX - r.left) / zoom), -doc.w, 2 * doc.w), y: clamp(Math.floor((e.clientY - r.top) / zoom), -doc.h, 2 * doc.h) };
}
const brushSize = () => clamp(Math.round(+$('size').value) || 1, 1, 16);
function hover(p) { // outline the pixels the next click would touch
  const s = ['select', 'move'].includes(tool) ? 0 : ['fill', 'picker'].includes(tool) ? 1 : brushSize(), o = s >> 1;
  $('cursor').hidden = !s;
  Object.assign($('cursor').style, { left: (p.x - o) * zoom + 'px', top: (p.y - o) * zoom + 'px', width: s * zoom + 'px', height: s * zoom + 'px' });
  $('coords').textContent = `· x ${p.x}, y ${p.y}`;
}
function plotter(px, color) {
  const mx = $('mirrorX').checked, my = $('mirrorY').checked, s = brushSize(), o = s >> 1, { w, h } = doc;
  const put = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = color; };
  const one = (x, y) => { put(x, y); if (mx) put(w - 1 - x, y); if (my) put(x, h - 1 - y); if (mx && my) put(w - 1 - x, h - 1 - y); };
  return (x, y) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) one(x - o + i, y - o + j); };
}
stage.addEventListener('pointerdown', e => {
  if (e.button !== 0 && e.button !== 2) return;
  const p = pos(e), t = tool, side = e.button ? 1 : 0, inside = p.x >= 0 && p.y >= 0 && p.x < doc.w && p.y < doc.h;
  if (t === 'picker') {
    for (let l = doc.layers.length - 1; inside && l >= 0; l--) {
      const c = doc.frames[fi][l][p.y * doc.w + p.x];
      if (doc.layers[l].visible && c >>> 24) { setColor(side, (c | 0xff000000) >>> 0); break; }
    }
    return;
  }
  if (t === 'fill') {
    if (inside) edit(() => { const px = cur().slice(); Core.floodFill(px, doc.w, p.x, p.y, colors[side]); setCur(px); });
    return;
  }
  stage.setPointerCapture(e.pointerId);
  if (t === 'move' || (t === 'select' && sel && p.x >= sel.x && p.y >= sel.y && p.x < sel.x + sel.w && p.y < sel.y + sel.h)) {
    let ox, oy, moved = false;
    drag = q => {
      if (!moved) { commit(); lift(); ({ x: ox, y: oy } = floating); moved = true; }
      floating.x = ox + q.x - p.x; floating.y = oy + q.y - p.y; place();
    };
  } else if (t === 'select') {
    setSel(null); // a plain click deselects
    drag = q => {
      const x = Math.max(0, Math.min(p.x, q.x)), y = Math.max(0, Math.min(p.y, q.y));
      const w = Math.min(doc.w - 1, Math.max(p.x, q.x)) - x + 1, h = Math.min(doc.h - 1, Math.max(p.y, q.y)) - y + 1;
      setSel(w > 0 && h > 0 ? { x, y, w, h } : null);
    };
  } else {
    commit();
    const base = cur(), px = setCur(base.slice()), plot = plotter(px, t === 'eraser' ? 0 : colors[side]);
    let last = p;
    drag = t === 'pencil' || t === 'eraser'
      ? q => { Core.line(last.x, last.y, q.x, q.y, plot); last = q; }
      : (q, shift) => {
        const [x, y] = shift ? Core.constrain(p.x, p.y, q.x, q.y, t !== 'line') : [q.x, q.y];
        px.set(base); t === 'line' ? Core.line(p.x, p.y, x, y, plot) : Core[t](p.x, p.y, x, y, $('filled').checked, plot);
      };
    drag(p);
  }
  render();
});
stage.addEventListener('pointermove', e => { const p = pos(e); hover(p); if (drag) { drag(p, e.shiftKey); render(); } });
stage.addEventListener('pointerleave', () => { $('cursor').hidden = true; $('coords').textContent = ''; });
for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, () => { if (drag) { drag = null; refresh(); } });
stage.addEventListener('contextmenu', e => e.preventDefault());

// ---- edits (undoable) ----
const swap = (a, i, j) => { [a[i], a[j]] = [a[j], a[i]]; };
// a new frame after the current one copies its duration and joins its tag
const grow = () => { doc.durations.splice(fi + 1, 0, doc.durations[fi]); doc.tags = Core.tagsInsert(doc.tags, fi + 1); fi++; range = null; };
const tagFrom = v => ({ name: v.name.slice(0, 40) || 'Tag', from: Math.min(v.from, v.to) - 1, to: Math.max(v.from, v.to) - 1, direction: Core.DIRS[v.dir] });
const ops = {
  addFrame() { doc.frames.splice(fi + 1, 0, doc.layers.map(blank)); grow(); },
  dupFrame() { doc.frames.splice(fi + 1, 0, doc.frames[fi].slice()); grow(); },
  delFrame() {
    if (doc.frames.length < 2) return false;
    const before = doc.tags.length;
    doc.frames.splice(fi, 1); doc.durations.splice(fi, 1); doc.tags = Core.tagsRemove(doc.tags, fi);
    if (doc.tags.length !== before) playTag = -1;
    fi = Math.min(fi, doc.frames.length - 1);
  },
  frameLeft() { if (!fi) return false; swap(doc.frames, fi, fi - 1); swap(doc.durations, fi, fi - 1); fi--; },
  frameRight() { if (fi > doc.frames.length - 2) return false; swap(doc.frames, fi, fi + 1); swap(doc.durations, fi, fi + 1); fi++; },
  addLayer() { doc.layers.splice(++li, 0, { name: `Layer ${doc.layers.length + 1}`, visible: true, opacity: 1 }); doc.frames.forEach(f => f.splice(li, 0, blank())); },
  dupLayer() { doc.layers.splice(li + 1, 0, { ...doc.layers[li], name: doc.layers[li].name + ' copy' }); doc.frames.forEach(f => f.splice(li + 1, 0, f[li])); li++; },
  delLayer() { if (doc.layers.length < 2) return false; doc.layers.splice(li, 1); doc.frames.forEach(f => f.splice(li, 1)); li = Math.max(0, li - 1); },
  layerUp() { if (li > doc.layers.length - 2) return false; swap(doc.layers, li, li + 1); doc.frames.forEach(f => swap(f, li, li + 1)); li++; },
  layerDown() { if (!li) return false; swap(doc.layers, li, li - 1); doc.frames.forEach(f => swap(f, li, li - 1)); li--; },
  mergeDown() {
    if (!li) return false;
    // shortcut: merged through a canvas, exact for opaque pixels but see-through ones can shift by 1/255; blend by hand if that ever shows
    doc.frames.forEach(f => {
      const ctx = el('canvas', { width: doc.w, height: doc.h }).getContext('2d');
      for (const i of [li - 1, li]) stamp(ctx, f[i], doc.layers[i].opacity);
      f.splice(li - 1, 2, new Uint32Array(ctx.getImageData(0, 0, doc.w, doc.h).data.buffer));
    });
    doc.layers.splice(li--, 1); doc.layers[li].opacity = 1;
  },
  renameLayer() { const n = prompt('Layer name', doc.layers[li].name); if (!n) return false; doc.layers[li].name = n.slice(0, 40); },
  flipH() { setCur(Core.flip(cur(), doc.w, doc.h, true)); },
  flipV() { setCur(Core.flip(cur(), doc.w, doc.h, false)); },
  erase() { const px = cur().slice(); wipe(px, region()); setCur(px); },
  cut() { acts.copy(); ops.erase(); },
  paste() {
    if (!clip) return false;
    const { x, y } = region();
    floating = { base: cur(), ...clip, x, y }; sel = { x, y, w: clip.w, h: clip.h };
    place(); setTool('select');
  },
  addColor() { const hex = Core.u32ToHex(colors[0]); if (doc.palette.includes(hex)) return false; doc.palette.push(hex); },
};

// ---- everything else ----
// fields: { key: [label, default, min, max] }. A boolean default makes a checkbox, a string a text box,
// and a list of options in place of min a drop-down whose answer is the chosen index.
function ask(title, fields) {
  return new Promise(resolve => {
    const form = el('form', { method: 'dialog' }), inputs = {}, bar = el('div', { className: 'row' });
    form.append(el('h2', { textContent: title }));
    for (const [key, [label, value, min, max]] of Object.entries(fields)) {
      inputs[key] = Array.isArray(min) ? el('select') : typeof value === 'boolean' ? el('input', { type: 'checkbox', checked: value })
        : typeof value === 'string' ? el('input', { type: 'text', value, maxLength: 40, required: true }) : el('input', { type: 'number', value, min, max, step: 1, required: true });
      if (Array.isArray(min)) { inputs[key].append(...min.map((o, i) => el('option', { value: i, textContent: o }))); inputs[key].value = value; }
      const row = el('label', { textContent: label });
      row.append(inputs[key]); form.append(row);
    }
    // OK comes first in the DOM so Enter submits it; CSS shows the row reversed
    bar.append(el('button', { value: 'ok', textContent: 'OK' }), el('button', { value: '', textContent: 'Cancel', formNoValidate: true }));
    form.append(bar);
    dlg.replaceChildren(form); dlg.returnValue = '';
    dlg.onclose = () => resolve(dlg.returnValue === 'ok' ? Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.type === 'checkbox' ? i.checked : i.type === 'text' ? i.value.trim() : +i.value])) : null);
    dlg.showModal();
  });
}
function download(name, blob) {
  if (!blob) return alert('The browser could not build that file. Try a smaller scale.');
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const safe = s => s.replace(/[^\w .-]+/g, '_').trim(); // keep path characters out of download names
const fileName = ext => (safe(doc.name) || 'sprite') + ext;
const toBlob = c => new Promise(r => c.toBlob(r));
const maxScale = side => Math.max(1, Math.floor(side / Math.max(doc.w, doc.h)));

const serialize = () => Core.serialize(doc);
const parseProject = text => { const d = Core.parseProject(text); d.palette ||= PALETTE.slice(); return d; };
function autosave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, serialize()); } catch { /* storage full or blocked: the Save button still works */ } }, 400);
}
async function openFile(file) {
  try {
    if (/\.json$/i.test(file.name)) return load(parseProject(await file.text()));
    const bmp = await createImageBitmap(file);
    const how = await ask(`Import ${bmp.width}×${bmp.height} image`, { as: ['Use it as', Math.max(bmp.width, bmp.height) > 256 ? 1 : 0, ['Sprite sheet: cut into frames', 'Picture: pixelate into a sprite']] });
    if (!how) return;
    if (how.as === 1) return pixelate(bmp);
    const v = await ask(`Import ${bmp.width}×${bmp.height} image: frame size`, { w: ['Frame width', Math.min(bmp.width, MAX), 1, Math.min(bmp.width, MAX)], h: ['Frame height', Math.min(bmp.height, MAX), 1, Math.min(bmp.height, MAX)] });
    if (!v) return;
    const cols = Math.floor(bmp.width / v.w), rows = Math.floor(bmp.height / v.h);
    if (cols * rows > 1024) throw new Error('that is more than 1024 frames');
    const ctx = el('canvas', { width: bmp.width, height: bmp.height }).getContext('2d'), d = makeDoc(v.w, v.h);
    ctx.drawImage(bmp, 0, 0);
    d.frames = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) d.frames.push([new Uint32Array(ctx.getImageData(c * v.w, r * v.h, v.w, v.h).data.buffer)]);
    d.durations = d.frames.map(() => 100);
    load(d);
  } catch (err) { alert(`Could not open ${file.name}: ${err.message}`); }
}
// AI pictures and concept art: drop the plain background, snap blurry blocks to single pixels, cut the colours down
// v: { size, bg, tol, trim (crop to the subject), colours (0 = keep all), palette (a list of pixels; wins over colours) }
function pixelated(bmp, v) {
  const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)); // huge photos first come down to 1024 so this stays quick
  let w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const ctx = el('canvas', { width: w, height: h }).getContext('2d');
  ctx.imageSmoothingEnabled = false; ctx.drawImage(bmp, 0, 0, w, h);
  let px = new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
  if (v.bg) px = Core.removeBackground(px, w, h, v.tol, v.trim ? w * h / 4000 : 0); // for a generated picture also clear trapped background bigger than about one sprite pixel
  if (v.trim) { const r = Core.bounds(px, w, h); px = Core.crop(px, w, r); ({ w, h } = r); }
  const s = v.size / Math.max(w, h), nw = Math.max(1, Math.round(w * s)), nh = Math.max(1, Math.round(h * s));
  px = Core.shrink(px, w, h, nw, nh);
  return { w: nw, h: nh, px: v.palette ? Core.remap(px, v.palette) : v.colours ? Core.quantize(px, v.colours) : px };
}
const usedColours = px => [...new Set([...px].filter(c => c >>> 24).map(Core.u32ToHex))];
function spriteDoc(s, name, palette) { const d = makeDoc(s.w, s.h); d.name = name; d.frames = [[s.px]]; if (palette) d.palette = palette; return d; }
async function pixelate(bmp) {
  const v = await ask('Pixelate picture', { size: ['Longest side (px)', 64, 8, MAX], colours: ['Colours (0 = keep all)', 16, 0, 96], bg: ['Remove plain background', true], tol: ['Background tolerance (higher eats soft edges)', 140, 0, 600] });
  if (!v) return;
  const s = pixelated(bmp, v);
  load(spriteDoc(s, 'sprite', v.colours && usedColours(s.px)));
}

// ---- generator: server.js asks OpenRouter for pictures, and each one becomes a sprite through the same steps as Pixelate ----
let genPics = []; // the last pictures, kept so size, palette and cut-out can change without paying for new ones
const genNote = text => { $('genNote').textContent = text; };
const genPrompt = what => Presets.prompt({ subject: $('genSubject').value, what, size: $('genSize').value, view: $('genView').value, shading: $('genShading').value, outline: $('genOutline').value, colours: +$('genPalette').value, cut: $('genCut').checked });
function genDraw() {
  const p = $('genPalette').value, palette = Presets.palettes[p], cut = $('genCut').checked, name = $('genWhat').value.trim().slice(0, 60) || 'sprite';
  $('genGrid').replaceChildren(...genPics.map((bmp, i) => {
    const s = pixelated(bmp, { size: +$('genSize').value, bg: cut, tol: 140, trim: cut, colours: +p, palette: palette?.map(Core.hexToU32) });
    const c = el('canvas', { width: s.w, height: s.h }), b = el('button', { title: `${s.w}×${s.h}px: click to open as a new sprite`, ariaLabel: `Picture ${i + 1}, ${s.w} by ${s.h} pixels: open as a new sprite` });
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(s.px.buffer), s.w, s.h), 0, 0);
    b.append(c);
    b.onclick = () => { $('gen').close(); load(spriteDoc(s, name, palette || usedColours(s.px))); };
    return b;
  }));
}
function genPreset() { // a preset only sets starting choices; every one of them can still be changed
  const s = Presets.subjects[$('genSubject').value];
  $('genView').value = s.view; $('genSize').value = s.size; $('genCut').checked = s.cut; $('genWhat').placeholder = `for example: ${s.example}`;
  genDraw();
}
async function genRun() {
  const what = $('genWhat').value.trim(), btn = $('genRun');
  if (btn.disabled) return;
  if (!what) return $('genWhat').focus();
  btn.disabled = true; genNote('Asking for pictures. This takes 10 to 20 seconds…');
  try {
    const r = await fetch('api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: genPrompt(what), count: +$('genCount').value }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error);
    genPics = await Promise.all(d.images.map(async url => createImageBitmap(await (await fetch(url)).blob())));
    genDraw(); genNote(`Cost $${d.cost.toFixed(3)}${d.images.length < +$('genCount').value ? ', and some pictures failed' : ''}. Click a picture to open it as a new sprite (Undo brings your old one back). Size, palette and cut-out can still change for free.`);
  } catch (err) { // opened as a file, or served by something other than server.js: there is nobody to ask
    genNote(`Could not generate: ${err instanceof TypeError || err instanceof SyntaxError ? 'the generator needs the local server. Run "node server.js" in the project folder and open the address it prints.' : err.message}`);
  }
  btn.disabled = false;
}
function play(on) { // plays the Loop choice, re-read every tick so edits during playback show at once
  clearTimeout(timer); playing = on;
  $('play').textContent = on ? '⏸ Pause' : '▶ Play';
  if (!on) return render();
  let k = -1;
  const tick = () => { const seq = loopFrames(); k = (k + 1) % seq.length; drawPreview(seq[k]); timer = setTimeout(tick, doc.durations[seq[k]]); };
  tick();
}
function setZoom(z) { zoom = clamp(z, 1, 64); refresh(); }

const acts = {
  undo: () => restore(undo, redo),
  redo: () => restore(redo, undo),
  async newDoc() { const v = await ask('New sprite', { w: ['Width', doc.w, 1, MAX], h: ['Height', doc.h, 1, MAX] }); if (v) load(makeDoc(v.w, v.h)); },
  open: () => $('file').click(),
  generate() { $('gen').showModal(); $('genWhat').focus(); },
  genRun,
  genClose: () => $('gen').close(),
  save: () => download(fileName('.psf.json'), new Blob([serialize()], { type: 'application/json' })),
  async resize() {
    const v = await ask('Resize canvas (keeps the top-left corner)', { w: ['Width', doc.w, 1, MAX], h: ['Height', doc.h, 1, MAX] });
    if (!v) return;
    setSel(null);
    edit(() => { doc.frames = doc.frames.map(f => f.map(c => Core.resize(c, doc.w, doc.h, v.w, v.h))); doc.w = v.w; doc.h = v.h; });
  },
  async exportPng() {
    const v = await ask('Export this frame as PNG', { scale: ['Scale ×', Math.min(8, maxScale(4096)), 1, maxScale(4096)] });
    if (v) download(fileName('.png'), await toBlob(frameCanvas(fi, v.scale)));
  },
  async exportSheet() {
    const v = await ask('Export sprite sheet', { scale: ['Scale ×', 1, 1, maxScale(4096)], cols: ['Columns (0 = one row)', 0, 0, 1024], json: ['Also save JSON frame data', true] });
    if (!v) return;
    const s = Core.sheetLayout(doc.frames.length, v.cols, doc.w * v.scale, doc.h * v.scale);
    if (Math.max(s.width, s.height) > 8192) return alert(`That sheet would be ${s.width}×${s.height}px. Keep each side under 8192: lower the scale or change the columns.`);
    const c = el('canvas', { width: s.width, height: s.height }), ctx = c.getContext('2d');
    s.frames.forEach((r, i) => ctx.drawImage(frameCanvas(i, v.scale), r.x, r.y));
    download(fileName('-sheet.png'), await toBlob(c));
    if (v.json) download(fileName('-sheet.json'), new Blob([JSON.stringify(Core.sheetData(doc, s, fileName('-sheet.png')), null, 2)], { type: 'application/json' }));
  },
  async exportGif() {
    const v = await ask('Export animated GIF', { scale: ['Scale ×', Math.min(4, maxScale(1024)), 1, maxScale(1024)], loop: ['Frames', playTag + 1, ['All frames', ...doc.tags.map(t => `${t.name} (${t.direction})`)]] });
    if (!v) return;
    const tag = doc.tags[v.loop - 1], seq = tag ? Core.tagFrames(tag) : doc.frames.map((_, i) => i);
    const frames = seq.map(i => { const c = frameCanvas(i, v.scale); return new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); });
    download(fileName(tag ? `-${safe(tag.name)}.gif` : '.gif'), new Blob([Core.gif(frames, doc.w * v.scale, doc.h * v.scale, seq.map(i => doc.durations[i]))], { type: 'image/gif' }));
  },
  async newTag() {
    const [a, b] = selFrames(), n = doc.frames.length;
    const v = await ask('New tag (an animation made of these frames)', { name: ['Name', `Tag ${doc.tags.length + 1}`], from: ['First frame', a + 1, 1, n], to: ['Last frame', b + 1, 1, n], dir: ['Direction', 0, Core.DIRS] });
    if (v) edit(() => { doc.tags.push(tagFrom(v)); playTag = doc.tags.length - 1; });
  },
  async editTag() {
    const i = playTag, t = doc.tags[i], n = doc.frames.length;
    if (!t) return;
    const v = await ask(`Edit tag “${t.name}”`, { name: ['Name', t.name], from: ['First frame', t.from + 1, 1, n], to: ['Last frame', t.to + 1, 1, n], dir: ['Direction', Core.DIRS.indexOf(t.direction), Core.DIRS], del: ['Delete this tag', false] });
    if (v) edit(() => { if (v.del) { doc.tags.splice(i, 1); playTag = -1; } else doc.tags[i] = tagFrom(v); });
  },
  copy() { const r = region(); if (r.w * r.h) clip = { buf: Core.crop(cur(), doc.w, r), w: r.w, h: r.h }; },
  selectAll() { setSel({ x: 0, y: 0, w: doc.w, h: doc.h }); setTool('select'); render(); },
  deselect() { setSel(null); render(); },
  swap() { const [a, b] = colors; setColor(0, b); setColor(1, a); },
  play: () => play(!playing),
  prevFrame() { fi = Math.max(0, fi - 1); range = null; refresh(); },
  nextFrame() { fi = Math.min(doc.frames.length - 1, fi + 1); range = null; refresh(); },
  smaller() { $('size').value = clamp(+$('size').value - 1, 1, 16); },
  bigger() { $('size').value = clamp(+$('size').value + 1, 1, 16); },
  zoomIn: () => setZoom(Math.max(zoom + 1, Math.round(zoom * 1.25))),
  zoomOut: () => setZoom(Math.min(zoom - 1, Math.round(zoom * 0.8))),
  fit() { const v = $('viewport'); setZoom(Math.floor(Math.min(v.clientWidth, v.clientHeight) * 0.9 / Math.max(doc.w, doc.h))); fitted = zoom; },
};
function run(name) { if (ops[name]) edit(ops[name]); else if (acts[name]) acts[name](); else setTool(name); }

// ---- wiring ----
$('tools').append(...TOOLS.map(([id, icon, key, hint]) => { const b = el('button', { textContent: icon, title: `${id[0].toUpperCase()}${id.slice(1)} (${key})${hint ? ': ' + hint : ''}`, ariaLabel: id }); b.dataset.do = id; return b; }));
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) run(b.dataset.do); });
for (const i of [0, 1]) { $('color' + i).oninput = e => { colors[i] = Core.hexToU32(e.target.value); }; setColor(i, colors[i]); }
$('name').onchange = e => { doc.name = e.target.value; autosave(); };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]); });
$('duration').onchange = e => { const ms = clamp(Math.round(+e.target.value) || 100, 10, 65535), [a, b] = selFrames(); edit(() => { doc.durations.fill(ms, a, b + 1); }); };
$('loop').onchange = e => { playTag = +e.target.value; refresh(); };
$('opacity').oninput = e => { doc.layers[li].opacity = +e.target.value; render(); autosave(); };
$('showGrid').onchange = $('onion').onchange = render;
$('file').onchange = e => { if (e.target.files[0]) openFile(e.target.files[0]); e.target.value = ''; };
const options = (id, items, text = k => k) => $(id).append(...items.map(k => el('option', { value: k, textContent: text(k) })));
const paletteLabel = k => `${k} (${Presets.palettes[k].length} colours)`;
options('palPreset', Object.keys(Presets.palettes), paletteLabel);
$('palPreset').onchange = e => { const hexes = Presets.palettes[e.target.value]; e.target.value = ''; if (hexes) edit(() => { doc.palette = hexes.slice(); }); };
options('genSubject', Object.keys(Presets.subjects).filter(k => !Presets.subjects[k].animated)); // an animated subject needs forge.js: this dialog asks for still pictures
for (const [id, list] of [['genView', Presets.views], ['genOutline', Presets.outlines], ['genShading', Presets.shadings]]) options(id, Object.keys(list));
options('genSize', [16, 24, 32, 48, 64, 96, 128], n => `${n} px`);
options('genPalette', [32, 16, 8], n => `Auto, ${n} colours`);
options('genPalette', Object.keys(Presets.palettes), paletteLabel);
$('genSubject').onchange = genPreset;
$('genSize').onchange = $('genPalette').onchange = $('genCut').onchange = genDraw;
$('genWhat').onkeydown = e => { if (e.key === 'Enter') genRun(); };
genPreset();
// pinch or Ctrl+wheel zooms; a plain wheel scrolls the canvas as usual
$('viewport').addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY / 200)); } }, { passive: false });

const MOD_KEYS = { z: 'undo', y: 'redo', c: 'copy', x: 'cut', v: 'paste', a: 'selectAll', s: 'save' };
const KEYS = { delete: 'erase', backspace: 'erase', escape: 'deselect', arrowleft: 'prevFrame', arrowright: 'nextFrame', ' ': 'play', x: 'swap', '[': 'smaller', ']': 'bigger', '+': 'zoomIn', '=': 'zoomIn', '-': 'zoomOut' };
for (const [id, , key] of TOOLS) KEYS[key.toLowerCase()] = id;
addEventListener('keydown', e => {
  const t = e.target, k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey;
  if (drag || document.querySelector('dialog[open]') || e.altKey || t.matches('input[type=number], input[type=text], select')) return;
  if (!mod && t.matches('input, button') && [' ', 'enter', 'arrowleft', 'arrowright'].includes(k)) return; // leave the focused control its own keys
  const name = mod ? (k === 'z' && e.shiftKey ? 'redo' : MOD_KEYS[k]) : KEYS[k];
  if (name) { e.preventDefault(); run(name); }
});

setTool('pencil');
try { doc = parseProject(localStorage.getItem(KEY)); } catch { doc = makeDoc(32, 32); }
refresh(); // fill the panels first so fit() measures the real viewport
acts.fit();
// keep fitting as the window changes size (or first becomes visible), until the user picks a zoom of their own
new ResizeObserver(() => { if (zoom === fitted) acts.fit(); }).observe($('viewport'));
