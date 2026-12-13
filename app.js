'use strict';
// Pixel Sprite Forge UI. Pixel maths lives in core.js.
// Rule that keeps undo cheap: a cel (one layer of one frame) is never edited in place once it is in the
// document, edits swap in a new array. Undo snapshots can then share every cel that did not change.
const $ = id => document.getElementById(id);
const el = (tag, props) => Object.assign(document.createElement(tag), props);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MAX = Core.MAX, KEY = 'pixel-sprite-forge';
const PALETTE = ['#000000', '#ffffff', '#8b8b8b', '#c9c9c9', '#7a1f2b', '#e03c3c', '#f08a2c', '#f7d44a', '#3fa34d', '#9bdc5a', '#2aa7c9', '#3454c4', '#7b3fa8', '#f29ac0', '#8a5a3c', '#e8d5a8'];
// [name, icon (an SVG path on a 16 x 16 grid), key, hint]
const TOOLS = [
  ['pencil', 'M2.5 13.5l.8-3.3 7.5-7.5 2.5 2.5-7.5 7.5z M9.5 4l2.5 2.5', 'B', 'right-click draws with the secondary colour'],
  ['eraser', 'M6.5 13.5l-4-4 6.5-6.5 4.5 4.5-6 6z M5 7l4.5 4.5 M6.5 13.5h7', 'E'],
  ['fill', 'M2.5 8.5l5.5-5.5 5 5-5.5 5.5z M6 1.5l3.5 3.5 M13.5 10.5c.8 1.2 1.2 2 1.2 2.6a1.2 1.2 0 0 1-2.4 0c0-.6.4-1.4 1.2-2.6z', 'G', 'hold Shift to recolour every pixel of that colour, joined or not'],
  ['shade', 'M8 2.5v11 M2.5 8a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0 M8 5h4.6 M8 8h5.5 M8 11h4.6', 'U', 'left-click lightens what is there, right-click darkens it'],
  ['line', 'M3 13L13 3', 'L', 'hold Shift to snap to 45°'],
  ['rect', 'M2.5 3.5h11v9h-11z', 'R', 'hold Shift for a square'],
  ['ellipse', 'M2.5 8a5.5 4.5 0 1 0 11 0a5.5 4.5 0 1 0-11 0', 'O', 'hold Shift for a circle'],
  ['picker', 'M11 1.8l3.2 3.2-2.2 2.2-3.2-3.2z M9.5 4.5l-6.2 6.2-.8 2.8 2.8-.8 6.2-6.2', 'I'],
  ['wand', 'M2.5 13.5L9 7 M11.5 1.5v3 M10 3h3 M13.5 7v2.4 M12.3 8.2h2.4 M6 2.5v2 M5 3.5h2', 'W', 'selects the patch of one colour you click; hold Shift for every pixel of that colour. Then draw, fill, shade or move only inside it'],
  ['lasso', 'M8 2.5c3.3 0 6 1.6 6 3.7s-2.7 3.8-6 3.8-6-1.7-6-3.8 2.7-3.7 6-3.7z M5 9.6c-.8.6-1 1.6-.3 2.2.8.7 2 .2 2-.8 M6 11.5c0 1.2-.6 2-2 2.5', 'Q', 'draw around what you want selected; drag inside the selection to move it'],
  ['select', 'M2.5 4.5v-2h2 M7 2.5h2 M11.5 2.5h2v2 M13.5 7v2 M13.5 11.5v2h-2 M9 13.5H7 M4.5 13.5h-2v-2 M2.5 9V7', 'M', 'drag inside the box to move it, or nudge it with the arrow keys'],
  ['move', 'M8 1.5v13 M1.5 8h13 M6 3.5l2-2 2 2 M6 12.5l2 2 2-2 M3.5 6l-2 2 2 2 M12.5 6l2 2-2 2', 'V', 'moves the selection, or the whole layer'],
  ['pan', 'M5.5 8.5V4a1 1 0 0 1 2 0v3.5 M7.5 7V3a1 1 0 0 1 2 0v4 M9.5 7.5V4a1 1 0 0 1 2 0v4.5 M11.5 8V6a1 1 0 0 1 2 0v4c0 2.5-1.8 4.5-4.3 4.5-2 0-3-.8-4-2.5L3 9.6a1 1 0 0 1 1.6-1.1l.9 1.2', 'H', 'drags the view. Holding Space or the middle mouse button does the same with any tool'],
];
const MAC = /Mac|iPhone|iPad/.test(navigator.platform), cap = s => s[0].toUpperCase() + s.slice(1);

const view = $('view'), vctx = view.getContext('2d'), stage = $('stage'), dlg = $('dlg');
const tmp = document.createElement('canvas'), tctx = tmp.getContext('2d'), gctx = document.createElement('canvas').getContext('2d'); // scratch canvases: one cel, one onion-skin ghost
const colors = [Core.hexToU32('#000000'), Core.hexToU32('#ffffff')], undo = [], redo = [];
let doc, fi = 0, li = 0, tool = 'pencil', zoom = 12, sel = null, floating = null, clip = null, drag = null, timer = 0, playing = false, fitted = 0, saveTimer = 0;
let shownSel = null; // the selection whose outline is on screen, so the outline is only worked out again when the selection changes
let spaceHeld = false, spaceUsed = false; // Space held down drags the view; let go without dragging and it plays instead
let range = null, playTag = -1, cell = null; // shift-clicked frame range {a, b}; tag chosen in Loop (-1 = all frames); timeline cell being drawn on

const makeDoc = (w, h) => ({ name: 'sprite', w, h, layers: [{ name: 'Layer 1', visible: true, opacity: 1 }], frames: [[new Uint32Array(w * h)]], durations: [100], tags: [], palette: PALETTE.slice() });
const blank = () => new Uint32Array(doc.w * doc.h);
const cur = () => doc.frames[fi][li];
const setCur = px => (doc.frames[fi][li] = px);
const selFrames = () => { const n = doc.frames.length - 1, a = range ? Math.min(n, range.a) : fi, b = range ? Math.min(n, range.b) : fi; return [Math.min(a, b), Math.max(a, b)]; };
const loopFrames = () => doc.tags[playTag] ? Core.tagFrames(doc.tags[playTag]) : doc.frames.map((_, i) => i);

