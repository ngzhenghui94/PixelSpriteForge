'use strict';
// Pure pixel logic, no DOM: loaded by index.html and by test.js (node).
// A cel is a Uint32Array over RGBA bytes, so a pixel reads 0xAABBGGRR (little-endian, true on every browser target).
const Core = (() => {
  const hexToU32 = hex => { const n = parseInt(hex.slice(1), 16); return (0xff000000 | (n & 0xff) << 16 | (n & 0xff00) | n >>> 16) >>> 0; };
  const u32ToHex = c => '#' + ((c & 255) << 16 | (c & 0xff00) | c >> 16 & 255).toString(16).padStart(6, '0');

  function line(x0, y0, x1, y1, plot) { // Bresenham
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    for (let err = dx + dy; ;) {
      plot(x0, y0);
      if (x0 === x1 && y0 === y1) return;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  function constrain(x0, y0, x1, y1, square) { // Shift-drag end point: squares and circles, or lines snapped to 0/45/90 degrees
    const dx = x1 - x0, dy = y1 - y0, ax = Math.abs(dx), ay = Math.abs(dy), m = Math.max(ax, ay);
    if (!square && ax > 2 * ay) return [x1, y0];
    if (!square && ay > 2 * ax) return [x0, y1];
    return [x0 + (dx < 0 ? -m : m), y0 + (dy < 0 ? -m : m)];
  }

  function rect(x0, y0, x1, y1, filled, plot) {
    if (x0 > x1) [x0, x1] = [x1, x0];
    if (y0 > y1) [y0, y1] = [y1, y0];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++)
      if (filled || x === x0 || x === x1 || y === y0 || y === y1) plot(x, y);
  }

  function ellipse(x0, y0, x1, y1, filled, plot) { // fits the dragged box, so even sizes work too
    if (x0 > x1) [x0, x1] = [x1, x0];
    if (y0 > y1) [y0, y1] = [y1, y0];
    const rx = (x1 - x0 + 1) / 2, ry = (y1 - y0 + 1) / 2, cx = x0 + rx, cy = y0 + ry;
    const inside = (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++)
      if (inside(x, y) && (filled || !(inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1)))) plot(x, y);
  }

  function floodFill(px, w, x, y, color) {
    const target = px[y * w + x], stack = [y * w + x];
    if (target === color) return;
    while (stack.length) {
      const i = stack.pop();
      if (px[i] !== target) continue;
      px[i] = color;
      const cx = i % w;
      if (cx > 0) stack.push(i - 1);
      if (cx < w - 1) stack.push(i + 1);
      if (i >= w) stack.push(i - w);
      if (i < px.length - w) stack.push(i + w);
    }
  }

  function flip(px, w, h, horizontal) {
    const out = new Uint32Array(px.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      out[y * w + x] = horizontal ? px[y * w + w - 1 - x] : px[(h - 1 - y) * w + x];
    return out;
  }

  function resize(px, w, h, nw, nh, ox = 0, oy = 0) { // crop or extend; the old picture's top-left corner lands on (ox, oy)
    const out = new Uint32Array(nw * nh);
    blit(out, nw, nh, px, w, h, ox, oy);
    return out;
  }

  function rotate(px, w, h, cw) { // a quarter turn; the result is h wide and w tall
    const out = new Uint32Array(px.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[cw ? x * h + h - 1 - y : (w - 1 - x) * h + y] = px[y * w + x];
    return out;
  }

  function stretch(px, w, h, nw, nh) { // any new size, nearest neighbour so pixels stay sharp
    const out = new Uint32Array(nw * nh);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) out[y * nw + x] = px[Math.floor(y * h / nh) * w + Math.floor(x * w / nw)];
    return out;
  }

  function outline(px, w, h, color) { // a one-pixel line on the empty pixels that touch the drawing; pixels on the canvas edge have no room for one
    const out = px.slice(), solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[y * w + x] >>> 24 >= 128;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) out[y * w + x] = color;
    return out;
  }

  // Pixel-perfect strokes: b is the last point drawn and a the one before. When the new point sits diagonally from a,
  // b was the corner of an L and comes out again, so a 1-pixel line never gets a double-thick elbow.
  const corner = (a, b, x, y) => !!a && Math.abs(a.x - x) === 1 && Math.abs(a.y - y) === 1 && ((b.x === a.x && b.y === y) || (b.x === x && b.y === a.y));

  // A lighter (steps > 0) or darker shade of a colour. Shadows drift toward purple and lights toward yellow, the way hand-picked ramps do
  function tone(hex, steps) {
    if (!steps) return hex;
    const lim = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let l = (max + min) / 2, s = d ? d / (1 - Math.abs(2 * l - 1) || 1) : 0, h = 60 * (!d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
    const turn = lim(((steps < 0 ? 255 : 50) - h + 540) % 360 - 180, -70, 70), n = Math.abs(steps); // capped, or skin shadows turn pink
    h = (h + turn * Math.min(1, n * 0.1) + 360) % 360;
    l = lim(l + steps * 0.09, 0.04, 0.96); s = lim(s + (steps < 0 ? 0.04 : -0.06) * n, 0, 1);
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h / 60 % 2 - 1)), m = l - c / 2, k = h / 60 | 0;
    const rgb = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k % 6];
    return '#' + rgb.map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
  }
  const shade = (c, steps) => c >>> 24 ? (hexToU32(tone(u32ToHex(c), steps)) & 0xffffff | c & 0xff000000) >>> 0 : c; // the same for a pixel; keeps its transparency

  function paletteText(text) { // colours from a palette file: Lospec .hex (one rrggbb per line) or GIMP .gpl (r g b per line). Untrusted input
    const out = [];
    for (const line of String(text).split(/\r?\n/)) {
      const hex = /^\s*#?([0-9a-f]{6})\s*$/i.exec(line), rgb = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(\s|$)/.exec(line);
      const c = hex ? '#' + hex[1].toLowerCase() : rgb && rgb.slice(1, 4).every(v => v < 256) ? '#' + rgb.slice(1, 4).map(v => (+v).toString(16).padStart(2, '0')).join('') : null;
      if (c && !out.includes(c) && out.length < PALETTE_MAX) out.push(c);
    }
    return out;
  }

  function crop(px, w, r) {
    const out = new Uint32Array(r.w * r.h);
    for (let j = 0; j < r.h; j++) out.set(px.subarray((r.y + j) * w + r.x, (r.y + j) * w + r.x + r.w), j * r.w);
    return out;
  }

  function blit(dst, dw, dh, src, sw, sh, ox, oy) { // transparent source pixels leave dst alone
    for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
      const x = ox + i, y = oy + j, c = src[j * sw + i];
      if (c && x >= 0 && y >= 0 && x < dw && y < dh) dst[y * dw + x] = c;
    }
  }

  // ---- selections that are not boxes: { x, y, w, h, mask }, where mask[j * w + i] is set for each selected pixel of the box ----
  function tight(full, w, h) { // a whole-canvas mask cut down to the box around what it selects; null when that is nothing
    let x0 = w, x1 = -1, y0 = -1, y1 = 0;
    for (let i = 0; i < w * h; i++) if (full[i]) { const x = i % w; y1 = i / w | 0; if (y0 < 0) y0 = y1; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    if (x1 < 0) return null;
    const r = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, mask = new Uint8Array(r.w * r.h);
    for (let j = 0; j < r.h; j++) mask.set(full.subarray((y0 + j) * w + x0, (y0 + j) * w + x0 + r.w), j * r.w);
    return { ...r, mask };
  }
  function wand(px, w, h, x, y, joined) { // the pixels coloured like (x, y): the patch that touches it, or with joined false every one of them
    const full = new Uint8Array(w * h), target = px[y * w + x], stack = [y * w + x];
    if (!joined) px.forEach((c, i) => { if (c === target) full[i] = 1; });
    else while (stack.length) {
      const i = stack.pop();
      if (full[i] || px[i] !== target) continue;
      full[i] = 1;
      const cx = i % w;
      if (cx > 0) stack.push(i - 1);
      if (cx < w - 1) stack.push(i + 1);
      if (i >= w) stack.push(i - w);
      if (i < px.length - w) stack.push(i + w);
    }
    return tight(full, w, h);
  }
  function lasso(points, w, h) { // a freehand outline [{ x, y }, ...] closed back to its start: the pixels it passes over and everything inside
    if (points.length < 3) return null;
    const full = new Uint8Array(w * h), mark = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) full[y * w + x] = 1; }, next = i => points[(i + 1) % points.length];
    points.forEach((a, i) => line(a.x, a.y, next(i).x, next(i).y, mark));
    for (let y = 0; y < h; y++) { // inside: between the 1st and 2nd crossing of each row, the 3rd and 4th, and so on
      const xs = [];
      points.forEach((a, i) => { const b = next(i); if ((a.y <= y) !== (b.y <= y)) xs.push(a.x + (y - a.y) / (b.y - a.y) * (b.x - a.x)); });
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(w - 1, Math.floor(xs[k + 1])); x++) full[y * w + x] = 1;
    }
    return tight(full, w, h);
  }
  function invert(sel, w, h) { // everything on the canvas that is not selected
    const full = new Uint8Array(w * h).fill(1);
    for (let j = 0; j < sel.h; j++) for (let i = 0; i < sel.w; i++) {
      const x = sel.x + i, y = sel.y + j;
      if (x >= 0 && y >= 0 && x < w && y < h && (!sel.mask || sel.mask[j * sel.w + i])) full[y * w + x] = 0;
    }
    return tight(full, w, h);
  }
  function edges(sel) { // a selection's outline as an SVG path in pixel units, one stroke per straight stretch
    if (!sel.mask) return `M${sel.x} ${sel.y}h${sel.w}v${sel.h}h${-sel.w}z`;
    const on = (i, j) => i >= 0 && j >= 0 && i < sel.w && j < sel.h && !!sel.mask[j * sel.w + i], d = [];
    const runs = (outer, inner, edge, cmd) => { // edge(a, b): does the outline pass here; cmd(a, from, length): the stroke for one run
      for (let a = 0; a <= outer; a++) for (let b = 0, from = -1; b <= inner; b++) {
        const hit = b < inner && edge(a, b);
        if (hit && from < 0) from = b;
        if (!hit && from >= 0) { d.push(cmd(a, from, b - from)); from = -1; }
      }
    };
    runs(sel.h, sel.w, (j, i) => on(i, j) !== on(i, j - 1), (j, i, n) => `M${sel.x + i} ${sel.y + j}h${n}`);
    runs(sel.w, sel.h, (i, j) => on(i, j) !== on(i - 1, j), (i, j, n) => `M${sel.x + i} ${sel.y + j}v${n}`);
    return d.join('');
  }

  function sheetLayout(count, cols, w, h) { // cols <= 0 means one row
    cols = Math.min(count, cols > 0 ? cols : count);
    const rows = Math.ceil(count / cols);
    return { cols, rows, width: cols * w, height: rows * h, frames: Array.from({ length: count }, (_, i) => ({ x: i % cols * w, y: Math.floor(i / cols) * h, w, h })) };
  }

  function tagRows(tags, count, w, h) { // one row per tag, for sheets that game engines read row by row; null unless the tags cover every frame once, in order
    let at = 0;
    for (const t of tags) { if (t.from !== at) return null; at = t.to + 1; }
    if (!tags.length || at !== count) return null;
    const cols = Math.max(...tags.map(t => t.to - t.from + 1));
    return { cols, rows: tags.length, width: cols * w, height: tags.length * h, frames: tags.flatMap((t, r) => Array.from({ length: t.to - t.from + 1 }, (_, i) => ({ x: i * w, y: r * h, w, h }))) };
  }

  function lzw(indices) { // GIF-flavoured LZW with 8-bit symbols
    const clear = 256, eoi = 257, bytes = [], dict = new Map();
    let size = 9, next = eoi + 1, cur = 0, bits = 0, prefix = indices[0];
    const emit = code => { cur |= code << bits; bits += size; while (bits >= 8) { bytes.push(cur & 255); cur >>= 8; bits -= 8; } };
    emit(clear);
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i], key = prefix << 8 | k;
      if (dict.has(key)) { prefix = dict.get(key); continue; }
      emit(prefix);
      if (next < 4096) { dict.set(key, next++); if (next > 1 << size && size < 12) size++; }
      else { emit(clear); dict.clear(); next = eoi + 1; size = 9; }
      prefix = k;
    }
    emit(prefix); emit(eoi);
    if (bits) bytes.push(cur & 255);
    return bytes;
  }

  function gif(frames, w, h, delaysMs) { // looping animated GIF, one delay per frame; palette index 0 is transparent
    const table = new Uint8Array(768), index = new Map();
    let exact = true;
    scan: for (const f of frames) for (const c of f) {
      const rgb = c & 0xffffff;
      if (c >>> 24 < 128 || index.has(rgb)) continue;
      if (index.size === 255) { exact = false; break scan; }
      index.set(rgb, index.size + 1);
    }
    // shortcut: more than 255 colours snaps to a 6x6x6 colour cube, add real quantisation if gradients ever matter
    if (exact) for (const [rgb, i] of index) table.set([rgb & 255, rgb >> 8 & 255, rgb >> 16], i * 3);
    else for (let i = 0; i < 216; i++) table.set([(i / 36 | 0) * 51, (i / 6 % 6 | 0) * 51, i % 6 * 51], (i + 1) * 3);
    const q = v => Math.round(v / 51);
    const lookup = c => c >>> 24 < 128 ? 0 : exact ? index.get(c & 0xffffff) : 1 + q(c & 255) * 36 + q(c >> 8 & 255) * 6 + q(c >> 16 & 255);

    const out = [], u16 = n => out.push(n & 255, n >> 8 & 255), text = s => out.push(...[...s].map(ch => ch.charCodeAt(0)));
    text('GIF89a'); u16(w); u16(h); out.push(0xf7, 0, 0);
    for (const b of table) out.push(b);
    out.push(0x21, 0xff, 11); text('NETSCAPE2.0'); out.push(3, 1, 0, 0, 0);
    frames.forEach((f, n) => {
      // GIF counts in hundredths of a second, and browsers slow anything under 2 down to 10
      out.push(0x21, 0xf9, 4, 0x09); u16(Math.max(2, Math.round(delaysMs[n] / 10))); out.push(0, 0); // 0x09: clear to background after each frame + transparency on
      out.push(0x2c); u16(0); u16(0); u16(w); u16(h); out.push(0, 8);
      const data = lzw(Uint8Array.from(f, lookup));
      for (let i = 0; i < data.length; i += 255) { const n = Math.min(255, data.length - i); out.push(n); for (let j = 0; j < n; j++) out.push(data[i + j]); }
      out.push(0);
    });
    out.push(0x3b);
    return new Uint8Array(out);
  }

  // ---- zip, for the editor's "export everything". Stored, not squeezed: PNGs and GIFs are already packed ----
  const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
  const crc32 = bytes => { let c = -1; for (const b of bytes) c = CRC[(c ^ b) & 255] ^ c >>> 8; return ~c >>> 0; };
  function zip(files) { // [{ name, data: Uint8Array }]; names may hold folders, as in "gifs/walk.gif"
    const u16 = n => [n & 255, n >> 8 & 255], u32 = n => [n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24], parts = [], dir = [];
    let at = 0;
    for (const f of files) {
      const name = new TextEncoder().encode(f.name);
      // version 2.0, UTF-8 names, stored, 1 January 1980, checksum, size twice (packed and unpacked are the same), name length, no extra field
      const meta = [...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc32(f.data)), ...u32(f.data.length), ...u32(f.data.length), ...u16(name.length), ...u16(0)];
      parts.push(Uint8Array.from([0x50, 0x4b, 3, 4, ...meta]), name, f.data);
      dir.push(Uint8Array.from([0x50, 0x4b, 1, 2, ...u16(20), ...meta, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(at)]), name);
      at += 30 + name.length + f.data.length;
    }
    const size = dir.reduce((n, p) => n + p.length, 0);
    parts.push(...dir, Uint8Array.from([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(size), ...u32(at), 0, 0]));
    const out = new Uint8Array(at + size + 22);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }

  function unlzw(data, min, n) { // the reverse of lzw, for any code size a GIF may use
    const clear = 1 << min, eoi = clear + 1, out = new Uint8Array(n), prefix = new Uint16Array(4096), suffix = new Uint8Array(4096), stack = new Uint8Array(4097);
    let size = min + 1, next = eoi + 1, prev = -1, first = 0, cur = 0, bits = 0, o = 0, i = 0;
    while (o < n) {
      while (bits < size && i < data.length) { cur |= data[i++] << bits; bits += 8; }
      if (bits < size) break;
      const code = cur & (1 << size) - 1;
      cur >>>= size; bits -= size;
      if (code === clear) { size = min + 1; next = eoi + 1; prev = -1; continue; }
      if (code === eoi || code > next) break; // a code past the next free slot means a damaged file
      if (prev < 0) { out[o++] = first = prev = code; continue; }
      let top = 0, c = code;
      if (code === next) { stack[top++] = first; c = prev; } // the one code that is used before it is defined
      while (c > eoi) { stack[top++] = suffix[c]; c = prefix[c]; }
      stack[top++] = first = c;
      if (next < 4096) { prefix[next] = prev; suffix[next++] = first; if (next === 1 << size && size < 12) size++; }
      prev = code;
      while (top && o < n) out[o++] = stack[--top];
    }
    return out;
  }
  function ungif(b) { // every frame of a GIF as a whole picture, the way a viewer would show it. Untrusted input: sizes are checked before anything is allocated
    const u16 = p => b[p] | b[p + 1] << 8, bad = () => { throw new Error('not a GIF this app can read'); };
    if (b.length < 14 || b[0] !== 71 || b[1] !== 73 || b[2] !== 70) bad();
    const w = u16(6), h = u16(8), frames = [], delays = [];
    if (!w || !h || w > 4096 || h > 4096) bad();
    const table = (flags, p) => flags & 0x80 ? [b.subarray(p, p + (3 << (flags & 7) + 1)), p + (3 << (flags & 7) + 1)] : [null, p];
    let [global, p] = table(b[10], 13), canvas = new Uint32Array(w * h), clearTo = -1, wait = 100, dispose = 0;
    while (p < b.length && b[p] !== 0x3b) {
      if (b[p] === 0x21) { // extension; only the one that carries timing, transparency and what to do after the frame matters
        if (b[p + 1] === 0xf9) { dispose = b[p + 3] >> 2 & 7; wait = u16(p + 4) * 10 || 100; clearTo = b[p + 3] & 1 ? b[p + 6] : -1; }
        p += 2;
        while (b[p]) p += b[p] + 1;
        p++;
      } else if (b[p] === 0x2c) {
        const fx = u16(p + 1), fy = u16(p + 3), fw = u16(p + 5), fh = u16(p + 7), lace = b[p + 9] & 0x40;
        if (fx + fw > w || fy + fh > h || frames.length >= 1024) bad();
        let local;
        [local, p] = table(b[p + 9], p + 10);
        const colours = local || global || bad(), min = b[p++], data = [], before = dispose === 3 ? canvas.slice() : null, rows = [];
        if (min < 2 || min > 8) bad();
        while (b[p]) { for (let i = 1; i <= b[p]; i++) data.push(b[p + i]); p += b[p] + 1; }
        p++;
        if (lace) for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let y = start; y < fh; y += step) rows.push(y);
        unlzw(data, min, fw * fh).forEach((c, i) => {
          const y = i / fw | 0;
          if (c !== clearTo && c * 3 + 2 < colours.length) canvas[(fy + (lace ? rows[y] : y)) * w + fx + i % fw] = (0xff000000 | colours[c * 3 + 2] << 16 | colours[c * 3 + 1] << 8 | colours[c * 3]) >>> 0;
        });
        frames.push(canvas.slice()); delays.push(wait);
        if (dispose === 2) for (let y = fy; y < fy + fh; y++) canvas.fill(0, y * w + fx, y * w + fx + fw);
        if (before) canvas = before;
        clearTo = -1; dispose = 0;
      } else bad();
    }
    if (!frames.length) bad();
    return { w, h, frames, delays };
  }

  function composite(cels, layers, w, h) { // flatten one frame's layers, bottom first (the editor does this with a canvas instead)
    const out = new Uint32Array(w * h);
    layers.forEach((l, i) => {
      if (!l.visible) return;
      for (let p = 0; p < out.length; p++) {
        const s = cels[i][p], d = out[p], sa = (s >>> 24) / 255 * l.opacity, da = (d >>> 24) / 255 * (1 - sa), a = sa + da;
        if (!sa) continue;
        const mix = shift => Math.round(((s >> shift & 255) * sa + (d >> shift & 255) * da) / a) << shift;
        out[p] = sa === 1 ? s : (Math.round(a * 255) << 24 | mix(16) | mix(8) | mix(0)) >>> 0;
      }
    });
    return out;
  }

  function scale(px, w, h, n) { // nearest neighbour, so pixels stay sharp
    const out = new Uint32Array(w * n * h * n);
    for (let y = 0; y < h * n; y++) for (let x = 0; x < w * n; x++) out[y * w * n + x] = px[(y / n | 0) * w + (x / n | 0)];
    return out;
  }

  // ---- pixelate: turn a big picture (AI output, concept art) into a clean sprite ----
  const rgbDist = (a, b) => Math.abs((a & 255) - (b & 255)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a >> 16 & 255) - (b >> 16 & 255));
  function removeBackground(px, w, h, tolerance, holes = 0) { // clears what touches the border and looks like the commonest border colour
    const out = px.slice(), count = new Map();
    let bg = 0, best = 0;
    for (let x = 0; x < w; x++) for (const y of [0, h - 1]) count.set(px[y * w + x], (count.get(px[y * w + x]) || 0) + 1);
    for (let y = 0; y < h; y++) for (const x of [0, w - 1]) count.set(px[y * w + x], (count.get(px[y * w + x]) || 0) + 1);
    for (const [c, n] of count) if (n > best) { best = n; bg = c; }
    if (bg >>> 24 < 128) return out; // already transparent
    const seen = new Uint8Array(w * h), stack = [];
    for (let i = 0; i < w * h; i++) { const x = i % w, y = i / w | 0; if (x === 0 || y === 0 || x === w - 1 || y === h - 1) stack.push(i); }
    while (stack.length) {
      const i = stack.pop();
      if (seen[i] || rgbDist(px[i], bg) > tolerance) continue;
      seen[i] = 1; out[i] = 0;
      const x = i % w;
      if (x > 0) stack.push(i - 1);
      if (x < w - 1) stack.push(i + 1);
      if (i >= w) stack.push(i - w);
      if (i < w * h - w) stack.push(i + w);
    }
    // background the border cannot reach, like the gap between a bow and its string. Patches smaller than `holes` pixels stay: those are highlights
    const tight = Math.min(tolerance, 40);
    for (let i = 0; holes && i < w * h; i++) {
      if (seen[i] || rgbDist(px[i], bg) > tight) continue;
      const patch = [i];
      seen[i] = 1;
      for (let k = 0; k < patch.length; k++) {
        const j = patch[k], x = j % w;
        for (const n of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) if (n >= 0 && n < w * h && !seen[n] && rgbDist(px[n], bg) <= tight) { seen[n] = 1; patch.push(n); }
      }
      if (patch.length >= holes) for (const j of patch) out[j] = 0;
    }
    return out;
  }
  function shrink(px, w, h, nw, nh) { // each new pixel is the average of its block, see-through when most of the block is. Taking the commonest colour instead came out dark and blotchy: outlines are the most uniform thing in a picture, so they won the vote
    const out = new Uint32Array(nw * nh);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      const x0 = Math.floor(x * w / nw), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / nw)), y0 = Math.floor(y * h / nh), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / nh));
      let n = 0, r = 0, g = 0, b = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
        const c = px[yy * w + xx];
        if (c >>> 24 >= 128) { n++; r += c & 255; g += c >> 8 & 255; b += c >> 16 & 255; }
      }
      if (n * 2 >= (x1 - x0) * (y1 - y0)) out[y * nw + x] = (0xff000000 | Math.round(b / n) << 16 | Math.round(g / n) << 8 | Math.round(r / n)) >>> 0;
    }
    return out;
  }
  function quantize(px, n) { // median cut down to n colours; transparent stays transparent
    const counts = new Map();
    for (const c of px) if (c >>> 24 >= 128) counts.set(c, (counts.get(c) || 0) + 1);
    const ch = (c, k) => c >> (8 * k) & 255;
    let boxes = [[...counts.keys()]];
    while (boxes.length < n) {
      let pick = -1, widest = 0, axis = 0;
      boxes.forEach((b, i) => {
        if (b.length < 2) return;
        for (let k = 0; k < 3; k++) { // a loop, not Math.max(...list): a generated animation has more colours than a call can take as arguments
          let lo = 255, hi = 0;
          for (const c of b) { const v = ch(c, k); if (v < lo) lo = v; if (v > hi) hi = v; }
          if (hi - lo > widest) { widest = hi - lo; pick = i; axis = k; }
        }
      });
      if (pick < 0) break; // fewer distinct colours than n
      const b = boxes[pick].sort((p, q) => ch(p, axis) - ch(q, axis)), mid = b.length >> 1;
      boxes.splice(pick, 1, b.slice(0, mid), b.slice(mid));
    }
    const palette = boxes.map(b => {
      let n = 0; const s = [0, 0, 0];
      for (const c of b) { const k = counts.get(c); n += k; for (let j = 0; j < 3; j++) s[j] += ch(c, j) * k; }
      return (0xff000000 | Math.round(s[2] / n) << 16 | Math.round(s[1] / n) << 8 | Math.round(s[0] / n)) >>> 0;
    });
    return remap(px, palette);
  }
  function remap(px, palette) { // every pixel moves to the nearest palette colour; transparent stays transparent
    const near = new Map();
    return Uint32Array.from(px, c => {
      if (c >>> 24 < 128) return 0;
      if (!near.has(c)) near.set(c, palette.reduce((a, p) => rgbDist(p, c) < rgbDist(a, c) ? p : a));
      return near.get(c);
    });
  }
  function bounds(px, w, h) { // smallest box around everything that is not transparent; the whole picture when nothing is
    let x0 = w, x1 = -1, y0 = -1, y1 = 0;
    for (let i = 0; i < w * h; i++) if (px[i] >>> 24 >= 128) { const x = i % w; y1 = i / w | 0; if (y0 < 0) y0 = y1; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    return x1 < 0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  // ---- animation: each frame has its own duration; a tag names a frame range and how it loops ----
  const DIRS = ['forward', 'reverse', 'pingpong'];
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  function timing(d, n) { // untrusted input, so say what is wrong; files from before durations only have fps
    const bad = m => { throw new Error(m); };
    let durations = Array(n).fill(Math.round(1000 / (int(d.fps, 1, 60) ? d.fps : 8)));
    if (d.durations !== undefined) {
      if (!Array.isArray(d.durations) || d.durations.length !== n || !d.durations.every(v => int(v, 10, 65535))) bad(`"durations" must list ${n} whole numbers of milliseconds, 10 to 65535`);
      durations = d.durations.slice();
    }
    if (d.tags !== undefined && (!Array.isArray(d.tags) || d.tags.length > 256)) bad('"tags" must be a list of at most 256 tags');
    const tags = (d.tags || []).map((t, i) => {
      if (!t || typeof t.name !== 'string' || !int(t.from, 0, n - 1) || !int(t.to, t.from, n - 1)) bad(`tag ${i + 1} needs a "name", and "from" and "to" frame numbers counted from 0, from <= to <= ${n - 1}`);
      if (t.direction !== undefined && !DIRS.includes(t.direction)) bad(`tag ${i + 1} "direction" must be one of ${DIRS.join(', ')}`);
      return { name: t.name.slice(0, 40), from: t.from, to: t.to, direction: t.direction || 'forward' };
    });
    return { durations, tags };
  }
  function tagFrames(t) { // play order; ping-pong does not show its end frames twice
    const up = Array.from({ length: t.to - t.from + 1 }, (_, i) => t.from + i);
    return t.direction === 'reverse' ? up.reverse() : t.direction === 'pingpong' ? [...up, ...up.slice(1, -1).reverse()] : up;
  }
  // a frame inserted at `at` joins the tag of the frame before it, and later tags move along
  const tagsInsert = (tags, at) => tags.map(t => ({ ...t, from: t.from >= at ? t.from + 1 : t.from, to: t.to >= at - 1 ? t.to + 1 : t.to }));
  const tagsRemove = (tags, at) => tags.map(t => ({ ...t, from: t.from > at ? t.from - 1 : t.from, to: t.to >= at ? t.to - 1 : t.to })).filter(t => t.to >= t.from);
  // sheet JSON shared by the editor and forge.js; per-frame "duration" and "tags" follow Aseprite's names
  // "anchor" is the point inside each frame that stays put: the feet, or the middle of a vehicle. Only generated sprites have one
  const sheetData = (doc, s, image) => ({ image, columns: s.cols, rows: s.rows, anchor: doc.anchor, frames: s.frames.map((r, i) => ({ ...r, duration: doc.durations[i] })), tags: doc.tags });

  const MAX = 512, PALETTE_MAX = 256; // largest canvas side, most colours in a palette
  function b64(px) {
    const u = new Uint8Array(px.buffer, px.byteOffset, px.byteLength);
    if (u.toBase64) return u.toBase64();
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  const serialize = doc => JSON.stringify({ app: 'Pixel Sprite Forge', version: 2, ...doc, frames: doc.frames.map(f => f.map(b64)) });
  function parseProject(text) { // project files and localStorage are untrusted: check every size before using it
    const d = JSON.parse(text), bad = () => { throw new Error('not a Pixel Sprite Forge project'); };
    if (!d || !int(d.w, 1, MAX) || !int(d.h, 1, MAX) || !Array.isArray(d.layers) || !int(d.layers.length, 1, 64) || !Array.isArray(d.frames) || !int(d.frames.length, 1, 1024)) bad();
    return {
      name: typeof d.name === 'string' ? d.name.slice(0, 60) : 'sprite', w: d.w, h: d.h, ...timing(d, d.frames.length),
      layers: d.layers.map((l, i) => ({ name: String(l?.name ?? `Layer ${i + 1}`).slice(0, 40), visible: l?.visible !== false, opacity: Number.isFinite(l?.opacity) ? Math.max(0, Math.min(1, l.opacity)) : 1 })),
      frames: d.frames.map(f => {
        if (!Array.isArray(f) || f.length !== d.layers.length) bad();
        return f.map(s => {
          if (typeof s !== 'string') bad();
          if (Uint8Array.fromBase64) {
            const bytes = Uint8Array.fromBase64(s);
            if (bytes.length !== d.w * d.h * 4) bad();
            return new Uint32Array(bytes.buffer);
          }
          const raw = atob(s);
          if (raw.length !== d.w * d.h * 4) bad();
          const bytes = new Uint8Array(raw.length);
          for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
          return new Uint32Array(bytes.buffer);
        });
      }),
      palette: Array.isArray(d.palette) ? d.palette.filter(c => /^#[0-9a-f]{6}$/i.test(c)).slice(0, PALETTE_MAX) : null, // null: caller picks a default
      ...(int(d.anchor?.x, 0, d.w) && int(d.anchor?.y, 0, d.h) && { anchor: { x: d.anchor.x, y: d.anchor.y } }),
    };
  }

  return { MAX, PALETTE_MAX, DIRS, hexToU32, u32ToHex, line, constrain, rect, ellipse, floodFill, flip, resize, rotate, stretch, outline, corner, tone, shade, paletteText, crop, blit, wand, lasso, invert, edges, sheetLayout, tagRows, gif, ungif, zip, composite, scale, removeBackground, shrink, quantize, remap, bounds, timing, tagFrames, tagsInsert, tagsRemove, sheetData, serialize, parseProject };
})();
if (typeof module !== 'undefined') module.exports = Core;
