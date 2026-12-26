/* The multiplayer layer: runs only when the page comes from server.js. */
{
const A = window.__ar, st = A.st, $ = id => document.getElementById(id);
const PLAY = window.PLAY = {};
const css = document.createElement('style');
css.textContent = `
#cash,#ammo,:has(>#cash):not(body){display:none}#cross{opacity:0;transition:opacity .3s}body.aiming #cross{opacity:1}
#intro{overflow-y:auto;place-items:safe center;padding:16px}#intro .in{width:min(100%,400px);gap:10px;min-width:0}
#intro input{width:100%;min-height:52px;border-radius:12px;border:2px solid #fff4;background:#2a1a12;color:var(--ink);font:700 18px "Work Sans",system-ui,sans-serif;padding:0 14px;text-align:center}
#intro input:focus{outline:3px solid var(--brass)}
#intro .btn{width:100%}#code{letter-spacing:.3em;text-transform:uppercase}
.err{color:#ff9d8a!important;font-weight:700;min-height:1.45em}
.lobby .qr{width:min(56vw,30vh,230px);min-width:130px;margin:0 auto;border-radius:14px;overflow:hidden;background:#fff}.lobby .qr img{display:block;width:100%}
.lobby .big{font:400 46px/1 Rye,Georgia,serif;letter-spacing:.12em;color:var(--brass)}
.lobby ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.lobby li{background:#2a1a12;border-radius:99px;padding:6px 14px;font-weight:700}
.off{opacity:.45}
#crew{position:fixed;top:calc(max(10px,env(safe-area-inset-top)) + 46px);left:10px;right:10px;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:5px;pointer-events:none}
#crew .pick{pointer-events:auto;cursor:pointer;outline:2px solid var(--brass);outline-offset:-1px}#crew .pick:active{background:var(--brass);color:#2a1606}
#crew button{font:inherit;color:inherit;text-align:left;border:0;min-height:44px;background:#000a;border-radius:9px;padding:4px 8px;font-size:13px;line-height:1.35;border-left:3px solid #0000}
#crew .me{background:#3a2519e6}#crew .boss{border-color:var(--brass)}#crew .on-me{background:#8c1d10e6}#crew .out{opacity:.4}
#crew b{display:flex;justify-content:space-between;gap:6px}#crew b span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#crew .w{color:#ff8a70;letter-spacing:1px}
#crew small{font-size:13px;color:var(--dim);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dock{align-items:stretch;width:min(100%,430px)}
.dock .say{pointer-events:auto;background:#1a0d08d9;border-radius:14px;padding:10px 12px;max-width:min(78vw,340px)}
.dock h2{font-size:21px}.dock p{margin:3px 0 0;font-size:15px;color:var(--dim)}.dock .lines{color:var(--ink)}
.dock .btns{display:flex;flex-wrap:wrap;gap:8px;max-width:min(66vw,340px)}
.dock .btns .btn{min-width:0;flex:1 1 auto}
.time{height:5px;border-radius:3px;background:#fff2;overflow:hidden;margin-top:8px}.time i{display:block;height:100%;width:100%;background:var(--brass);transform-origin:0 0}
#pop{position:fixed;left:50%;transform:translateX(-50%);z-index:4;background:#1a0d08f2;border:2px solid var(--brass);border-radius:16px;padding:10px 12px;text-align:center;width:max-content;max-width:calc(100vw - 24px);animation:pop .16s ease-out}
#pop[hidden]{display:none}#pop h2{font-size:22px;overflow-wrap:anywhere}#pop div{display:flex;gap:8px;margin-top:8px}#pop .btn{flex:1;min-width:92px;min-height:48px}
#pop::after{content:"";position:absolute;left:50%;margin-left:-9px;border:9px solid #0000}#pop.up::after{top:100%;border-top-color:var(--brass)}#pop.down::after{bottom:100%;border-bottom-color:var(--brass)}
@keyframes pop{from{opacity:0;transform:translateX(-50%) scale(.85)}}@media(prefers-reduced-motion:reduce){#pop{animation:none}}
#count{position:fixed;inset:0;display:grid;place-items:center;font:400 150px/1 Rye,Georgia,serif;color:#fff;text-shadow:0 4px 24px #000;pointer-events:none}
#hurt{position:fixed;inset:0;background:radial-gradient(#0000 25%,#c0180c);opacity:0;pointer-events:none;transition:opacity 1.6s}
.tag{position:fixed;transform:translate(-50%,0);background:#000b;color:var(--brass);font-weight:700;font-size:14px;border-radius:99px;padding:1px 9px;pointer-events:none}
.tag.can{background:var(--brass);color:#2a1606}
.score{display:grid;gap:4px;margin-top:6px}.score div{display:flex;justify-content:space-between;gap:10px;padding:4px 10px;border-radius:8px;background:#2a1a12}.score div:first-child{background:var(--brass);color:#2a1606;font-weight:700}
@media(max-height:700px){.lobby .big{font-size:34px}.lobby li{padding:3px 11px;font-size:14px}.lobby ul{gap:5px}}
@media(max-height:520px) and (orientation:landscape){#intro .lobby{width:100%;max-width:700px;grid-template-columns:200px 1fr;align-items:center}.lobby>p:first-child{grid-column:1/-1}.lobby .qr{grid-row:2/span 5;width:190px}}
body:is([data-phase=over],[data-phase=seat]) #crew{display:none}
@media(max-height:520px){#crew{right:auto;width:46vw}body[data-phase=reveal] #crew{display:none}.score{grid-template-columns:1fr 1fr}body[data-phase=over] .dock{width:auto}body[data-phase=over] .dock .say{width:min(72vw,560px);max-width:none}.score div:first-child{grid-column:1/-1}body:not([data-phase=split]) #crew:has(:nth-child(7)){width:60vw;grid-template-columns:repeat(3,1fr)}.dock .say{padding:7px 10px}}`;
document.head.appendChild(css);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const crew = el('div'), hurt = el('div'), count = el('div'), tags = el('div');
crew.id = 'crew'; hurt.id = 'hurt'; count.id = 'count';
document.body.insertBefore(crew, $('intro')); document.body.insertBefore(tags, $('intro')); document.body.insertBefore(count, $('intro')); document.body.insertBefore(hurt, $('intro'));
const pop = el('div'); pop.id = 'pop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); document.body.insertBefore(pop, $('intro'));
const sense = new SENSE.Sensor();
const kv = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let token = kv.get('dms-token');
if (!token) { token = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); kv.set('dms-token', token); }