// ---- history ----
const copyDoc = d => ({ ...d, layers: d.layers.map(l => ({ ...l })), frames: d.frames.map(f => f.slice()), durations: d.durations.slice(), tags: d.tags.map(t => ({ ...t })), palette: d.palette.slice() });
const snap = () => ({ doc: copyDoc(doc), fi, li });
function commit(s = snap()) { undo.push(s); if (undo.length > 100) undo.shift(); redo.length = 0; }
const redraw = (w, h) => doc.w !== w || doc.h !== h ? acts.fit() : refresh(); // a different canvas size needs a new zoom
function edit(fn) { const s = snap(), { w, h } = doc; if (fn() === false) return; commit(s); redraw(w, h); } // fn returns false when it had nothing to do
function restore(from, to) {
  if (!from.length) return;
  const { w, h } = doc;
  to.push(snap()); ({ doc, fi, li } = from.pop()); setSel(null); range = null;
  redraw(w, h);
}
function load(d, frame = 0) { if (doc) commit(); doc = d; fi = frame; li = 0; range = null; playTag = -1; setSel(null); acts.fit(); } // undoable, so New/Open cannot lose work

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
function drawPreview(f) { // with Tile ticked the frame repeats 3 x 3, which shows whether a tile joins up with itself
  const c = $('preview'), ctx = c.getContext('2d'), n = $('tile').checked ? 3 : 1;
  if (c.width !== doc.w * n || c.height !== doc.h * n) { c.width = doc.w * n; c.height = doc.h * n; }
  ctx.clearRect(0, 0, c.width, c.height);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { ctx.setTransform(1, 0, 0, 1, i * doc.w, j * doc.h); paint(ctx, f); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
function ghost(f, tint) { // onion skin: another frame, faint and tinted so before and after tell apart
  if (f === fi || !doc.frames[f]) return;
  const c = gctx.canvas;
  if (c.width !== doc.w || c.height !== doc.h) { c.width = doc.w; c.height = doc.h; }
  gctx.globalCompositeOperation = 'source-over'; gctx.clearRect(0, 0, doc.w, doc.h); paint(gctx, f);
  gctx.globalCompositeOperation = 'source-atop'; gctx.fillStyle = tint; gctx.fillRect(0, 0, doc.w, doc.h);
  vctx.globalAlpha = 0.35; vctx.drawImage(c, 0, 0); vctx.globalAlpha = 1;
}
function render() { // cheap repaint, called on every pointer move
  if (view.width !== doc.w || view.height !== doc.h) { view.width = doc.w; view.height = doc.h; }
  vctx.clearRect(0, 0, doc.w, doc.h);
  if ($('onion').checked) { // inside the tag picked in Loop the neighbours wrap around, so a loop's last frame ghosts behind its first
    const t = doc.tags[playTag], n = t && fi >= t.from && fi <= t.to ? t.to - t.from + 1 : 0, step = d => n ? t.from + (fi - t.from + d + n) % n : fi + d;
    ghost(step(-1), '#ff4d4d99');
    if (step(1) !== step(-1)) ghost(step(1), '#4da3ff99');
  }
  paint(vctx, fi);
  if (cell) { cell.clearRect(0, 0, doc.w, doc.h); stamp(cell, cur(), 1); }
  if (!playing) drawPreview(fi);
  stage.style.width = doc.w * zoom + 'px'; stage.style.height = doc.h * zoom + 'px';
  $('grid').hidden = !$('showGrid').checked || zoom < 6;
  $('grid').style.backgroundSize = `${zoom}px ${zoom}px`;
  $('axisX').hidden = !$('mirrorX').checked; $('axisY').hidden = !$('mirrorY').checked; // where the mirror is
  $('selbox').toggleAttribute('hidden', !sel); // an SVG element has no .hidden of its own
  if (sel && sel !== shownSel) { $('selbox').setAttribute('viewBox', `0 0 ${doc.w} ${doc.h}`); for (const path of $('selbox').children) path.setAttribute('d', Core.edges(sel)); }
  shownSel = sel;
  $('info').textContent = `${doc.w}×${doc.h}px · frame ${fi + 1}/${doc.frames.length} (${doc.durations[fi]} ms) · ${doc.layers[li].name}${sel ? ` · selection ${sel.w}×${sel.h}` : ''} · zoom ${Math.round(zoom * 100)}%`;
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
  $('undo').disabled = !undo.length; $('redo').disabled = !redo.length;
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
  $('timeline').querySelector('.fhead.on').scrollIntoView({ block: 'nearest', inline: 'nearest' }); // keep the current frame in sight in a long animation
}
function setColor(i, c) { colors[i] = c; $('color' + i).value = Core.u32ToHex(c); }
function setTool(t) { tool = stage.dataset.tool = t; for (const b of $('tools').children) b.setAttribute('aria-pressed', b.dataset.do === t); }
function setSel(r) { sel = r; floating = null; }

// ---- selection: copy, paste, move ----
function region() { // the selection clipped to the canvas, or the whole canvas. A wand or lasso selection also has a mask of which pixels in that box count
  if (!sel) return { x: 0, y: 0, w: doc.w, h: doc.h };
  const x = Math.max(0, sel.x), y = Math.max(0, sel.y), r = { x, y, w: Math.max(0, Math.min(doc.w, sel.x + sel.w) - x), h: Math.max(0, Math.min(doc.h, sel.y + sel.h) - y) };
  if (sel.mask) r.mask = Core.crop(sel.mask, sel.w, { x: x - sel.x, y: y - sel.y, w: r.w, h: r.h });
  return r;
}
const within = (p, r) => p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h && (!r.mask || !!r.mask[(p.y - r.y) * r.w + p.x - r.x]);
const eachIn = (r, fn) => { for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) if (!r.mask || r.mask[j * r.w + i]) fn((r.y + j) * doc.w + r.x + i, j * r.w + i); }; // fn(place in the cel, place in the box)
const wipe = (px, r) => eachIn(r, i => { px[i] = 0; });
const grab = (px, r) => { const part = new Uint32Array(r.w * r.h); eachIn(r, (i, k) => { part[k] = px[i]; }); return part; }; // the selected pixels, empty where the box is not selected
const putRows = (px, part, r) => eachIn(r, (i, k) => { px[i] = part[k]; });
// Moved or pasted pixels float above `base` so repeated moves do not eat what is underneath.
// The float is stale as soon as anything else replaces the cel, which the identity check catches.
function lift() {
  if (floating && floating.cel === cur()) return;
  const r = region(), base = cur().slice(), buf = grab(base, r);
  wipe(base, r);
  floating = { base, buf, ...r, cel: cur() };
}
function place() {
  const px = floating.base.slice();
  Core.blit(px, doc.w, doc.h, floating.buf, floating.w, floating.h, floating.x, floating.y);
  floating.cel = setCur(px);
  if (sel) sel = { x: floating.x, y: floating.y, w: floating.w, h: floating.h, ...(floating.mask && { mask: floating.mask }) };
}

// ---- pointer tools ----
function pos(e) { // pixel under the pointer, allowed a little outside so shapes can be dragged past the edge
  const r = view.getBoundingClientRect();
  return { x: clamp(Math.floor((e.clientX - r.left) / zoom), -doc.w, 2 * doc.w), y: clamp(Math.floor((e.clientY - r.top) / zoom), -doc.h, 2 * doc.h) };
}
const brushSize = () => clamp(Math.round(+$('size').value) || 1, 1, 16);
function hover(p) { // outline the pixels the next click would touch
  const s = ['select', 'lasso', 'move', 'pan'].includes(tool) ? 0 : ['fill', 'picker', 'wand'].includes(tool) ? 1 : brushSize(), o = s >> 1;
  $('cursor').hidden = !s;
  Object.assign($('cursor').style, { left: (p.x - o) * zoom + 'px', top: (p.y - o) * zoom + 'px', width: s * zoom + 'px', height: s * zoom + 'px' });
  $('coords').textContent = `· x ${p.x}, y ${p.y}`;
}
function plotter(px, at) { // at(i) gives the colour for pixel i. Strokes stay inside the selection when there is one, as in other editors
  const mx = $('mirrorX').checked, my = $('mirrorY').checked, dith = $('dither').checked, s = brushSize(), o = s >> 1, { w, h } = doc, r = region();
  const put = (x, y) => { if (within({ x, y }, r) && !(dith && (x + y) & 1)) px[y * w + x] = at(y * w + x); };
  const one = (x, y) => { put(x, y); if (mx) put(w - 1 - x, y); if (my) put(x, h - 1 - y); if (mx && my) put(w - 1 - x, h - 1 - y); };
  return (x, y) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) one(x - o + i, y - o + j); };
}
stage.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); }); // no auto-scroll compass: the middle button drags the view
stage.addEventListener('pointerdown', e => {
  if (e.button > 2) return;
  const p = pos(e), t = e.altKey ? 'picker' : tool, side = e.button ? 1 : 0, inside = p.x >= 0 && p.y >= 0 && p.x < doc.w && p.y < doc.h; // Alt-click picks a colour with any tool
  if (e.button === 1 || t === 'pan' || spaceHeld) {
    const v = $('viewport'), sx = v.scrollLeft + e.clientX, sy = v.scrollTop + e.clientY;
    stage.setPointerCapture(e.pointerId); spaceUsed = true;
    drag = (q, shift, m) => { v.scrollLeft = sx - m.clientX; v.scrollTop = sy - m.clientY; };
    drag.quiet = true; // nothing was edited, so letting go needs no refresh
    return;
  }
  if (t === 'wand') { setSel(inside ? Core.wand(cur(), doc.w, doc.h, p.x, p.y, !e.shiftKey) : null); return render(); }
  if (t === 'picker') {
    for (let l = doc.layers.length - 1; inside && l >= 0; l--) {
      const c = doc.frames[fi][l][p.y * doc.w + p.x];
      if (doc.layers[l].visible && c >>> 24) { setColor(side, (c | 0xff000000) >>> 0); break; }
    }
    return;
  }
  if (t === 'fill') {
    const r = region(), c = colors[side];
    if (within(p, r)) edit(() => { // on its own copy of the selection (or of the whole cel), so the fill cannot leak out of it
      const px = cur().slice(), part = Core.crop(px, doc.w, r), was = part[(p.y - r.y) * r.w + p.x - r.x];
      if (was === c) return false;
      if (e.shiftKey) part.forEach((v, i) => { if (v === was) part[i] = c; }); else Core.floodFill(part, r.w, p.x - r.x, p.y - r.y, c);
      putRows(px, part, r); setCur(px);
    });
    return;
  }
  stage.setPointerCapture(e.pointerId);
  if (t === 'move' || (['select', 'lasso'].includes(t) && sel && within(p, sel))) {
    let ox, oy, moved = false;
    drag = q => {
      if (!moved) { commit(); lift(); ({ x: ox, y: oy } = floating); moved = true; }
      floating.x = ox + q.x - p.x; floating.y = oy + q.y - p.y; place();
    };
  } else if (t === 'lasso') {
    const pts = [p];
    setSel(null); // a plain click deselects
    drag = q => { pts.push(q); setSel(Core.lasso(pts, doc.w, doc.h)); };
    drag.quiet = true;
  } else if (t === 'select') {
    setSel(null); // a plain click deselects
    drag = q => {
      const x = Math.max(0, Math.min(p.x, q.x)), y = Math.max(0, Math.min(p.y, q.y));
      const w = Math.min(doc.w - 1, Math.max(p.x, q.x)) - x + 1, h = Math.min(doc.h - 1, Math.max(p.y, q.y)) - y + 1;
      setSel(w > 0 && h > 0 ? { x, y, w, h } : null);
    };
  } else {
    commit();
    const base = cur(), px = setCur(base.slice()), plot = plotter(px, t === 'eraser' ? () => 0 : t === 'shade' ? i => Core.shade(base[i], side ? -1 : 1) : () => colors[side]);
    const unplot = plotter(px, i => base[i]), pts = []; // pixel-perfect: the corner pixel of an L goes back to what was under it
    const dot = t === 'pencil' && $('perfect').checked && brushSize() === 1 ? (x, y) => {
      const a = pts.at(-2), b = pts.at(-1);
      if (b && b.x === x && b.y === y) return;
      if (Core.corner(a, b, x, y)) { unplot(b.x, b.y); pts.pop(); }
      pts.push({ x, y }); plot(x, y);
    } : plot;
    let last = p;
    drag = ['pencil', 'eraser', 'shade'].includes(t)
      ? q => { Core.line(last.x, last.y, q.x, q.y, dot); last = q; }
      : (q, shift) => {
        const [x, y] = shift ? Core.constrain(p.x, p.y, q.x, q.y, t !== 'line') : [q.x, q.y];
        px.set(base); t === 'line' ? Core.line(p.x, p.y, x, y, plot) : Core[t](p.x, p.y, x, y, $('filled').checked, plot);
      };
    drag(p);
  }
  render();
});
stage.addEventListener('pointermove', e => { const p = pos(e); hover(p); if (drag) { drag(p, e.shiftKey, e); render(); } });
stage.addEventListener('pointerleave', () => { $('cursor').hidden = true; $('coords').textContent = ''; });
for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, () => { if (drag) { const { quiet } = drag; drag = null; if (!quiet) refresh(); } });
stage.addEventListener('contextmenu', e => e.preventDefault());

