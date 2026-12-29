'use strict';
// "npm run play": runs the game on this computer and opens a temporary https link to it.
// Phones only allow the camera and compass on https pages, so a plain local address won't do.
const fs = require('fs'), https = require('https');
const QR = require('qrcode');
const { server } = require('./server');
let cf;
try { cf = require('cloudflared'); } catch { console.error('One step is missing. Run this first:  npm install'); process.exit(1); }

const wait = ms => new Promise(r => setTimeout(r, ms));
const fail = (why, e) => { console.error('\n' + why + (e && e.message ? '\n(' + e.message + ')' : '')); process.exit(1); };
let tunnel = null, closing = false;
function stop() { if (closing) return; closing = true; console.log('\nTable closed.'); if (tunnel) tunnel.stop(); setTimeout(() => process.exit(0), 300); }
process.on('SIGINT', stop); process.on('SIGTERM', stop);
process.on('exit', () => { if (tunnel) try { tunnel.stop(); } catch {} });

/** Makes a link using one kind of connection. Resolves to the address once Cloudflare has really connected, or to null. */
function open(port, protocol) {
  return new Promise(done => {
    const t = tunnel = cf.Tunnel.quick(`http://127.0.0.1:${port}`, { '--protocol': protocol });
    let url = null, up = false, log = '';
    const end = ok => { clearTimeout(timer); if (ok) { t.live = true; done({ url }); } else { t.dropped = true; t.stop(); done({ url: null, log }); } };
    const timer = setTimeout(() => end(false), 30000);
    const both = () => { if (url && up) end(true); };
    t.on('url', u => { url = url || u; both(); });
    t.on('stderr', d => { log = (log + d).slice(-1500); if (/Registered tunnel connection/i.test(d)) { up = true; both(); } });
    t.on('error', e => { log += e.message; if (!t.live && !t.dropped && (!t.process || !t.process.pid)) end(false); });
    t.on('exit', () => { if (closing || t.dropped) return; if (!t.live) return end(false); fail('The link closed. Run "npm run play" again; you will get a new link.\n' + log); });
  });
}
const get = (u, h) => fetch(u, { headers: h, signal: AbortSignal.timeout(5000) });
/** Asks public address books directly. The laptop's own lookup comes last: asking it too early makes a router remember "no such address". */
async function lookup(host) {
  for (const book of ['https://1.1.1.1/dns-query', 'https://8.8.8.8/resolve']) try {
    const r = await (await get(`${book}?name=${host}&type=A`, { accept: 'application/dns-json' })).json(), a = (r.Answer || []).find(x => x.type === 1); return a ? a.data : 'none';
  } catch {}
  return null;                                         // this network blocks both
}
/** Opens the page at a known address, without any lookup. */
const direct = (ip, host) => new Promise(done => {
  const r = https.get({ host: ip, servername: host, path: '/marker', headers: { host }, timeout: 6000 }, x => { x.resume(); done(x.statusCode); });
  r.on('timeout', () => r.destroy()); r.on('error', () => done(0));
});
async function check(url) {
  const host = new URL(url).hostname; let ip = null, code = 0;
  for (let i = 0; i < 12; i++) {
    await wait(i ? 2500 : 5000); ip = await lookup(host); if (ip === null) break;
    if (ip !== 'none') { code = await direct(ip, host); if (code === 200) break; }
  }
  if (ip === null) await wait(15000);
  let here = false; for (let i = 0; i < 3 && !here; i++) { try { here = (await get(url + '/marker')).ok; } catch {} if (!here) await wait(1500); }
  if (here) return null;
  if (code === 200) return 'The link works, but this network\'s address lookup can\'t find it.\n  On each phone and the iPad: use mobile data, or set the Wi-Fi\'s DNS to 1.1.1.1, then open the link again.';
  if (ip === null) return 'This computer couldn\'t check the link. Try it on a phone using mobile data.';
  if (ip === 'none') return 'Cloudflare hasn\'t published the link yet. Give it two minutes. If it still fails, stop with Ctrl+C and run this again.';
  return `The link isn't reaching this computer (code ${code || 'none'}). Turn off any VPN, or connect this computer to a phone hotspot, then run this again.`;
}

(async () => {
  if (!fs.existsSync(cf.bin)) {
    console.log('First time only: downloading Cloudflare\'s tunnel program…');
    try { await cf.install(cf.bin); } catch (e) { fail('The download failed. Check your internet connection and try again.', e); }
  }
  // only this computer can reach the port directly; everyone else comes through the link
  server.on('error', e => fail('The game could not start.', e));
  await new Promise(r => server.listen(Number(process.env.PORT) || 0, '127.0.0.1', r));
  const port = server.address().port;
  console.log('Opening your link…');
  let r = await open(port, 'http2');
  if (!r.url) { console.log('That didn\'t connect. Trying another way…'); r = await open(port, 'quic'); }
  if (!r.url) fail('This network is blocking the link. Turn off any VPN, or connect this computer to a phone hotspot, then run this again.\n\nDetails:\n' + r.log);
  console.log('Connected. Checking that it opens (up to a minute)…');
  const trouble = await check(r.url);
  console.log('\n' + await QR.toString(r.url, { type: 'terminal', small: true }));
  console.log(`  ${r.url}\n`);
  console.log(trouble ? '  NOTE: ' + trouble + '\n' : '  Checked: the link is working.\n');
  console.log('  iPad:   scan this, tap "This is the iPad in the middle", lay it flat with the brightness up.');
  console.log('  Phones: scan this with one phone and start a table. Friends then scan the code on that phone.');
  console.log('  Keep this window open and the laptop awake. Press Ctrl+C to stop.');
})().catch(e => fail('Something went wrong.', e));