/* ---------- connection ---------- */
let ws = null, S = null, code = null, tries = 0, endsAt = 0, span = 1, joined = false;
const send = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const act = (type, v) => send({ m: 'do', type, v });
function connect(first) {
  const sock = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  sock.onopen = () => { tries = 0; send({ ...first, token }); };
  sock.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.m === 'no') return refused(m.why);
    if (m.m === 'state') { joined = true; code = m.code; if (location.hash !== '#' + code) history.replaceState(null, '', '#' + code); state(m); }
  };
  sock.onclose = () => {
    if (ws !== sock) return;
    if (!joined) { if (!$('err').textContent) problem('Can\'t reach the table. Check your connection and try again.'); return; }
    A.msg('Connection lost. Rejoining…');
    setTimeout(() => { if (joined && ws === sock) connect({ m: 'join', code, name: kv.get('dms-name') || '' }); }, Math.min(5000, 400 * 2 ** tries++));
  };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { awake(); if (joined && ws && ws.readyState > 1) { tries = 0; connect({ m: 'join', code, name: kv.get('dms-name') || '' }); } } });
const WHY = { name: 'Type your name first.', code: 'No table with that code. Check the letters.', playing: 'That table is mid-game. Join when it ends.', full: 'That table is full (8 players).', busy: 'Too many tables right now. Try again soon.', moved: 'You joined from another tab, so this one stopped.', bad: 'Something went wrong. Reload the page.' };
function refused(why) { const sock = ws; ws = null; joined = false; S = null; sock && sock.close(); home(); problem(WHY[why] || WHY.bad); }
function problem(t) { const e = $('err'); if (e) e.textContent = t; }
let wake; async function awake() { try { if (joined || wake) wake = await navigator.wakeLock.request('screen'); } catch {} }