// ---- edits (undoable) ----
const swap = (a, i, j) => { [a[i], a[j]] = [a[j], a[i]]; };
// a new frame after the current one copies its duration and joins its tag
const grow = () => { doc.durations.splice(fi + 1, 0, doc.durations[fi]); doc.tags = Core.tagsInsert(doc.tags, fi + 1); fi++; range = null; };
const tagFrom = v => ({ name: v.name.slice(0, 40) || 'Tag', from: Math.min(v.from, v.to) - 1, to: Math.max(v.from, v.to) - 1, direction: Core.DIRS[v.dir] });
const everyCel = fn => { doc.frames = doc.frames.map(f => f.map(fn)); };
function reframe(nw, nh, ox, oy) { // a new canvas size with the drawing moved by (ox, oy); the anchor of a generated sprite moves with it
  everyCel(c => Core.resize(c, doc.w, doc.h, nw, nh, ox, oy));
  if (doc.anchor) doc.anchor = { x: clamp(doc.anchor.x + ox, 0, nw), y: clamp(doc.anchor.y + oy, 0, nh) };
  doc.w = nw; doc.h = nh; setSel(null);
}
// Flip, Rotate and Scale work on the selected part of this cel, or with nothing selected on the whole sprite: every frame and layer.
function reshape(fn) { // the selection is lifted, goes through fn(pixels, w, h) -> [pixels, w, h] with its mask, and lands centred on where it was
  lift();
  const f = floating, [buf, w, h] = fn(f.buf, f.w, f.h);
  if (f.mask) f.mask = fn(f.mask, f.w, f.h)[0];
  Object.assign(f, { buf, x: f.x + (f.w - w >> 1), y: f.y + (f.h - h >> 1), w, h });
  place();
}
function turn(cw) {
  if (sel) return reshape((b, w, h) => [Core.rotate(b, w, h, cw), h, w]);
  const { w, h } = doc;
  everyCel(c => Core.rotate(c, w, h, cw)); doc.w = h; doc.h = w; delete doc.anchor;
}
function flip(horizontal) { if (sel) reshape((b, w, h) => [Core.flip(b, w, h, horizontal), w, h]); else everyCel(c => Core.flip(c, doc.w, doc.h, horizontal)); }
const usedColours = px => { const seen = new Set(); for (const c of px) if (c >>> 24) seen.add((c | 0xff000000) >>> 0); return [...seen].map(Core.u32ToHex); };
const ops = {
  addFrame() { doc.frames.splice(fi + 1, 0, doc.layers.map(blank)); grow(); },
  dupFrame() { // the selected frames, copied in after the last of them and left selected
    const [a, b] = selFrames(), n = b - a + 1;
    doc.frames.splice(b + 1, 0, ...doc.frames.slice(a, b + 1).map(f => f.slice())); doc.durations.splice(b + 1, 0, ...doc.durations.slice(a, b + 1));
    for (let i = 1; i <= n; i++) doc.tags = Core.tagsInsert(doc.tags, b + i);
    fi = b + 1; range = n > 1 ? { a: b + 1, b: b + n } : null;
  },
  delFrame() { // the selected frames; one frame always stays
    const [a, b] = selFrames(), n = b - a + 1, before = doc.tags.length;
    if (doc.frames.length <= n) return false;
    doc.frames.splice(a, n); doc.durations.splice(a, n);
    for (let i = 0; i < n; i++) doc.tags = Core.tagsRemove(doc.tags, a);
    if (doc.tags.length !== before) playTag = -1;
    fi = Math.min(a, doc.frames.length - 1); range = null;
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
  flipH() { flip(true); },
  flipV() { flip(false); },
  rotCW() { turn(true); },
  rotCCW() { turn(false); },
  trim() { // crop the canvas to what is drawn on any frame or layer
    const all = blank();
    doc.frames.forEach(f => f.forEach(c => { for (let i = 0; i < c.length; i++) all[i] |= c[i]; }));
    const r = Core.bounds(all, doc.w, doc.h);
    if (r.w === doc.w && r.h === doc.h) return false;
    reframe(r.w, r.h, -r.x, -r.y);
  },
  outline() { setCur(Core.outline(cur(), doc.w, doc.h, colors[0])); },
  replaceColour() { const [a, b] = colors; if (a === b) return false; everyCel(c => c.includes(a) ? c.map(v => v === a ? b : v) : c); },
  nudge(dx, dy) { lift(); floating.x += dx; floating.y += dy; place(); },
  erase() { const px = cur().slice(); wipe(px, region()); setCur(px); },
  cut() { acts.copy(); ops.erase(); },
  paste() {
    if (!clip) return false;
    const { x, y } = region();
    floating = { base: cur(), ...clip, x, y }; sel = { x, y, w: clip.w, h: clip.h };
    place(); setTool('select');
  },
  addColor() { return ops.addColours([Core.u32ToHex(colors[0])]); },
  addColours(hexes) { const add = hexes.filter(c => !doc.palette.includes(c)).slice(0, Core.PALETTE_MAX - doc.palette.length); if (!add.length) return false; doc.palette.push(...add); },
  palRamp() { return ops.addColours([-2, -1, 0, 1, 2].map(k => Core.tone(Core.u32ToHex(colors[0]), k))); }, // two shadows, the colour, two lights
  palFromSprite() { const used = usedColours(doc.frames.flat().flatMap(c => [...new Set(c)])).slice(0, Core.PALETTE_MAX); if (!used.length) return false; doc.palette = used; },
  palSnap() { if (!doc.palette.length) return false; const pal = doc.palette.map(Core.hexToU32); everyCel(c => Core.remap(c, pal)); },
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
// The autosave lives in IndexedDB: localStorage stops at about 5 MB, and a long animation is bigger than that
const store = (mode, fn) => new Promise((done, fail) => {
  const open = indexedDB.open(KEY, 1);
  open.onupgradeneeded = () => open.result.createObjectStore('doc');
  open.onerror = () => fail(open.error);
  open.onsuccess = () => { const db = open.result, req = fn(db.transaction('doc', mode).objectStore('doc')); db.close(); req.onsuccess = () => done(req.result); req.onerror = () => fail(req.error); }; // close() waits for the request to finish
});
function autosave() { // says so when it fails, so nobody trusts an autosave that is not there
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => store('readwrite', s => s.put(serialize(), 'autosave')).then(() => '', () => 'Not autosaved: use File › Save project').then(text => { $('saved').textContent = text; }), 400);
}
async function openFile(file) {
  try {
    if (/\.json$/i.test(file.name)) return load(parseProject(await file.text()));
    if (/\.(hex|gpl|txt)$/i.test(file.name)) { // a palette file, as Lospec and GIMP save them
      const hexes = Core.paletteText(await file.text());
      if (!hexes.length) throw new Error('it holds no colours');
      return edit(() => { doc.palette = hexes; });
    }
    if (/\.gif$/i.test(file.name)) { // every frame with its own timing; createImageBitmap below would only see the first
      const g = Core.ungif(new Uint8Array(await file.arrayBuffer())), d = makeDoc(g.w, g.h);
      if (Math.max(g.w, g.h) > MAX) throw new Error(`it is ${g.w}×${g.h}px and the largest canvas is ${MAX}px`);
      d.name = file.name.replace(/\.gif$/i, '').slice(0, 60); d.frames = g.frames.map(f => [f]); d.durations = g.delays.map(ms => clamp(ms, 10, 65535));
      return load(d);
    }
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
function spriteDoc(s, name, palette) { const d = makeDoc(s.w, s.h); d.name = name; d.frames = [[s.px]]; if (palette) d.palette = palette; return d; }
async function pixelate(bmp) {
  const v = await ask('Pixelate picture', { size: ['Longest side (px)', 64, 8, MAX], colours: ['Colours (0 = keep all)', 16, 0, 96], bg: ['Remove plain background', true], tol: ['Background tolerance (higher eats soft edges)', 140, 0, 600] });
  if (!v) return;
  const s = pixelated(bmp, v);
  load(spriteDoc(s, 'sprite', v.colours && usedColours(s.px)));
}

// ---- generator, free half: server.js runs a sprite script from Presets.scripts. Nothing is paid for and nothing leaves this computer ----
let genMade = [], genTimer = 0, genWait = 0, genAsked = 0;
const POST = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
// opened as a file, or served by something other than server.js: there is nobody to ask
const genError = err => err instanceof TypeError || err instanceof SyntaxError ? 'the generator needs the local server. Run "node server.js" in the project folder and open the address it prints.' : err.message;
const isColour = v => /^#[0-9a-f]{6}$/i.test(v);
let heroPaused = false, heroPosition = 0;
function makerLayout() {
  const active = !$('genFree').hidden && !!Presets.scripts[$('genScript').value].looks;
  if (active === $('gen').classList.contains('making')) return;
  $('gen').classList.toggle('making', active);
  $('genTitle').textContent = active ? 'Hero Maker' : 'Generate a sprite';
  const focused = document.activeElement === $('genScript');
  $(active ? 'genHeading' : 'genSetup').prepend($('genChooser'));
  if (focused) $('genScript').focus();
  if (active) $('heroName').after($('genMadeNote'));
  else $('genControls').after($('genMadeNote'));
}
function heroField(key, input) {
  const row = el('div', { className: 'heroField' });
  const title = ({ kind: 'Species', style: 'Hairstyle', crown: 'Headwear', face: 'Face detail', back: 'Back item' })[key] || cap(key);
  input.id = `hero-${key}`;
  const colour = input.type === 'color';
  row.dataset.section = colour ? 'Colours' : ['build', 'kind', 'ears', 'style', 'face'].includes(key) ? 'Appearance' : 'Gear';
  const control = el('div', { className: colour ? 'heroColour' : 'heroChoice' });
  row.append(el('label', { textContent: title, htmlFor: input.id }), control);
  if (colour) {
    control.append(input, el('span'));
  } else {
    function arrow(delta) {
      const button = el('button', { ariaLabel: `${delta < 0 ? 'Previous' : 'Next'} ${title.toLowerCase()}`, onclick() {
        input.selectedIndex = (input.selectedIndex + delta + input.length) % input.length;
        genBuild();
      } });
      button.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${delta < 0 ? 'M10 4 6 8l4 4' : 'M6 4l4 4-4 4'}"/></svg>`;
      return button;
    }
    control.append(arrow(-1), input, arrow(1));
  }
  return row;
}
function heroSection(selected) {
  for (const button of $('heroSections').children) button.setAttribute('aria-pressed', button === selected);
  for (const row of $('genOpts').children) row.hidden = row.dataset.section !== selected.textContent;
  $('heroMix').lastElementChild.textContent = `Shuffle ${selected.textContent.toLowerCase()}`;
}
function genFields() { // one control per option of the chosen script; what kind follows from the option's starting value
  const s = Presets.scripts[$('genScript').value];
  makerLayout();
  clearTimeout(genTimer);
  genMade = [];
  $('genMade').replaceChildren();
  $('genMade').removeAttribute('aria-busy');
  $('genMadeNote').textContent = '';
  $('heroCount').textContent = '';
  $('heroPoses').replaceChildren();
  $('heroPlay').disabled = $('heroFrame').disabled = true;
  $('heroName').replaceChildren('Name');
  $('genLoop').replaceChildren();
  $('genAbout').textContent = s.about;
  $('genOpts').replaceChildren(...Object.entries(s.options).map(([key, v]) => {
    const list = Array.isArray(v), text = !list && typeof v === 'string' && !isColour(v);
    const input = list ? el('select') : typeof v === 'boolean' ? el('input', { type: 'checkbox', checked: v }) : isColour(v) ? el('input', { type: 'color', value: v })
      : text ? el('input', { type: 'text', value: v, maxLength: 200 }) : el('input', { type: 'number', value: v, min: 1, max: MAX, step: 1 });
    if (list) input.append(...v.map((o, i) => el('option', { value: i, textContent: o === '' ? 'none' : o })));
    if (s.looks && key === 'name') {
      input.maxLength = 60;
      $('heroName').append(input);
      return '';
    }
    input.dataset.key = key;
    if (s.looks) return heroField(key, input);
    const row = el('label', { textContent: key, className: text && v.length > 16 ? 'wide' : '' });
    row.append(input);
    return row;
  }));
  if (s.looks) {
    heroPosition = 0;
    setHeroPause(matchMedia('(prefers-reduced-motion: reduce)').matches);
    heroSection($('heroSections').firstElementChild);
    const fields = $('genOpts').querySelectorAll('[data-key]');
    $('heroLooks').replaceChildren(...Object.entries(s.looks).map(([name, look], i) => {
      const button = el('button', { textContent: name, onclick() {
        for (const field of fields) {
          const key = field.dataset.key, options = s.options[key];
          if (key === 'build') continue;
          if (Array.isArray(options)) field.selectedIndex = options.indexOf(look[key] ?? options[0]);
          else if (isColour(options)) field.value = look[key] ?? options;
        }
        genBuild();
      } });
      button.style.setProperty('--offset', `${-64 * i}px`);
      return button;
    }));
    function shuffle(all) {
      for (const field of fields) {
        if (!field.options || field.dataset.key === 'build' || (!all && field.closest('.heroField').hidden)) continue;
        field.selectedIndex = (field.selectedIndex + 1 + Math.floor(Math.random() * (field.options.length - 1))) % field.options.length;
      }
      genBuild();
    }
    $('genRandom').onclick = () => shuffle(true);
    $('heroMix').onclick = () => $('genOpts').querySelector('.heroField:not([hidden]) input[type=color]') ? genShuffle() : shuffle(false);
  }
  $('genShuffle').hidden = !Object.values(s.options).some(isColour);
  genBuild();
}
function genShuffle() { // new colours from a palette made to go together; skin stays skin
  const pal = Presets.palettes['AAP-64'];
  for (const i of $('genOpts').querySelectorAll('input[type=color]')) if (i.dataset.key !== 'skin') i.value = pal[Math.random() * pal.length | 0];
  genBuild();
}
function heroBusy(busy) {
  $('heroOpen').disabled = busy;
  $('genMade').setAttribute('aria-busy', busy);
  const preview = $('genMade').querySelector('button');
  if (preview) preview.disabled = busy;
}
async function genBuild() {
  clearTimeout(genWait);
  const s = Presets.scripts[$('genScript').value], set = {}, mine = ++genAsked;
  for (const i of $('genOpts').querySelectorAll('[data-key]')) { const v = s.options[i.dataset.key]; set[i.dataset.key] = Array.isArray(v) ? v[i.value] : i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value : i.value; }
  if (s.looks) {
    heroBusy(true);
    for (const input of $('genOpts').querySelectorAll('input[type=color]')) input.nextElementSibling.textContent = input.value.toUpperCase();
    const buttons = $('heroLooks').children;
    Object.values(s.looks).forEach((look, i) => buttons[i].setAttribute('aria-pressed', Object.entries(s.options).every(([key, v]) =>
      key === 'build' || key === 'name' || set[key] === (look[key] ?? (Array.isArray(v) ? v[0] : v)))));
  }
  let made = [], note;
  try {
    const r = await fetch('api/script', POST({ file: s.file, set }));
    if (mine !== genAsked) return;
    const d = await r.json();
    if (mine !== genAsked) return;
    if (!r.ok) throw new Error(d.error);
    made = d.sprites.map(parseProject);
    const first = made[0];
    note = s.looks ? `${first.w}×${first.h} px · ${first.frames.length} frames · ${first.layers.length} layers`
      : `Click ${made.length > 1 ? 'a sprite' : 'the sprite'} to edit it. Undo restores your previous sprite.`;
  } catch (err) { note = `Could not draw it: ${genError(err)}`; }
  if (mine !== genAsked) return; // a newer choice is already on its way
  if (s.looks) {
    heroBusy(false);
    $('heroOpen').disabled = $('heroFrame').disabled = $('heroPlay').disabled = !made.length;
    if (!made.length) $('heroCount').textContent = '';
  }
  $('genMadeNote').classList.toggle('error', !made.length);
  genMade = made; $('genMadeNote').textContent = note;
  genShow();
}
function setHeroPause(paused) {
  heroPaused = paused;
  const play = $('heroPlay');
  play.title = play.ariaLabel = paused ? 'Play' : 'Pause';
  play.querySelector('svg').innerHTML = paused ? '<path d="M4 2l10 6-10 6z" fill="currentColor"/>' : '<path d="M5 3v10m6-10v10" stroke-width="3"/>';
}
function openHero() {
  if ($('heroOpen').disabled) return;
  const hero = copyDoc(genMade[0]);
  hero.name = $('heroName').querySelector('input').value.trim() || 'hero';
  $('gen').close();
  load(hero, heroPaused ? +$('heroFrame').dataset.frame : 0);
}
function genShow() {
  clearTimeout(genTimer);
  if (!$('gen').open || $('genFree').hidden) return;
  const loop = $('genLoop'), tags = genMade.length === 1 ? genMade[0].tags : [];
  const maker = $('gen').classList.contains('making');
  const selected = !loop.options.length && maker ? 'idle' : loop.value;
  loop.parentElement.hidden = !tags.length;
  loop.replaceChildren(el('option', { value: '', textContent: 'All frames' }), ...tags.map(t => el('option', { value: t.name, textContent: t.name })));
  const tag = tags.find(t => t.name === selected);
  if (tag) loop.value = selected;
  const seq = tag && Core.tagFrames(tag);
  const poses = $('heroPoses');
  poses.replaceChildren();
  const cells = genMade.map(d => {
    const compact = maker && d.anchor.x === 32;
    const c = el('canvas', { width: compact ? 40 : d.w, height: compact ? 36 : d.h }), b = el('button', { title: 'Open in the editor' });
    b.append(c);
    const draw = frame => new ImageData(new Uint8ClampedArray(Core.composite(d.frames[frame], d.layers, d.w, d.h).buffer), d.w, d.h);
    const x = compact ? -14 : 0, y = compact ? -26 : 0;
    let images;
    if (maker) {
      b.disabled = $('heroOpen').disabled;
      b.onclick = openHero;
      $('heroFrame').max = seq ? seq.length : d.frames.length;
      heroPosition = Math.min(heroPosition, +$('heroFrame').max - 1);
      if (seq) {
        // Reuse the loop's composited poses for playback instead of flattening ten layers on each tick.
        images = seq.map(draw);
        $('heroFrame').style.setProperty('--step', `${100 / seq.length}%`);
        for (const image of images) {
          const thumb = el('canvas', { width: c.width, height: c.height });
          thumb.getContext('2d').putImageData(image, x, y);
          poses.append(thumb);
        }
      }
    } else {
      b.append(el('small', { textContent: `${d.name} · ${d.w}×${d.h} · ${d.frames.length} frame${d.frames.length > 1 ? 's' : ''}` }));
      b.onclick = () => { $('gen').close(); load(d); };
    }
    return { d, b, ctx: c.getContext('2d'), k: maker ? heroPosition : 0, wait: 0, x, y, draw, images };
  });
  $('genMade').replaceChildren(...cells.map(c => c.b));
  // Wake at the next frame boundary, so a short impact frame doesn't last an extra timer tick.
  function tick(elapsed) {
    let next = Infinity;
    for (const c of cells) {
      const { d } = c;
      if ((c.wait -= elapsed) <= 0) {
        const frame = seq ? seq[c.k] : c.k, n = seq ? seq.length : d.frames.length;
        if (maker) {
          poses.querySelector('.current')?.classList.remove('current');
          poses.children[c.k]?.classList.add('current');
          heroPosition = c.k;
          $('heroFrame').value = c.k + 1;
          $('heroFrame').dataset.frame = frame;
          $('heroFrame').setAttribute('aria-valuetext', `Frame ${c.k + 1} of ${n}`);
          $('heroCount').textContent = `${c.k + 1} / ${n}`;
        }
        c.ctx.putImageData(c.images ? c.images[c.k] : c.draw(frame), c.x, c.y);
        c.k = (c.k + 1) % n;
        c.wait = n > 1 && !(maker && heroPaused) ? d.durations[frame] : Infinity;
      }
      next = Math.min(next, c.wait);
    }
    if (next < Infinity) genTimer = setTimeout(tick, next, next);
  }
  if (maker && cells.length) {
    const replay = () => {
      clearTimeout(genTimer);
      cells[0].k = heroPosition;
      cells[0].wait = 0;
      tick(0);
    };
    $('heroPlay').onclick = () => { setHeroPause(!heroPaused); replay(); };
    $('heroFrame').onpointerdown = () => {
      clearTimeout(genTimer);
      setHeroPause(true);
    };
    $('heroFrame').oninput = e => {
      heroPosition = +e.target.value - 1;
      if (!heroPaused) setHeroPause(true);
      replay();
    };
  }
  tick(0);
}
function genTab(paid) {
  $('genFree').hidden = paid; $('genPaid').hidden = !paid;
  makerLayout();
  $('tabFree').setAttribute('aria-pressed', !paid); $('tabPaid').setAttribute('aria-pressed', paid);
  if (paid) clearTimeout(genTimer); else genShow();
}

// ---- generator, paid half: server.js asks OpenRouter for pictures, and each one becomes a sprite through the same steps as Pixelate ----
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
    const r = await fetch('api/generate', POST({ prompt: genPrompt(what), count: +$('genCount').value }));
    const d = await r.json();
    if (!r.ok) throw new Error(d.error);
    genPics = await Promise.all(d.images.map(async url => createImageBitmap(await (await fetch(url)).blob())));
    genDraw(); genNote(`Cost $${d.cost.toFixed(3)}${d.images.length < +$('genCount').value ? ', and some pictures failed' : ''}. Click a picture to open it as a new sprite (Undo brings your old one back). Size, palette and cut-out can still change for free.`);
  } catch (err) { genNote(`Could not generate: ${genError(err)}`); }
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
function setZoom(z, at) { // at: a pointer event; the pixel under it stays under it
  const v = $('viewport'), r = view.getBoundingClientRect(), x = at && (at.clientX - r.left) / zoom, y = at && (at.clientY - r.top) / zoom;
  zoom = clamp(z, 1, 64); render();
  if (!at) return;
  const now = view.getBoundingClientRect();
  v.scrollLeft += now.left + x * zoom - at.clientX; v.scrollTop += now.top + y * zoom - at.clientY;
}

const acts = {
  undo: () => restore(undo, redo),
  redo: () => restore(redo, undo),
  async newDoc() { const v = await ask('New sprite', { w: ['Width', doc.w, 1, MAX], h: ['Height', doc.h, 1, MAX] }); if (v) load(makeDoc(v.w, v.h)); },
  open: () => $('file').click(),
  generate() { $('gen').showModal(); if (genAsked) genTab(!$('genPaid').hidden); else genFields(); }, // the first opening draws the first script
  genRun, genShuffle,
  genFree: () => genTab(false),
  genPaid: () => { genTab(true); $('genWhat').focus(); },
  genClose: () => $('gen').close(),
  save: () => download(fileName('.psf.json'), new Blob([serialize()], { type: 'application/json' })),
  async resize() {
    const v = await ask('Canvas size', { w: ['Width', doc.w, 1, MAX], h: ['Height', doc.h, 1, MAX], at: ['Keep the drawing at the', 4, ['top left', 'top', 'top right', 'left', 'centre', 'right', 'bottom left', 'bottom', 'bottom right']] });
    if (v) edit(() => reframe(v.w, v.h, [0, v.w - doc.w >> 1, v.w - doc.w][v.at % 3], [0, v.h - doc.h >> 1, v.h - doc.h][v.at / 3 | 0]));
  },
  async scale() { // whole pixels only, so nothing blurs
    const by = [2, 3, 4, 1 / 2, 1 / 3, 1 / 4], was = sel ? region() : doc, v = await ask(`Scale the ${sel ? 'selection' : 'sprite'} (now ${was.w}×${was.h}px)`, { by: ['Size', 0, ['× 2', '× 3', '× 4', '÷ 2', '÷ 3', '÷ 4']] });
    if (!v || !was.w * was.h) return;
    const k = by[v.by], nw = Math.max(1, Math.round(was.w * k)), nh = Math.max(1, Math.round(was.h * k));
    if (sel) return edit(() => reshape((b, w, h) => [Core.stretch(b, w, h, nw, nh), nw, nh]));
    if (Math.max(nw, nh) > MAX) return alert(`That would be ${nw}×${nh}px, and the largest canvas is ${MAX}px. To export bigger, use the Scale box in the export windows.`);
    edit(() => { everyCel(c => Core.stretch(c, doc.w, doc.h, nw, nh)); if (doc.anchor) doc.anchor = { x: Math.round(doc.anchor.x * k), y: Math.round(doc.anchor.y * k) }; doc.w = nw; doc.h = nh; setSel(null); });
  },
  async palReduce() { // one palette for the whole sprite, so every frame keeps the same colours
    const v = await ask('Reduce colours', { n: ['Colours', 16, 2, Core.PALETTE_MAX] });
    if (v) edit(() => {
      const n = doc.w * doc.h, cels = doc.frames.flat(), all = new Uint32Array(cels.length * n);
      cels.forEach((c, i) => all.set(c, i * n));
      const q = Core.quantize(all, v.n);
      let i = 0;
      everyCel(() => q.slice(i * n, ++i * n));
      doc.palette = usedColours(new Set(q));
    });
  },
  palOpen: () => $('file').click(),
  palSave: () => download(fileName('.hex'), new Blob([doc.palette.map(c => c.slice(1)).join('\n') + '\n'], { type: 'text/plain' })),
  keys() {
    const form = el('form', { method: 'dialog' }), list = el('div', { className: 'keys' }), bar = el('div', { className: 'row' });
    const rows = [...TOOLS.map(([id, , key]) => [key, `${cap(id)} tool`]), ...Object.values(MENUS).flat().filter(it => it && keyFor(it[0])).map(([name, label]) => [keyFor(name), label.replace('…', '')]),
      ['Space, held', 'Drag the view (so does the middle mouse button)'], [`${MAC ? '⌘' : 'Ctrl'} + wheel, pinch`, 'Zoom at the pointer'], ['← →', 'Previous and next frame'], ['Arrows, with a selection', 'Nudge it 1 px (Shift: 8 px)'], ['[ ]', 'Brush size'], ['X', 'Swap the two colours'],
      ['Right-click', 'Draw with the secondary colour'], ['Alt + click', 'Pick a colour, with any tool'], ['Shift, while drawing', 'Straight lines, squares and circles'], ['Shift + Fill', 'Recolour every pixel of that colour']];
    list.append(...rows.flatMap(([k, what]) => [el('kbd', { textContent: k }), el('span', { textContent: what })]));
    bar.append(el('button', { value: '', textContent: 'Close' }));
    form.append(el('h2', { textContent: 'Keyboard shortcuts' }), list, bar);
    dlg.replaceChildren(form); dlg.onclose = null; dlg.showModal();
  },
  async exportPng() {
    const v = await ask('Export this frame as PNG', { scale: ['Scale ×', Math.min(8, maxScale(4096)), 1, maxScale(4096)] });
    if (v) download(fileName('.png'), await toBlob(frameCanvas(fi, v.scale)));
  },
  async exportSheet() {
    const byTag = (k = 1) => Core.tagRows(doc.tags, doc.frames.length, doc.w * k, doc.h * k); // only when the tags cover every frame once, in order
    const v = await ask('Export sprite sheet', { scale: ['Scale ×', 1, 1, maxScale(4096)], ...(byTag() && { rows: ['One row per tag (what game engines read)', true] }), cols: ['Otherwise, columns (0 = one row)', 0, 0, 1024], json: ['Also save JSON frame data', true] });
    if (!v) return;
    const s = v.rows && byTag(v.scale) || Core.sheetLayout(doc.frames.length, v.cols, doc.w * v.scale, doc.h * v.scale);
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
  async exportAll() { // the set forge.js --out writes, in one zip: sheet, frame data, the project, and a strip and a GIF per tag
    const name = safe(doc.name) || 'sprite', n = doc.frames.length, all = doc.frames.map((_, i) => i), big = clamp(Math.floor(192 / Math.max(doc.w, doc.h)), 1, 8); // GIFs enlarged so they are easy to look at
    const s = Core.tagRows(doc.tags, n, doc.w, doc.h) || Core.sheetLayout(n, n > 8 ? Math.ceil(Math.sqrt(n)) : 0, doc.w, doc.h);
    if (Math.max(s.width, s.height) > 16384) return alert(`The sheet would be ${s.width}×${s.height}px, more than a picture can hold. Export fewer frames at a time.`);
    const flat = all.map(i => frameCanvas(i)), scaled = all.map(i => { const c = frameCanvas(i, big); return new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); });
    const text = t => new TextEncoder().encode(t), gif = seq => Core.gif(seq.map(i => scaled[i]), doc.w * big, doc.h * big, seq.map(i => doc.durations[i]));
    const sheet = async (seq, l) => {
      const c = el('canvas', { width: l.width, height: l.height }), ctx = c.getContext('2d');
      l.frames.forEach((r, i) => ctx.drawImage(flat[seq[i]], r.x, r.y));
      return new Uint8Array(await (await toBlob(c)).arrayBuffer());
    };
    const files = [{ name: `${name}.png`, data: await sheet(all, s) }, { name: `${name}.json`, data: text(JSON.stringify(Core.sheetData(doc, s, `${name}.png`), null, 2)) }, { name: `${name}.psf.json`, data: text(serialize()) }];
    if (n > 1) files.push({ name: `${name}.gif`, data: gif(all) });
    for (const t of doc.tags) if (t.to > t.from) {
      const seq = Core.tagFrames(t), tag = safe(t.name);
      files.push({ name: `strips/${name}_${tag}.png`, data: await sheet(seq, Core.sheetLayout(seq.length, 0, doc.w, doc.h)) }, { name: `gifs/${name}_${tag}.gif`, data: gif(seq) });
    }
    download(`${name}.zip`, new Blob([Core.zip(files)], { type: 'application/zip' }));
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
  copy() { const r = region(); if (r.w * r.h) clip = { buf: grab(cur(), r), w: r.w, h: r.h }; },
  invert() { if (sel) { setSel(Core.invert(sel, doc.w, doc.h)); render(); } },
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
  fit() { const v = $('viewport'); zoom = fitted = clamp(Math.floor(Math.min(v.clientWidth / doc.w, v.clientHeight / doc.h) * 0.9), 1, 64); refresh(); },
};
function run(name) { if (ops[name]) edit(ops[name]); else if (acts[name]) acts[name](); else setTool(name); }

// ---- wiring ----
const MOD_KEYS = { z: 'undo', y: 'redo', c: 'copy', x: 'cut', v: 'paste', a: 'selectAll', i: 'invert', s: 'save' };
const KEYS = { delete: 'erase', backspace: 'erase', escape: 'deselect', arrowleft: 'prevFrame', arrowright: 'nextFrame', ' ': 'play', x: 'swap', '[': 'smaller', ']': 'bigger', '+': 'zoomIn', '=': 'zoomIn', '-': 'zoomOut', 0: 'fit', '?': 'keys' };
for (const [id, , key] of TOOLS) KEYS[key.toLowerCase()] = id;
function keyFor(name) { // the shortcut for an action, as menus and tooltips show it
  const m = Object.keys(MOD_KEYS).find(k => MOD_KEYS[k] === name), k = Object.keys(KEYS).find(k => KEYS[k] === name);
  return name === 'redo' ? (MAC ? '⇧⌘Z' : 'Ctrl+Shift+Z') : m ? (MAC ? '⌘' : 'Ctrl+') + m.toUpperCase() : k ? { ' ': 'Space', delete: 'Del', escape: 'Esc' }[k] || k.toUpperCase() : '';
}
// [action, label, hint]; 0 draws a line between groups
const PART = 'The selection, or the whole sprite when nothing is selected';
const MENUS = {
  File: [['newDoc', 'New…'], ['generate', 'Generate…'], ['open', 'Open…', 'A project, a picture, a sprite sheet, an animated GIF or a .hex palette. Dropping a file on the window works too'], ['save', 'Save project'], 0,
    ['exportPng', 'Export frame as PNG…'], ['exportSheet', 'Export sprite sheet…', 'All frames in one PNG, plus JSON frame data'], ['exportGif', 'Export GIF…'], ['exportAll', 'Export everything (.zip)', 'Game-ready in one file: the sprite sheet with one row per tag, its JSON frame data, the project, and a PNG strip and a GIF for every tag']],
  Edit: [['undo', 'Undo'], ['redo', 'Redo'], 0, ['cut', 'Cut'], ['copy', 'Copy'], ['paste', 'Paste'], ['erase', 'Clear', 'Empties the selection, or the whole cel'], 0, ['selectAll', 'Select all'], ['deselect', 'Deselect'], ['invert', 'Invert selection', 'Selects everything that is not selected now']],
  // Scale, Rotate and Flip share one rule, so they share one hint
  Sprite: [['resize', 'Canvas size…'], ['scale', 'Scale…', PART], ['trim', 'Trim to the drawing', 'Crops away the empty border, looking at every frame'], 0,
    ['rotCW', 'Rotate 90° right', PART], ['rotCCW', 'Rotate 90° left', PART], ['flipH', 'Flip ↔', PART], ['flipV', 'Flip ↕', PART], 0,
    ['outline', 'Outline this cel', 'A one-pixel line in the primary colour around what is drawn on this layer of this frame'], ['replaceColour', 'Replace primary with secondary', 'Every pixel of the primary colour, on every frame and layer, becomes the secondary colour']],
  Palette: [['addColor', 'Add the primary colour'], ['palRamp', 'Add shades of the primary colour', 'Two shadows and two lights, hue-shifted the way hand-picked ramps are'], 0,
    ['palFromSprite', 'Palette from the sprite', 'Replaces the palette with the colours the sprite uses'], ['palSnap', 'Snap sprite to palette', 'Moves every pixel to the nearest palette colour'], ['palReduce', 'Reduce colours…'], 0,
    ['palOpen', 'Load a .hex or .gpl palette…'], ['palSave', 'Save palette as .hex']],
  View: [['zoomIn', 'Zoom in'], ['zoomOut', 'Zoom out'], ['fit', 'Fit to window'], 0, ['play', 'Play / pause'], ['testLevel', 'Test in level'], 0, ['keys', 'Keyboard shortcuts']],
};
$('menus').append(...Object.entries(MENUS).map(([title, items]) => {
  const d = el('details', { className: 'menu' }), head = el('summary', { textContent: title }), box = el('div');
  box.append(...items.map(it => {
    if (!it) return el('hr');
    const b = el('button', { title: it[2] || '' });
    b.dataset.do = it[0]; b.append(el('span', { textContent: it[1] }), el('kbd', { textContent: keyFor(it[0]) }));
    return b;
  }));
  d.append(head, box);
  d.ontoggle = () => { if (d.open) for (const o of document.querySelectorAll('.menu[open]')) if (o !== d) o.open = false; }; // one menu at a time
  head.onpointerenter = () => { if (document.querySelector('.menu[open]')) d.open = true; }; // with one open, the others open on hover
  return d;
}));
$('tools').append(...TOOLS.map(([id, icon, key, hint]) => {
  const b = el('button', { title: `${cap(id)} (${key})${hint ? ': ' + hint : ''}`, ariaLabel: id });
  b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${icon}"/></svg>`; b.dataset.do = id;
  return b;
}));
for (const id of ['undo', 'redo']) $(id).title = keyFor(id);
document.addEventListener('click', e => {
  for (const d of document.querySelectorAll('.menu[open]')) if (!d.firstChild.contains(e.target)) d.open = false; // any click but one on its own title closes a menu
  const b = e.target.closest('[data-do]');
  if (b) run(b.dataset.do);
});
for (const i of [0, 1]) { $('color' + i).oninput = e => { colors[i] = Core.hexToU32(e.target.value); }; setColor(i, colors[i]); }
$('name').onchange = e => { doc.name = e.target.value; autosave(); };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]); });
$('duration').onchange = e => { const ms = clamp(Math.round(+e.target.value) || 100, 10, 65535), [a, b] = selFrames(); edit(() => { doc.durations.fill(ms, a, b + 1); }); };
$('loop').onchange = e => { playTag = +e.target.value; refresh(); };
$('opacity').oninput = e => { doc.layers[li].opacity = +e.target.value; render(); autosave(); };
$('showGrid').onchange = $('onion').onchange = $('tile').onchange = $('mirrorX').onchange = $('mirrorY').onchange = render;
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
options('genScript', Object.keys(Presets.scripts));
$('genScript').onchange = genFields;
// a colour, a tick or a list redraws at once; a text box waits until it is finished
const genSoon = () => {
  if ($('gen').classList.contains('making')) {
    ++genAsked;
    heroBusy(true);
  }
  clearTimeout(genWait);
  genWait = setTimeout(genBuild, 120);
};
$('genOpts').addEventListener('input', e => { if (e.target.type !== 'text') genSoon(); });
$('genOpts').addEventListener('change', e => { if (e.target.type === 'text') genSoon(); });
$('genLoop').onchange = () => { heroPosition = 0; genShow(); };
for (const button of $('heroSections').children) button.onclick = () => heroSection(button);
$('heroOpen').onclick = openHero;
$('heroBackdrop').onclick = () => {
  const grid = $('heroStage').classList.toggle('checker');
  $('heroBackdrop').setAttribute('aria-pressed', grid);
  $('heroBackdrop').title = grid ? 'Show landscape' : 'Show transparency grid';
};
$('gen').addEventListener('close', () => clearTimeout(genTimer));
$('genSubject').onchange = genPreset;
$('genSize').onchange = $('genPalette').onchange = $('genCut').onchange = genDraw;
$('genWhat').onkeydown = e => { if (e.key === 'Enter') genRun(); };
genPreset();
// pinch or Ctrl+wheel zooms; a plain wheel scrolls the canvas as usual
$('viewport').addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY / 200), e); } }, { passive: false });

