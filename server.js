'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const QR = require('qrcode');
const { Game, MAX_PLAYERS } = require('./rules');

const PORT = process.env.PORT || 7860;
const SPEED = Number(process.env.SPEED) || 1;          // tests run the clock faster
const SECONDS = { seat: 90, load: 40, aim: 40, boss: 20, nerve: 20, count: 3.4, reveal: 9, split: 20, done: 5 };
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';                // no vowels: no accidental words
const rooms = new Map();

/* ---------- files ---------- */
const TYPES = { html: 'text/html; charset=utf-8', png: 'image/png', js: 'text/javascript; charset=utf-8' };
const files = {};
function file(url, name, edit = s => s) {
  const disk = fs.readFileSync(path.join(__dirname, name)), raw = name.endsWith('.png') ? disk : Buffer.from(edit(disk.toString('utf8')));
  files[url] = { raw, gz: zlib.gzipSync(raw), type: TYPES[name.split('.').pop()], tag: '"' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"' };
}
file('/', 'ar.html', s => s.replace('<script src="viewmodel.js">', '<script>window.PLAY=1</script>\n<script src="viewmodel.js">').replace('</body>', '<script src="marker.js"></script>\n<script src="sense.js"></script>\n<script src="play.js"></script>\n</body>'));
for (const f of ['viewmodel.js', 'loot.js', 'marker.js', 'sense.js', 'play.js', 'marker.png']) file('/' + f, f);
file('/marker', 'marker.html');

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0], f = files[url], qr = /^\/qr\/([A-Z]{4})\.svg$/.exec(url);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  if (f) {
    const h = { 'Content-Type': f.type, 'Cache-Control': 'no-cache', ETag: f.tag, 'X-Content-Type-Options': 'nosniff', Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, h).end(); return; }
    const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (gz) h['Content-Encoding'] = 'gzip';
    res.writeHead(200, h).end(req.method === 'HEAD' ? undefined : gz ? f.gz : f.raw); return;
  }
  // the page says which address it was opened at: behind a tunnel or cloud host, this server can't tell
  const at = new URLSearchParams(req.url.split('?')[1]).get('at') || '';
  if (qr && /^https?:\/\/[\w.:-]{1,200}$/.test(at)) {
    const svg = await QR.toString(`${at}/#${qr[1]}`, { type: 'svg', margin: 2, errorCorrectionLevel: 'M' });
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(svg); return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
});

/* ---------- rooms ---------- */
// room: { code, seats: [{token, name, ws}], game, timer, ends, idle }
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const host = r => r.seats.findIndex(s => s.ws);
function broadcast(r) {
  const left = r.ends ? Math.max(0, r.ends - Date.now()) : null;
  r.seats.forEach((s, i) => send(s.ws, {
    m: 'state', code: r.code, you: i, host: host(r), left, seats: r.seats.map(x => ({ name: x.name, on: !!x.ws })), game: r.game ? r.game.view(i) : null,
  }));
}
function newCode() {
  for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += LETTERS[crypto.randomInt(LETTERS.length)]; if (!rooms.has(c)) return c; }
}
/** Starts the clock for the phase the game is now in. */
function clock(r) {
  clearTimeout(r.timer); r.ends = null;
  const s = r.game && SECONDS[r.game.phase]; if (!s) return;
  const ms = s * 1000 / SPEED; r.ends = Date.now() + ms;
  r.timer = setTimeout(() => { for (const i of r.game.pending()) r.game.auto(i); step(r); }, ms);
}
/** Moves on once everyone needed has answered; people who are gone are played for. */
function step(r) {
  const g = r.game, was = g.phase, turn = g.turn;
  if (!g.pending().length) { g.advance(); clock(r); } else if (was === 'split' && turn !== r.lastTurn) clock(r);
  r.lastTurn = g.turn;
  broadcast(r); absent(r);
}
function absent(r) {
  clearTimeout(r.gone); const g = r.game; if (!g) return;
  const p = g.pending(); if (!p.length || p.some(i => r.seats[i].ws) || !r.seats.some(s => s.ws)) return;
  r.gone = setTimeout(() => { if (r.game !== g) return; for (const i of g.pending()) if (!r.seats[i].ws) g.auto(i); step(r); }, 1500 / SPEED);
}
function leave(r, seat, ws) {
  if (seat.ws !== ws) return;                          // already back on a newer connection
  seat.ws = null; r.idle = Date.now();
  if (!r.game) setTimeout(() => { if (!seat.ws && !r.game) { r.seats = r.seats.filter(s => s !== seat); broadcast(r); } }, 20000 / SPEED);
  broadcast(r); absent(r);
}
setInterval(() => { for (const [c, r] of rooms) if (!r.seats.some(s => s.ws) && Date.now() - r.idle > 20 * 60e3) { clearTimeout(r.timer); clearTimeout(r.gone); rooms.delete(c); } }, 60e3).unref();

