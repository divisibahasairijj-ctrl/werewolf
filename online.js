'use strict';
// "npm run online": runs the game inside a GitHub Codespace and shows the link to share.
const QR = require('qrcode');
const { server, rooms } = require('./server');
const PORT = 7860, name = process.env.CODESPACE_NAME, domain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || 'app.github.dev';
if (!name) { console.error('This command is for GitHub Codespaces. On your own computer use:  npm run play'); process.exit(1); }
const url = `https://${name}-${PORT}.${domain}`, wait = ms => new Promise(r => setTimeout(r, ms));
const isPublic = async () => { try { const r = await fetch(url + '/marker.png', { redirect: 'manual', signal: AbortSignal.timeout(8000) }); return r.status === 200 && /image/.test(r.headers.get('content-type')); } catch { return false; } };

server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? 'The game is already running in another terminal. Close that one first.' : e.message); process.exit(1); });
server.listen(PORT, async () => {
  if (!await isPublic()) {
    console.log('\nThe game is running. One more step so phones can open it:\n\n  1. Open the PORTS tab, next to this terminal.\n  2. Right-click port 7860, then Port Visibility, then Public.\n\nWaiting for that…');
    for (let i = 0; i < 40 && !await isPublic(); i++) await wait(3000);
  }
  const ok = await isPublic();
  console.log('\n' + await QR.toString(url, { type: 'terminal', small: true }));
  console.log(`  ${url}\n`);
  console.log(ok ? '  Checked: the link is public.\n' : '  Couldn\'t confirm the link is public. Check step 2 above, then try it on a phone.\n');
  console.log('  iPad:   open the link, tap "This is the iPad in the middle", lay it flat with the brightness up.');
  console.log('  Phones: open the link on one phone and start a table. Friends then scan the code on that phone.');
  console.log('  If GitHub shows a warning page first, tap Continue. Press Ctrl+C here to stop.\n');
  // a codespace goes to sleep when its terminal is quiet, so say something while people are playing
  setInterval(() => { const n = [...rooms.values()].reduce((s, r) => s + r.seats.filter(x => x.ws).length, 0); if (n) console.log(`${new Date().toISOString().slice(11, 16)} UTC  ${n} playing`); }, 4 * 60e3);
});