/* ---------- first screen and lobby ---------- */
const intro = $('intro').querySelector('.in');
function home() {
  paint(null); $('intro').style.display = 'grid'; intro.className = 'in';
  const inv = /^#([A-Za-z]{4})$/.exec(location.hash), h = el('h1', '', 'Dead Man\'s Split');
  const name = el('input'); name.id = 'name'; name.maxLength = 14; name.placeholder = 'Your name'; name.autocomplete = 'off'; name.setAttribute('aria-label', 'Your name'); name.value = kv.get('dms-name') || '';
  const c = el('input'); c.id = 'code'; c.maxLength = 4; c.placeholder = 'CODE'; c.autocomplete = 'off'; c.autocapitalize = 'characters'; c.setAttribute('aria-label', 'Table code'); c.value = inv ? inv[1].toUpperCase() : '';
  const go = async m => {
    problem(''); A.au();
    const n = name.value.trim(); if (!n) { problem(WHY.name); name.focus(); return; }
    if (m === 'join' && !/^[a-z]{4}$/i.test(c.value.trim())) { problem('Type the 4-letter table code.'); c.focus(); return; }
    kv.set('dms-name', n); [...intro.querySelectorAll('button')].forEach(b => b.disabled = true);
    sense.start(); await A.openCam(); awake();                        // still inside the tap, so phones allow it
    [...intro.querySelectorAll('button')].forEach(b => b.disabled = false);
    connect({ m, name: n, code: c.value.trim().toUpperCase() });
  };
  const join = el('button', 'btn', 'Join table'), make = el('button', 'btn', 'Start a new table'), err = el('p', 'err'); err.id = 'err'; err.setAttribute('role', 'alert');
  (inv ? join : make).classList.add('fire'); join.onclick = () => go('join'); make.onclick = () => go('create');
  const note = el('p', 'note', 'The game uses your camera as the background. The picture never leaves your phone.'); note.id = 'camnote';
  intro.replaceChildren(h, el('p', '', 'Sit in a circle. One person starts a table, everyone else joins it.'), name, ...(inv ? [c, join, make] : [make, c, join]), err, note);
}
function lobby(m) {
  $('intro').style.display = 'grid'; intro.className = 'in lobby';
  const url = location.origin + '/#' + m.code, mine = m.host === m.you, n = m.seats.length;
  if (!intro.dataset.code || intro.dataset.code !== m.code || !$('seats')) {
    intro.dataset.code = m.code;
    const q = el('div', 'qr'), img = el('img'); img.src = '/qr/' + m.code + '.svg'; img.alt = 'QR code to join this table'; q.append(img);
    const share = el('button', 'btn', navigator.share ? 'Send the link' : 'Copy the link');
    share.onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'Dead Man\'s Split', url }); else { await navigator.clipboard.writeText(url); share.textContent = 'Copied'; } } catch {} };
    const ul = el('ul'); ul.id = 'seats'; const start = el('button', 'btn fire'); start.id = 'start'; start.onclick = () => send({ m: 'start' });
    const w = el('p'); w.id = 'waitmsg';
    intro.replaceChildren(el('p', '', 'Friends scan this with their phone camera, or type the code'), q, el('div', 'big', m.code), share, ul, start, w);
  }
  $('seats').replaceChildren(...m.seats.map((s, i) => el('li', s.on ? '' : 'off', s.name + (i === m.you ? ' (you)' : ''))));
  $('start').style.display = mine ? '' : 'none'; $('start').disabled = n < 2; $('start').textContent = n < 2 ? 'Waiting for friends' : `Start with ${n} players`;
  $('waitmsg').textContent = mine ? (n === 2 ? 'Works with 2, but it\'s best with 4 or more.' : '') : `Waiting for ${m.seats[m.host] ? m.seats[m.host].name : 'the host'} to start.`;
}