/* ---------- connections ---------- */
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 });
wss.on('connection', ws => {
  let room = null, seat = null, budget = 30;
  const refill = setInterval(() => { budget = Math.min(30, budget + 10); if (ws.dead) return ws.terminate(); ws.dead = true; ws.ping(); }, 10000);
  ws.on('pong', () => { ws.dead = false; });
  ws.on('error', () => {});
  ws.on('close', () => { clearInterval(refill); if (room) leave(room, seat, ws); });
  ws.on('message', data => {
    if (--budget < 0) return ws.close(1008, 'too fast');
    let m; try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!room) return enter(m);
    budget = Math.min(30, budget + .7);
    const i = room.seats.indexOf(seat), g = room.game;
    if (i < 0) return;
    if (m.m === 'start' && i === host(room) && (!g || g.phase === 'over')) {
      room.seats = room.seats.filter(s => s.ws);
      if (room.seats.length < 2) return broadcast(room);
      room.game = new Game(room.seats.map(s => s.name)); room.lastTurn = 0; clock(room); broadcast(room);
    } else if (m.m === 'seat' && g && g.phase !== 'seat' && Array.isArray(m.v)) {   // moved, or lined up late
      if (g.place(i, m.v)) broadcast(room);
    } else if (m.m === 'do' && g && g.input(i, m.type, m.v)) step(room);
  });
  function enter(m) {
    const fail = why => send(ws, { m: 'no', why });
    const name = String(m.name || '').replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, 14);
    const token = typeof m.token === 'string' && /^[\w-]{16,64}$/.test(m.token) ? m.token : null;
    if (!token) return fail('bad');
    let r;
    if (m.m === 'create') {
      if (!name) return fail('name');
      if (rooms.size >= 300) return fail('busy');
      r = { code: newCode(), seats: [], game: null, timer: null, idle: Date.now() }; rooms.set(r.code, r);
    } else if (m.m === 'join') {
      r = rooms.get(String(m.code || '').toUpperCase()); if (!r) return fail('code');
    } else return;
    let s = r.seats.find(x => x.token === token);
    if (s) { const old = s.ws; s.ws = ws; if (old && old !== ws) { send(old, { m: 'no', why: 'moved' }); old.close(); } }
    else {
      if (!name) return fail('name');
      if (r.game && r.game.phase !== 'over') return fail('playing');
      if (r.game) { r.game = null; r.ends = null; r.seats = r.seats.filter(x => x.ws); }
      if (r.seats.length >= MAX_PLAYERS) return fail('full');
      let n = name, k = 2; while (r.seats.some(x => x.name.toLowerCase() === n.toLowerCase())) n = `${name} ${k++}`;
      s = { token, name: n, ws }; r.seats.push(s);
    }
    room = r; seat = s; broadcast(r); absent(r);
  }
});
if (require.main === module) server.listen(PORT, () => console.log(`Dead Man's Split on http://localhost:${PORT}`));
module.exports = { server, rooms };
