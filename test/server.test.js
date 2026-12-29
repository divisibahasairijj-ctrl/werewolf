const test = require('node:test'), assert = require('node:assert'), WebSocket = require('ws');
process.env.SPEED = '150';
const { server, rooms } = require('../server');
let url;
const T = n => 'token-for-testing-' + n;
function client(first) {
  const c = { all: [], ws: new WebSocket(url) };
  c.ws.on('open', () => c.ws.send(JSON.stringify(first)));
  c.ws.on('message', d => { const m = JSON.parse(d); c.all.push(m); c.last = m; c.on && c.on(m); });
  c.send = m => c.ws.send(JSON.stringify(m));
  c.until = async f => { for (let i = 0; i < 4000; i++) { const m = c.all.find(f); if (m) return m; await new Promise(r => setTimeout(r, 5)); } throw new Error('timed out; last ' + JSON.stringify(c.last)); };
  return c;
}
test.before(() => new Promise(r => server.listen(0, () => { url = `ws://127.0.0.1:${server.address().port}/ws`; r(); })));
test.after(() => { for (const r of rooms.values()) for (const s of r.seats) s.ws && s.ws.terminate(); server.close(); server.closeAllConnections(); setTimeout(() => process.exit(), 50); });
async function table(n) {
  const h = client({ m: 'create', name: 'P0', token: T(0) }), code = (await h.until(m => m.code)).code, cs = [h];
  for (let i = 1; i < n; i++) { const c = client({ m: 'join', code, name: 'P' + i, token: T(i) }); await c.until(m => m.code); cs.push(c); }
  return { code, cs };
}
const bot = c => { c.on = m => { const g = m.game; if (!g || !g.waiting.includes(g.you)) return; const me = g.players[g.you];
  const o = g.players.filter(p => !p.out && p.id !== g.you);
  c.send({ m: 'do', type: g.phase, v: { seat: [10 + 60 * me.id, 6], load: me.live ? 'live' : 'blank', aim: o[0].id, boss: null, nerve: Math.random() < .5, split: g.loot[0] && g.loot[0].id }[g.phase] }); }; };
test('five phones play a whole game and never receive a secret early', async () => {
  const { cs } = await table(5); cs.forEach(bot); cs[1].send({ m: 'start' }); cs[0].send({ m: 'start' });
  await Promise.all(cs.map(c => c.until(m => m.game && m.game.phase === 'over')));
  for (const c of cs) for (const m of c.all) if (m.game) for (const p of m.game.players) {
    if (p.id !== m.game.you && !['reveal', 'split', 'done', 'over'].includes(m.game.phase)) { assert.equal(p.load, null); assert.equal(p.duck, null); if (['load', 'aim'].includes(m.game.phase)) assert.equal(p.aim, null); }
  }
  assert.ok(!JSON.stringify(cs[1].all).includes(T(0)), 'tokens leak');
  const reveal = cs.map(c => c.all.find(m => m.game && m.game.phase === 'reveal').game.events); reveal.forEach(e => assert.deepEqual(e, reveal[0]));
});
test('a dropped phone is played for, and can come back to its seat', async () => {
  const { code, cs } = await table(3); bot(cs[0]); bot(cs[1]); cs[0].send({ m: 'start' });
  await cs[2].until(m => m.game); cs[2].ws.terminate();
  await cs[0].until(m => m.game && m.game.round >= 2);
  const back = client({ m: 'join', code, name: '', token: T(2) }); const m = await back.until(m => m.game);
  assert.equal(m.you, 2); assert.equal(m.seats[2].on, true); bot(back);
  await cs[0].until(m => m.game && m.game.phase === 'over');
});
test('a game where nobody touches their phone still ends', async () => { const { cs } = await table(2); cs[0].send({ m: 'start' }); await cs[0].until(m => m.game && m.game.phase === 'over'); });
test('bad joins are refused and junk does not crash the server', async () => {
  const { code, cs } = await table(8);
  assert.equal((await client({ m: 'join', code: 'AAAA', name: 'x', token: T(50) }).until(m => m.m === 'no')).why, 'code');
  assert.equal((await client({ m: 'join', code, name: 'x', token: T(51) }).until(m => m.m === 'no')).why, 'full');
  assert.equal((await client({ m: 'create', name: ' \u200b ', token: T(52) }).until(m => m.m === 'no')).why, 'name');
  cs[0].send({ m: 'start' }); await cs[0].until(m => m.game);
  assert.equal((await client({ m: 'join', code, name: 'x', token: T(53) }).until(m => m.m === 'no')).why, 'playing');
  const j = client({ m: 'create', name: 'J', token: T(54) }); await j.until(m => m.code);
  for (const x of ['nope', 'null', '[]', '{"m":"do"}', '{"m":"do","type":"boss","v":{"gun":"__proto__"}}']) j.ws.send(x);
  await new Promise(r => setTimeout(r, 50)); assert.equal(j.ws.readyState, 1);
  const base = url.replace('ws', 'http').replace('/ws', '');
  assert.equal((await fetch(base + '/server.js')).status, 404); assert.equal((await fetch(base + '/../package.json')).status, 404);
  assert.match(await (await fetch(base + '/qr/' + code + '.svg?at=https://x.example')).text(), /<svg/);
  assert.match(await (await fetch(base + '/')).text(), /window\.PLAY=1/);
});
