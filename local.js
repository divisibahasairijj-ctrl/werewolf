'use strict';
// "npm run play": runs the game on this computer and opens a temporary https link to it.
// Phones only allow the camera and compass on https pages, so a plain local address won't do.
const fs = require('fs');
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

(async () => {
  if (!fs.existsSync(cf.bin)) {
    console.log('First time only: downloading Cloudflare\'s tunnel program…');
    try { await cf.install(cf.bin); } catch (e) { fail('The download failed. Check your internet connection and try again.', e); }
  }
  // only this computer can reach the port directly; everyone else comes through the link
  await new Promise(r => server.listen(Number(process.env.PORT) || 0, '127.0.0.1', r));
  server.on('error', e => fail('The game could not start.', e));
  console.log('Opening your link…');
  tunnel = cf.Tunnel.quick(`http://127.0.0.1:${server.address().port}`);
  let log = '';
  tunnel.on('stderr', d => { log = (log + d).slice(-1500); });
  tunnel.on('error', e => { if (!tunnel.process || tunnel.process.exitCode !== null || !tunnel.process.pid) fail('The tunnel program could not start.', e); });
  tunnel.on('exit', () => { if (!closing) fail('The link closed. Run "npm run play" again; you will get a new link.\n' + log); });
  const slow = setTimeout(() => fail('No link after 60 seconds. Check your internet connection. Some office, school and VPN networks block tunnels; a phone hotspot usually works.\n' + log), 60000);
  const url = await new Promise(r => tunnel.once('url', r));
  clearTimeout(slow);
  let ready = false;
  await wait(4000);                                    // asking for a brand new address too early makes networks remember it as missing
  for (let i = 0; i < 10 && !ready; i++) { try { ready = (await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(5000) })).ok; } catch {} if (!ready) await wait(2500); }
  console.log('\n' + await QR.toString(url, { type: 'terminal', small: true }));
  console.log(`  ${url}\n`);
  if (!ready) console.log('  The link is made but not answering from this computer yet. Try it on your phone in a minute.\n');
  console.log('  iPad:   scan this, tap "This is the iPad in the middle", lay it flat with the brightness up.');
  console.log('  Phones: scan this with one phone and start a table. Friends then scan the code on that phone.');
  console.log('  Keep this window open and the laptop awake. Press Ctrl+C to stop.');
})().catch(e => fail('Something went wrong.', e));
