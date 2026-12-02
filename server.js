#!/usr/bin/env node
'use strict';
// Local server: serves the editor and asks OpenRouter for pictures, so the OpenRouter key never reaches the web page.
// Run: node server.js   then open the address it prints. Generating needs OPENROUTER_API_KEY in the environment.
// PORT picks another port, IMAGE_MODEL another model from https://openrouter.ai/api/v1/images/models. Needs Node 20.15+.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { STILL, picture } = require('./gen.js'); // the model choice and the one place that talks to OpenRouter
const JS = 'text/javascript; charset=utf-8', PAGES = { 'index.html': 'text/html; charset=utf-8', 'core.js': JS, 'presets.js': JS, 'app.js': JS, 'level.js': JS }; // nothing else in this folder is served
const fail = (status, message) => Object.assign(new Error(message), { status });
let hosts = [];

async function generate(req) {
  // only this page may spend the key: without this check any other web site open in the browser could post here
  if (req.headers.origin !== `http://${req.headers.host}` || !/^application\/json\b/.test(req.headers['content-type'] || '')) throw fail(403, 'requests must come from the Pixel Sprite Forge page');
  let body = '', d;
  for await (const chunk of req) { body += chunk; if (body.length > 8192) throw fail(413, 'request too large'); }
  try { d = JSON.parse(body); } catch { throw fail(400, 'request is not JSON'); }
  if (typeof d?.prompt !== 'string' || !d.prompt.trim() || d.prompt.length > 2000) throw fail(400, '"prompt" must be 1 to 2000 characters');
  if (!Number.isInteger(d.count) || d.count < 1 || d.count > 4) throw fail(400, '"count" must be a whole number, 1 to 4');
  // one request per picture, because many models only make one at a time; keep the ones that worked
  const tries = await Promise.allSettled(Array.from({ length: d.count }, () => picture(d.prompt))), done = tries.filter(t => t.status === 'fulfilled').map(t => t.value);
  if (!done.length) throw tries[0].reason;
  return { images: done.map(p => `data:${p.type};base64,${p.bytes.toString('base64')}`), cost: done.reduce((sum, p) => sum + p.cost, 0) };
}

const server = http.createServer(async (req, res) => {
  const send = (status, type, body) => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(body); };
  try {
    // a web site that points its own name at 127.0.0.1 arrives with that name in Host, so only local names get in
    if (!hosts.includes(req.headers.host)) throw fail(403, `open this app at http://${hosts[0]}`);
    const name = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
    if (req.method === 'POST' && name === 'api/generate') return send(200, 'application/json', JSON.stringify(await generate(req)));
    if (req.method !== 'GET' || !Object.hasOwn(PAGES, name)) throw fail(404, 'not found');
    send(200, PAGES[name], fs.readFileSync(path.join(__dirname, name)));
  } catch (err) { send(err.status || 500, 'application/json', JSON.stringify({ error: err.message })); }
});
server.listen(Number(process.env.PORT ?? 8787), '127.0.0.1', () => { // this computer only
  const { port } = server.address();
  hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
  console.log(`Pixel Sprite Forge: http://${hosts[0]}  (${process.env.OPENROUTER_API_KEY ? `key found, Generate uses ${STILL}` : 'OPENROUTER_API_KEY is not set, so Generate will not work yet'})`);
});