/* ---------- in the game ---------- */
let prev = null, seen = 0, key = '';
const who = i => i === S.game.you ? 'you' : S.game.players[i].name;
const Who = i => i === S.game.you ? 'You' : S.game.players[i].name;
const price = x => x.k === 'med' ? 'Heals 1' : `$${x.v}k`;
function line(e) {
  if (e.t === 'swing') return `${Who(e.a)} made ${who(e.g)} aim at ${who(e.b)} instead.`;
  if (e.t === 'duck') return `${Who(e.a)} hit the floor.`;
  if (e.t === 'shot') return `${Who(e.a)} shot ${who(e.b)}!`;
  if (e.t === 'click') return `${Who(e.a)} fired a blank at ${who(e.b)}.`;
  if (e.t === 'miss') return `${Who(e.a)} fired over ${who(e.b)}'s head.`.replace('you\'s', 'your');
  if (e.t === 'out') return e.a === S.game.you ? 'You are out.' : `${Who(e.a)} is out.`;
  if (e.t === 'take') return e.k === 'med' ? `${Who(e.a)} took the bandages.` : `${Who(e.a)} took $${e.v}k.`;
}
/** The reveal in a few lines, however many people are playing. */
function recap(ev) {
  const cap = t => t[0].toUpperCase() + t.slice(1), all = t => ev.filter(e => e.t === t), out = [];
  for (const b of new Set(all('shot').map(e => e.b))) out.push(cap(names(all('shot').filter(e => e.b === b).map(e => who(e.a)))) + ` shot ${who(b)}!`);
  for (const e of all('miss')) out.push(line(e));
  if (all('click').length) out.push(cap(names(all('click').map(e => who(e.a)))) + ` fired ${all('click').length > 1 ? 'blanks' : 'a blank'}.`);
  if (all('duck').length) out.push(cap(names(all('duck').map(e => who(e.a)))) + ' hit the floor.');
  for (const e of all('out')) out.push(line(e));
  return out;
}
function state(m) {
  S = m; span = m.left && (!prev || !prev.g || !m.game || prev.g.phase !== m.game.phase || prev.g.turn !== m.game.turn) ? m.left : span;
  endsAt = m.left == null ? 0 : performance.now() + m.left;
  if (!m.game) { paint(null); lobby(m); prev = { g: null }; return; }
  $('intro').style.display = 'none'; delete intro.dataset.code;
  effects(prev && prev.g, m.game); paint(m); prev = { g: m.game };
  if (m.game.phase === 'split') A.layLoot(m.game.loot.slice(0, 15), crew.getBoundingClientRect().bottom + 8, $('dock').getBoundingClientRect().top - 8);
}
/** Moves the hand and gun to match what just happened. */
function effects(a, g) {
  const me = g.players[g.you], fresh = !a || a.round !== g.round || g.phase === 'load' && a.phase === 'over';
  if (fresh) { seen = 0; st.load = null; st.cocked = false; if (!a || g.round === 1) A.clearLoot(); }
  st.duck = me.duck === true && ['nerve', 'count', 'reveal'].includes(g.phase);
  st.low = me.out || ['split', 'done', 'over'].includes(g.phase);
  if (me.load && !st.load && ['load', 'aim', 'boss', 'nerve', 'count'].includes(g.phase)) A.loadGun(me.load);
  if (g.phase === 'reveal' && a && a.phase !== 'reveal') {
    if (st.load && !me.duck) A.fireGun(); st.load = null; st.cocked = false;
    if (me.hit) { hurt.style.transition = 'none'; hurt.style.opacity = 1; requestAnimationFrame(() => requestAnimationFrame(() => { hurt.style.transition = ''; hurt.style.opacity = 0; })); try { navigator.vibrate && navigator.vibrate([200, 80, 300]); } catch {} }
  }
  for (const e of g.events.slice(seen)) if (e.t === 'take') { A.grab(e.id, e.a === g.you); A.msg(line(e)); }
  seen = g.events.length;
  if (g.phase !== 'split' && g.phase !== 'done') A.clearLoot();
  if (a && a.phase !== g.phase && g.waiting.includes(g.you)) { A.clk(0, .5); try { navigator.vibrate && navigator.vibrate(40); } catch {} }
}
PLAY.tapLoot = g => { if (S && S.game && S.game.phase === 'split' && S.game.turn === S.game.you) act('split', g.userData.id); };

// Tapping a player's card picks them. Handled on the list itself, because the cards are redrawn whenever anyone acts.
let choose = null;                                     // { ids, pick } while this player has to pick someone
const pickCard = t => { const c = t && t.closest && t.closest('#crew [data-p]'), i = c ? +c.dataset.p : -1; if (choose && choose.ids.includes(i)) { A.au(); choose.pick(i); } };
crew.addEventListener('pointerup', e => pickCard(document.elementFromPoint(e.clientX, e.clientY)));
crew.addEventListener('click', e => { if (e.detail === 0) pickCard(e.target); });   // keyboard and screen readers
function ask(ids, pick, say) { choose = { ids, say, pick: (i, sure) => { if (sense.yaw != null && table && (sure || Math.abs(sense.pitch) < 40)) table.learn(i, sense.yaw, sure); hidePop(); pick(i); } }; for (const c of crew.children) { const on = ids.includes(+c.dataset.p); c.classList.toggle('pick', on); c.disabled = !on; } }

