#!/usr/bin/env node
'use strict';
// Local server: serves the editor, runs the bundled sprite scripts for it, and asks OpenRouter for pictures, so the OpenRouter key never reaches the web page.
// Run: node server.js   then open the address it prints. Generating needs OPENROUTER_API_KEY in the environment.
// PORT picks another port, IMAGE_MODEL another model from https://openrouter.ai/api/v1/images/models. Needs Node 20.15+.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { STILL, picture, png } = require('./gen.js'); // the model choice and the one place that talks to OpenRouter
const Core = require('./core.js'), Presets = require('./presets.js');
const JS = 'text/javascript; charset=utf-8', PAGES = { 'index.html': 'text/html; charset=utf-8', 'core.js': JS, 'presets.js': JS, 'app.js': JS, 'level.js': JS, 'hero-stage.png': 'image/png' }; // nothing else in this folder is served
const fail = (status, message) => Object.assign(new Error(message), { status });
let hosts = [];

async function posted(req) { // the JSON this app's own page sent
  // only this page may spend the key or run a script: without this check any other web site open in the browser could post here
  if (req.headers.origin !== `http://${req.headers.host}` || !/^application\/json\b/.test(req.headers['content-type'] || '')) throw fail(403, 'requests must come from the Pixel Sprite Forge page');
  let body = '';
  for await (const chunk of req) { body += chunk; if (body.length > 8192) throw fail(413, 'request too large'); }
  try { return JSON.parse(body); } catch { throw fail(400, 'request is not JSON'); }
}

async function generate(req) {
  const d = await posted(req);
  if (typeof d?.prompt !== 'string' || !d.prompt.trim() || d.prompt.length > 2000) throw fail(400, '"prompt" must be 1 to 2000 characters');
  if (!Number.isInteger(d.count) || d.count < 1 || d.count > 4) throw fail(400, '"count" must be a whole number, 1 to 4');
  // one request per picture, because many models only make one at a time; keep the ones that worked
  const tries = await Promise.allSettled(Array.from({ length: d.count }, () => picture(d.prompt))), done = tries.filter(t => t.status === 'fulfilled').map(t => t.value);
  if (!done.length) throw tries[0].reason;
  return { images: done.map(p => `data:${p.type};base64,${p.bytes.toString('base64')}`), cost: done.reduce((sum, p) => sum + p.cost, 0) };
}

async function script(req) { // a sprite script draws the sprites: free, and nothing leaves this computer
  const d = await posted(req), plain = v => ['string', 'number', 'boolean'].includes(typeof v) && String(v).length <= 200;
  // only the scripts presets.js lists can run, and only with the options it lists for them
  const known = Object.values(Presets.scripts).find(s => s.file === d?.file);
  if (!known) throw fail(400, '"file" must be one of the scripts in presets.js');
  if (!d.set || typeof d.set !== 'object' || !Object.entries(d.set).every(([k, v]) => Object.hasOwn(known.options, k) && plain(v))) throw fail(400, '"set" must hold only options presets.js lists for that script, as text, numbers or true/false');
  const file = path.join(__dirname, d.file);
  delete require.cache[require.resolve(file)]; // so a script edited while the server runs is read again
  try { return { sprites: (await require('./forge.js').script(file, d.set)).map(Core.serialize) }; } catch (err) { throw fail(400, err.message); } // an option the script cannot draw
}

// Draw the starter strip with the same poses and colours as the generator.
let portraits;
function heroLooks() {
  const maker = Presets.scripts['Hero Maker'], looks = Object.values(maker.looks);
  const w = looks.length * 32, strip = new Uint32Array(w * 32);
  looks.forEach((look, i) => {
    const d = require('./' + maker.file)(require('./draw.js'), look, true);
    Core.blit(strip, w, 32, Core.composite(d.frames[0], d.layers, 64, 64), 64, 64, i * 32 - 16, -30);
  });
  return png(strip, w, 32);
}

const server = http.createServer(async (req, res) => {
  const send = (status, type, body) => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(body); };
  try {
    // a web site that points its own name at 127.0.0.1 arrives with that name in Host, so only local names get in
    if (!hosts.includes(req.headers.host)) throw fail(403, `open this app at http://${hosts[0]}`);
    const name = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
    if (req.method === 'POST' && name === 'api/generate') return send(200, 'application/json', JSON.stringify(await generate(req)));
    if (req.method === 'POST' && name === 'api/script') return send(200, 'application/json', JSON.stringify(await script(req)));
    if (req.method === 'GET' && name === 'heroes.png') return send(200, 'image/png', portraits ??= heroLooks());
    if (req.method !== 'GET' || !Object.hasOwn(PAGES, name)) throw fail(404, 'not found');
    send(200, PAGES[name], fs.readFileSync(path.join(__dirname, name)));
  } catch (err) { send(err.status || 500, 'application/json', JSON.stringify({ error: err.message })); }
});
server.listen(Number(process.env.PORT ?? 8787), '127.0.0.1', () => { // this computer only
  const { port } = server.address();
  hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
  console.log(`Pixel Sprite Forge: http://${hosts[0]}  (${process.env.OPENROUTER_API_KEY ? `key found, Generate uses ${STILL}` : 'OPENROUTER_API_KEY is not set, so Generate will not work yet'})`);
});