// Safari and the macOS app report a trackpad pinch as gesture events instead of a Ctrl+wheel
let pinch = 0;
$('viewport').addEventListener('gesturestart', e => { e.preventDefault(); pinch = zoom; });
$('viewport').addEventListener('gesturechange', e => { e.preventDefault(); setZoom(pinch * e.scale, e); });

const letGo = () => { spaceHeld = false; stage.classList.remove('grab'); };
addEventListener('keydown', e => {
  const t = e.target, k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey, menu = document.querySelector('.menu[open]');
  if (menu && k === 'escape') { menu.open = false; return; }
  if (drag || document.querySelector('dialog[open]') || e.altKey || t.matches('input[type=number], input[type=text], select')) return;
  if (!mod && t.matches('input, button, summary') && [' ', 'enter', 'arrowleft', 'arrowright'].includes(k)) return; // leave the focused control its own keys
  if (k === ' ' && !mod) { e.preventDefault(); if (!e.repeat) { spaceHeld = true; spaceUsed = false; stage.classList.add('grab'); } return; }
  if (!mod && sel && k.startsWith('arrow')) { // with a selection the arrows move it; without one, left and right step through the frames
    const n = e.shiftKey ? 8 : 1;
    e.preventDefault();
    return edit(() => ops.nudge(((k === 'arrowright') - (k === 'arrowleft')) * n, ((k === 'arrowdown') - (k === 'arrowup')) * n));
  }
  const name = mod ? (k === 'z' && e.shiftKey ? 'redo' : MOD_KEYS[k]) : KEYS[k];
  if (name) { e.preventDefault(); run(name); }
});
addEventListener('keyup', e => { if (e.key === ' ' && spaceHeld) { letGo(); if (!spaceUsed) run('play'); } });
addEventListener('blur', letGo);

setTool('pencil');
(async () => { // the last sprite comes back from the autosave; one from before IndexedDB is still in localStorage
  let text;
  try { text = await store('readonly', s => s.get('autosave')); } catch { /* storage blocked: start from what localStorage has, or blank */ }
  try { doc = parseProject(text ?? localStorage.getItem(KEY)); } catch { doc = makeDoc(32, 32); }
  refresh(); // fill the panels first so fit() measures the real viewport
  acts.fit();
  // keep fitting as the window changes size (or first becomes visible), until the user picks a zoom of their own
  new ResizeObserver(() => { if (zoom === fitted) acts.fit(); }).observe($('viewport'));
})();