/* ---------- "Aim Budi?" ---------- */
// The pop-up sits at the crosshair, so it is on whoever the player is really pointing at.
let table = null, tableKey = '', lock = null, held = null, refused_ = [], refusedAt = 0, touching = false, senseWas = '';
function hidePop() { pop.hidden = true; lock = held = null; refused_ = []; touching = false; }
function seating(g) {
  const k = g.players.map(p => p.seat).join() + g.you + (g.phase === 'seat');
  if (k !== tableKey) { tableKey = k; table = g.phase === 'seat' ? null : new SENSE.Table(g.players.map(p => p.seat), g.you); }
}
function showPop(i) {
  const h = el('h2', '', choose.say(S.game.players[i].name)), row = el('div'), yes = el('button', 'btn fire', 'Yes'), no = el('button', 'btn', 'No');
  yes.onclick = () => { if (choose && choose.ids.includes(i)) { A.au(); choose.pick(i, true); } };
  no.onclick = () => { const r = [...refused_, i]; hidePop(); refused_ = r; refusedAt = sense.yaw; };
  row.append(yes, no); pop.replaceChildren(h, row); pop.setAttribute('aria-label', h.textContent);
  pop.hidden = false; pop.style.animation = 'none'; void pop.offsetWidth; pop.style.animation = '';
  const c = $('cross').getBoundingClientRect(), up = c.top - pop.offsetHeight - 14 > crew.getBoundingClientRect().bottom || innerHeight < 520;
  pop.className = up ? 'up' : 'down'; pop.style.top = Math.max(6, up ? c.top - pop.offsetHeight - 14 : c.bottom + 14) + 'px';
  try { navigator.vibrate && navigator.vibrate(25); } catch {}
}
pop.addEventListener('pointerdown', () => { touching = true; });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { touching = false; }, 60));
function look() {
  if (S && S.game && S.game.phase === 'seat' && sense.state !== senseWas) { senseWas = sense.state; key = ''; paint(S); }
  if (!choose || !table || sense.yaw == null || Math.abs(sense.pitch) > 40) { if (!pop.hidden && !touching) { pop.hidden = true; lock = held = null; } return; }
  if (touching) return;                                // never swap names under a finger
  if (refused_.length && Math.abs(SENSE.wrap(sense.yaw - refusedAt)) > 20) refused_ = [];
  const near = table.near(sense.yaw, choose.ids.filter(i => !refused_.includes(i))), cur = near.find(x => x.j === lock);
  // stay on the current person until someone else is clearly closer
  const best = cur && near[0].off > cur.off - 4 ? cur : near[0], j = best ? best.j : null, now = performance.now();
  if (j === lock) { held = null; return; }
  if (!held || held.j !== j) { held = { j, at: now }; return; }
  if (now - held.at < 300) return;
  lock = j; held = null; if (j == null) pop.hidden = true; else showPop(j);
}
setInterval(look, 60);

