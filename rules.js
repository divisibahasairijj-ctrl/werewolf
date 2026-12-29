'use strict';
// The rules, with no networking and no clock. The server asks who still has to
// act (pending), feeds in choices (input), and calls advance() when a phase ends.
const ROUNDS = 7;
const MAX_PLAYERS = 8;
const AFTER_AIM = ['boss', 'nerve', 'count', 'reveal', 'split', 'done', 'over'];
const AFTER_SHOT = ['reveal', 'split', 'done', 'over'];

class Game {
  constructor(names, rnd = Math.random) {
    this.rnd = rnd;
    this.players = names.map((name, id) => ({ id, name, seat: undefined, live: 3, blank: 4, wounds: 0, money: 0, out: false, load: null, aim: null, duck: null, hit: false }));
    this.round = 0; this.loot = []; this.deck = []; this.nextId = 1;
    this.boss = this.pick(names.length);
    this.startRound(); this.phase = 'seat';
  }
  pick(n) { return Math.floor(this.rnd() * n); }
  alive() { return this.players.filter(p => !p.out); }
  gunsOn(i) { return this.alive().filter(p => p.aim === i); }

  draw() {
    if (!this.deck.length) {
      const d = [], add = (n, k, v) => { for (let i = 0; i < n; i++) d.push({ k, v }); };
      add(18, 'cash', 5); add(14, 'cash', 10); add(9, 'cash', 15); add(6, 'gold', 20); add(3, 'gold', 30); add(6, 'med', 0);
      for (let i = d.length - 1; i > 0; i--) { const j = this.pick(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
      this.deck = d;
    }
    return { ...this.deck.pop(), id: this.nextId++ };
  }
  startRound() {
    this.round++; this.phase = 'load'; this.events = []; this.order = []; this.turn = 0; this.bossDone = false;
    for (const p of this.players) Object.assign(p, { load: null, aim: null, duck: null, hit: false });
    for (let n = this.alive().length + 1; n > 0; n--) this.loot.push(this.draw());
  }

  /** Players the current phase is waiting for. */
  pending() {
    switch (this.phase) {
      case 'seat': return this.players.filter(p => p.seat === undefined).map(p => p.id);
      case 'load': return this.alive().filter(p => !p.load).map(p => p.id);
      case 'aim': return this.alive().filter(p => p.aim === null).map(p => p.id);
      case 'boss': return this.bossDone ? [] : [this.boss];
      case 'nerve': return this.alive().filter(p => p.duck === null && this.gunsOn(p.id).length).map(p => p.id);
      case 'split': return this.loot.length ? [this.order[this.turn]] : [];
      default: return [];
    }
  }

  /** Applies one player's choice. Returns false, changing nothing, if it isn't legal now. */
  input(i, type, v) {
    if (type !== this.phase || !this.pending().includes(i)) return false;
    const p = this.players[i], target = t => Number.isInteger(t) && this.players[t] && !this.players[t].out;
    switch (type) {
      case 'seat': return this.place(i, v);
      case 'load':
        if ((v !== 'live' && v !== 'blank') || p[v] < 1) return false;
        p.load = v; return true;
      case 'aim':
        if (!target(v) || v === i) return false;
        p.aim = v; return true;
      case 'boss': {
        if (v === null) { this.bossDone = true; return true; }
        const gun = v && this.players[v.gun];
        if (!gun || gun.out || gun.aim !== i || !target(v.to) || v.to === i || v.to === gun.id) return false;
        gun.aim = v.to; this.bossDone = true;
        this.events.push({ t: 'swing', a: i, g: gun.id, b: v.to }); return true;
      }
      case 'nerve':
        if (typeof v !== 'boolean') return false;
        p.duck = v; return true;
      case 'split': {
        const ix = this.loot.findIndex(x => x.id === v);
        if (ix < 0) return false;
        const [it] = this.loot.splice(ix, 1);
        if (it.k === 'med') p.wounds = Math.max(0, p.wounds - 1); else p.money += it.v;
        this.events.push({ t: 'take', a: i, id: it.id, k: it.k, v: it.v });
        this.turn = (this.turn + 1) % this.order.length; return true;
      }
    }
    return false;
  }

  /** Where a player sits: [angle around the marker, distance in marker widths], or null if their phone can't tell. */
  place(i, v) {
    const ok = v === null || Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) && v[0] >= 0 && v[0] < 360 && v[1] > 0 && v[1] <= 40;
    if (ok) this.players[i].seat = v; return ok;
  }

  /** Plays for someone who ran out of time or lost their connection. */
  auto(i) {
    const p = this.players[i];
    if (this.phase === 'seat') this.input(i, 'seat', null);
    else if (this.phase === 'load') this.input(i, 'load', this.pick(p.live + p.blank) < p.live ? 'live' : 'blank');
    else if (this.phase === 'aim') { const o = this.alive().filter(x => x.id !== i); this.input(i, 'aim', o[this.pick(o.length)].id); }
    else if (this.phase === 'boss') this.input(i, 'boss', null);
    else if (this.phase === 'nerve') this.input(i, 'nerve', true);
    else if (this.phase === 'split') {
      const med = p.wounds > 1 && this.loot.find(x => x.k === 'med');
      this.input(i, 'split', (med || this.loot.reduce((a, b) => (b.v > a.v ? b : a))).id);
    }
  }

  advance() {
    if (this.pending().length) return;
    const nerveOrCount = () => { this.phase = 'nerve'; if (!this.pending().length) this.phase = 'count'; };
    switch (this.phase) {
      case 'seat': this.phase = 'load'; break;
      case 'load': this.phase = 'aim'; break;
      case 'aim':
        if (this.gunsOn(this.boss).length && this.alive().length > 2) this.phase = 'boss'; else nerveOrCount();
        break;
      case 'boss': nerveOrCount(); break;
      case 'nerve': this.phase = 'count'; break;
      case 'count': this.resolve(); this.phase = 'reveal'; break;
      case 'reveal': {
        const n = this.players.length;
        for (let k = 0; k < n; k++) { const p = this.players[(this.boss + k) % n]; if (!p.out && !p.duck && !p.hit) this.order.push(p.id); }
        this.phase = this.order.length && this.loot.length ? 'split' : 'done'; break;
      }
      case 'split': this.phase = 'done'; break;
      case 'done':
        if (this.round >= ROUNDS || this.alive().length < 2) { this.phase = 'over'; break; }
        do this.boss = (this.boss + 1) % this.players.length; while (this.players[this.boss].out);
        this.startRound(); break;
    }
  }
  resolve() {
    const up = this.alive();
    for (const p of up) if (p.duck) this.events.push({ t: 'duck', a: p.id });
    for (const p of up) {
      p[p.load]--;
      if (p.duck) continue;
      const t = this.players[p.aim];
      if (p.load === 'blank') this.events.push({ t: 'click', a: p.id, b: t.id });
      else if (t.duck) this.events.push({ t: 'miss', a: p.id, b: t.id });
      else { t.hit = true; t.wounds++; this.events.push({ t: 'shot', a: p.id, b: t.id }); }
    }
    for (const p of up) if (p.wounds >= 3) { p.out = true; this.events.push({ t: 'out', a: p.id }); }
  }

  /** What player i is allowed to know. Secrets of others stay out until the reveal. */
  view(i) {
    const aims = AFTER_AIM.includes(this.phase), shot = AFTER_SHOT.includes(this.phase), wait = this.pending();
    return {
      phase: this.phase, round: this.round, rounds: ROUNDS, boss: this.boss, you: i, loot: this.loot, events: this.events,
      turn: this.phase === 'split' ? this.order[this.turn] : null, order: this.order, waiting: wait,
      players: this.players.map(p => ({
        id: p.id, name: p.name, seat: p.seat === undefined ? null : p.seat, live: p.live, blank: p.blank, wounds: p.wounds, money: p.money, out: p.out,
        aim: aims || p.id === i ? p.aim : null, load: shot || p.id === i ? p.load : null,
        duck: shot || p.id === i ? p.duck : null, hit: shot && p.hit,
      })),
    };
  }
}
module.exports = { Game, ROUNDS, MAX_PLAYERS };
