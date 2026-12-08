'use strict';
// Test level: walk the sprite around a small top-down field, driven by its tags.
// Tag names it looks for: idle, walk, attack, each optionally per direction (walk_N, walk_NE, walk_E ... walk_SW).
// Missing west-facing tags reuse the east-facing ones mirrored, the way most side-on sprites are drawn.
(() => {
  const VW = 240, VH = 150, SPEED = 55; // world size in sprite pixels, walking speed in pixels per second
  const game = $('game'), world = $('world'), wctx = world.getContext('2d'), buf = el('canvas', { width: VW, height: VH }), bctx = buf.getContext('2d');
  const DIRS8 = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  let ground, frames, me, keys, target, last, raf, feet, girth;

  function makeGround() { // grass with tufts, a T-shaped dirt path, and a pond, drawn once per opening
    const c = el('canvas', { width: VW, height: VH }), g = c.getContext('2d');
    let seed = 7;
    const rnd = () => (seed = seed * 1103515245 + 12345 >>> 0) / 4294967296;
    g.fillStyle = '#4f9a3a'; g.fillRect(0, 0, VW, VH);
    const path = (x, y) => (Math.abs(y - 88) < 9 + Math.sin(x / 9) * 1.5 && x > 20) || (Math.abs(x - 120) < 8 + Math.sin(y / 7) && y > 88);
    const pondDist = (x, y) => ((x - 205) / 28) ** 2 + ((y - 35) / 20) ** 2, pond = (x, y) => pondDist(x, y) < 1;
    for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
      const r = rnd();
      if (pond(x, y)) g.fillStyle = r < 0.08 ? '#8fd0ff' : pondDist(x, y) > 0.75 ? '#3f74c9' : '#3168c4';
      else if (path(x, y)) g.fillStyle = r < 0.12 ? '#7a5230' : r < 0.2 ? '#b98a57' : '#9b6b40';
      else g.fillStyle = r < 0.06 ? '#3d7f2d' : r < 0.1 ? '#6cb64a' : r < 0.103 ? '#f2d44a' : '#4f9a3a';
      g.fillRect(x, y, 1, 1);
    }
    return { canvas: c, blocked: pond };
  }

  function tagFor(name, dir) { // best tag for an action and direction, and whether to mirror it
    const find = n => doc.tags.find(t => t.name.toLowerCase() === n.toLowerCase());
    const east = dir.replace('W', 'E'), side = dir.includes('E') ? 'E' : dir.includes('W') ? 'W' : '', vert = dir.replace(/[EW]/, '');
    for (const [n, flip] of [[`${name}_${dir}`, false], [`${name}_${side}`, false], [`${name}_${vert}`, false], [`${name}_${east}`, dir !== east], [`${name}_E`, side === 'W'], [name, side === 'W']])
      if (!n.endsWith('_')) { const t = find(n); if (t) return { tag: t, flip }; }
    return null;
  }

  function open() {
    if (!doc.tags.length && doc.frames.length < 2) return alert('Draw a sprite first. With tags named idle, walk and attack the level plays them.');
    play(false);
    frames = doc.frames.map((_, i) => frameCanvas(i));
    // stand on the lowest visible pixel, not the canvas edge: generated sprites often have empty space under the feet
    feet = 0; let left = doc.w, right = 0;
    frames.forEach(c => {
      const a = c.getContext('2d').getImageData(0, 0, doc.w, doc.h).data;
      for (let i = 3; i < a.length; i += 4) if (a[i] > 127) { const p = i >> 2, x = p % doc.w, y = p / doc.w | 0; feet = Math.max(feet, y); if (c === frames[0]) { left = Math.min(left, x); right = Math.max(right, x); } }
    });
    if (doc.anchor) feet = doc.anchor.y; // a generated sprite says where its feet are; the lowest pixel of all frames may belong to a body lying down
    girth = Math.max(4, (right - left + 1) * 0.4);
    ground = makeGround();
    me = { x: 60, y: 110, dir: 'E', clock: 0, k: 0, action: null, jump: 0 };
    keys = new Set(); target = null; last = performance.now();
    game.showModal(); fit(); raf = requestAnimationFrame(step);
  }
  function fit() { const s = Math.max(1, Math.floor(Math.min((innerWidth - 40) / VW, (innerHeight - 110) / VH))); world.width = VW * s; world.height = VH * s; }

  function step(now) {
    if (!game.open) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let dx = (keys.has('arrowright') || keys.has('d')) - (keys.has('arrowleft') || keys.has('a')), dy = (keys.has('arrowdown') || keys.has('s')) - (keys.has('arrowup') || keys.has('w'));
    if (dx || dy) target = null;
    else if (target) { dx = target.x - me.x; dy = target.y - me.y; if (Math.hypot(dx, dy) < 1.5) { target = null; dx = dy = 0; } }
    const moving = !me.action && (dx || dy);
    if (moving) {
      const len = Math.hypot(dx, dy), nx = me.x + dx / len * SPEED * dt, ny = me.y + dy / len * SPEED * dt;
      if (!ground.blocked(nx, ny)) { me.x = clamp(nx, 8, VW - 8); me.y = clamp(ny, feet * 0.6, VH - 2); } else target = null;
      me.dir = DIRS8[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
    }
    if (me.jump) me.jump = Math.max(0, me.jump - dt);

    const want = me.action || (moving ? 'walk' : 'idle'), pick = tagFor(want, me.dir) || (want === 'idle' ? null : tagFor('idle', me.dir));
    const seq = pick ? Core.tagFrames(pick.tag) : want === 'walk' ? frames.map((_, i) => i) : [0];
    if (want !== me.playing) { me.playing = want; me.k = 0; me.clock = 0; }
    me.clock += dt * 1000;
    while (me.clock >= doc.durations[seq[me.k % seq.length]]) {
      me.clock -= doc.durations[seq[me.k % seq.length]]; me.k++;
      if (me.action && me.k >= seq.length) { me.action = null; break; } // one-shot moves end after one pass
    }
    const f = seq[me.k % seq.length], flip = pick?.flip ?? me.dir.includes('W');

    bctx.drawImage(ground.canvas, 0, 0);
    bctx.fillStyle = '#0005'; bctx.beginPath(); bctx.ellipse(Math.round(me.x), Math.round(me.y), girth, 3, 0, 0, 7); bctx.fill();
    const hop = Math.round(Math.sin(Math.min(1, me.jump / 0.45) * Math.PI) * 12);
    bctx.save(); bctx.translate(Math.round(me.x), Math.round(me.y) - hop); if (flip) bctx.scale(-1, 1);
    bctx.drawImage(frames[f], -(doc.anchor?.x ?? Math.round(doc.w / 2)), -feet - 1); bctx.restore();
    wctx.imageSmoothingEnabled = false; wctx.drawImage(buf, 0, 0, world.width, world.height);
    $('gameInfo').textContent = `${pick ? pick.tag.name + (pick.flip ? ' (mirrored)' : '') : 'no "' + want + '" tag: ' + (want === 'walk' ? 'all frames' : 'frame 1')} · facing ${me.dir}`;
    raf = requestAnimationFrame(step);
  }

  addEventListener('keydown', e => {
    if (!game.open) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { if (!me.jump) me.jump = 0.45; }
    else if (k === 'z' || k === 'j') { if (!me.action && tagFor('attack', me.dir)) me.action = 'attack'; }
    else if (k !== 'escape') keys.add(k);
    if (k !== 'escape') e.preventDefault();
  });
  addEventListener('keyup', e => keys?.delete(e.key.toLowerCase()));
  world.addEventListener('pointerdown', e => { const r = world.getBoundingClientRect(); target = { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; });
  game.addEventListener('close', () => cancelAnimationFrame(raf));
  addEventListener('resize', () => { if (game.open) fit(); });
  acts.testLevel = open;
  acts.closeLevel = () => game.close();
})();