function paint(m) {
  const g = m && m.game; crew.replaceChildren(); tags.replaceChildren(); count.textContent = '';
  document.body.dataset.phase = g ? g.phase : '';
  document.body.classList.toggle('aiming', !!g && ['seat', 'aim', 'boss', 'nerve', 'count'].includes(g.phase));
  if (!g) { $('dock').replaceChildren(); key = ''; choose = null; hidePop(); return; }
  seating(g);
  const me = g.players[g.you], ammo = p => '●'.repeat(p.live) + '○'.repeat(p.blank);
  for (const p of g.players) {
    const on = !p.out && p.id !== g.you && p.aim === g.you && ['boss', 'nerve', 'count'].includes(g.phase);
    const d = el('button', [p.id === g.you && 'me', p.id === g.boss && 'boss', on && 'on-me', (p.out || !m.seats[p.id].on) && 'out'].filter(Boolean).join(' '));
    d.type = 'button'; d.dataset.p = p.id; d.disabled = true;
    const b = el('b'); b.append(el('span', '', (p.id === g.boss ? '★ ' : '') + (p.id === g.you ? 'You' : p.name)), el('span', 'm', `$${p.money}k`)); d.append(b);
    const s = el('small');
    if (p.out) s.textContent = 'Out';
    else {
      s.append(el('span', 'w', p.wounds ? '✚'.repeat(p.wounds) + ' ' : ''));
      s.append(['load', 'aim'].includes(g.phase) || p.aim == null ? ammo(p) + (g.waiting.length && !g.waiting.includes(p.id) && ['load', 'aim'].includes(g.phase) ? ' ready' : '')
        : ['boss', 'nerve', 'count'].includes(g.phase) ? '→ ' + who(p.aim) : (p.hit ? 'Shot' : p.duck ? 'Ducked' : p.load === 'live' ? 'Fired live' : 'Had a blank'));
    }
    d.append(s); crew.append(d);
  }
  for (const x of g.phase === 'split' ? g.loot.slice(0, 15) : []) { const t = el('span', 'tag' + (g.turn === g.you ? ' can' : ''), price(x)); t.dataset.id = x.id; tags.append(t); }
  // rebuild the buttons only when something changed for this player, so a tap is never lost
  const k = JSON.stringify([g.round, g.phase, g.turn, g.waiting.includes(g.you), g.waiting.length, g.players.map(p => p.aim), me.out, m.host === m.you, m.seats.map(s => s.on), g.events.length]);
  if (k === key) { if (choose) for (const c of crew.children) { const on = choose.ids.includes(+c.dataset.p); c.classList.toggle('pick', on); c.disabled = !on; } return; }
  key = k; swing = null; dock(m, g, me);
}
let swing = null;
const names = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
function dock(m, g, me) {
  const D = $('dock'), say = el('div', 'say'), btns = el('div', 'btns'), my = g.waiting.includes(g.you);
  choose = null; hidePop(); for (const c of crew.children) { c.classList.remove('pick'); c.disabled = true; }
  const head = t => say.append(el('h2', '', t)), p = (t, c) => say.append(el('p', c || '', t));
  const btn = (t, f, c) => { const b = el('button', 'btn ' + (c || ''), t); b.onclick = () => { A.au(); f(); }; btns.append(b); };
  const waitFor = () => p('Waiting for ' + names(g.waiting.map(i => who(i))) + '.');
  const others = g.players.filter(x => !x.out && x.id !== g.you), gun = others.filter(x => x.aim === g.you);
  const pot = () => { const c = g.loot.reduce((a, x) => a + x.v, 0), h = g.loot.filter(x => x.k === 'med').length; return `On the table: $${c}k${h ? ` and ${h} bandage${h > 1 ? 's' : ''}` : ''}.`; };
  if (g.phase === 'seat') {
    if (!my) { head('Got it'); waitFor(); }
    else if (sense.state === 'ok') { head('Point at the middle'); p('Everyone aims at the centre of the circle, then taps. That\'s how your phone learns who sits where.'); btn('I\'m pointing at it', () => { if (sense.yaw != null) act('seat', sense.yaw % 360); }, 'fire'); }
    else if (sense.state === 'flat') { head('Lower your phone'); p('Tilt it as if you were reading a message, so the compass can settle.'); btn('Skip', () => act('seat', null)); }
    else { head('No compass yet'); p('This phone isn\'t sharing its direction. You can still play by tapping names.'); btn('Play by tapping names', () => act('seat', null)); }
  } else if (g.phase === 'load') {
    head(`Heist ${g.round} of ${g.rounds}`); p(pot());
    if (my) { btn(`Live (${me.live})`, () => act('load', 'live'), 'live2'); btn(`Blank (${me.blank})`, () => act('load', 'blank'), 'blank'); if (!me.live) btns.children[0].disabled = true; if (!me.blank) btns.children[1].disabled = true; } else waitFor();
  } else if (g.phase === 'aim') {
    if (my) { head('Aim at someone'); p(sense.yaw != null && me.seat != null ? 'Point your phone at them, or tap their name above.' : 'Point your phone at them, then tap their name above.'); ask(others.map(x => x.id), i => act('aim', i), n => `Aim ${n}?`); } else { head(me.out ? 'Guns are coming up' : `Aiming at ${who(me.aim)}`); waitFor(); }
  } else if (g.phase === 'boss') {
    if (my && swing == null) { head('You\'re the Ringleader'); p('You may move one gun off you. Point at its owner or tap their name.'); ask(gun.map(x => x.id), i => { swing = i; dock(m, g, me); }, n => `Move ${n}'s gun?`); btn('Leave them', () => act('boss', null)); }
    else if (my) { head(`Point ${who(swing)}'s gun at`); p('Point at someone or tap their name.'); ask(others.filter(x => x.id !== swing).map(x => x.id), i => act('boss', { gun: swing, to: i }), n => `Onto ${n}?`); btn('Back', () => { swing = null; dock(m, g, me); }); }
    else { head('Guns up'); p(`${Who(g.boss)}, the Ringleader, may swing one gun away.`); }
  } else if (g.phase === 'nerve') {
    if (gun.length && !me.out) {
      const risk = 1 - gun.reduce((a, x) => a * (1 - x.live / (x.live + x.blank)), 1);
      head(gun.length > 2 ? `${gun.length} guns on you` : `${names(gun.map(x => x.name))} ${gun.length > 1 ? 'have' : 'has'} you`); p(`${Math.round(risk * 100)}% chance you get hit${me.wounds === 2 ? '. One more wound and you\'re out' : ''}.`);
      if (my) { btn('Stand', () => act('nerve', false), 'fire'); btn('Hit the floor', () => act('nerve', true)); } else p(me.duck ? 'You\'re going down.' : 'You\'re standing.');
    } else { head('Nobody has you'); waitFor(); }
  } else if (g.phase === 'count') { head(me.out ? 'Here it comes' : me.duck ? 'Down you go' : `Hold it on ${who(me.aim)}`); }
  else if (g.phase === 'reveal') {
    head(me.hit ? 'You\'re hit!' : 'Bang!'); for (const l of recap(g.events)) p(l, 'lines');
  } else if (g.phase === 'split') {
    head(my ? 'Take your cut' : `${Who(g.turn)} is choosing`); p(my ? 'Tap a prize.' : `Order: ${g.order.map(Who).join(', ')}.`);
  } else if (g.phase === 'done') { head('Heist over'); p(g.loot.length ? 'Nobody took the rest. It stays for the next heist.' : 'The table is clean.'); }
  else {
    const rank = [...g.players].sort((a, b) => a.out - b.out || b.money - a.money || a.wounds - b.wounds), w = rank[0];
    head(w.out ? 'Nobody made it out' : w.id === g.you ? 'You win!' : `${w.name} wins`);
    const sc = el('div', 'score'); for (const x of rank) { const d = el('div'); d.append(el('span', '', who(x.id).replace('you', 'You') + (x.out ? ' (out)' : '')), el('span', '', `$${x.money}k`)); sc.append(d); } say.append(sc);
    if (m.host === m.you) btn('Play again', () => send({ m: 'start' }), 'fire'); else p(`${m.seats[m.host] ? m.seats[m.host].name : 'The host'} can start another game.`);
  }
  if (!['over', 'count'].includes(g.phase)) { const t = el('div', 'time'); t.append(el('i')); say.append(t); }
  D.replaceChildren(say, ...(btns.children.length ? [btns] : []));
}
setInterval(() => {
  if (!S || !S.game) return;
  const left = Math.max(0, endsAt - performance.now()), bar = document.querySelector('.time i');
  if (bar) bar.style.transform = `scaleX(${Math.min(1, left / span)})`;
  if (S.game.phase === 'count') { const n = String(Math.max(1, Math.ceil(left / span * 3))); if (count.textContent !== n) { count.textContent = n; A.clk(0, .6); } }
  for (const t of tags.children) { const g = A.loot.find(g => g.userData.id === +t.dataset.id); if (!g || g.userData.fly) { t.style.display = 'none'; continue; } const [x, y] = A.where(g); t.style.display = ''; t.style.left = x + 'px'; t.style.top = y + 'px'; }
}, 50);
window.__play = { get S() { return S; }, act, send };
addEventListener('hashchange', () => { if (!joined) home(); });
home();
}
