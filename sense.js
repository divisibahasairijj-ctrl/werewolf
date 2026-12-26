/* Who is this phone pointing at? Compass and gyro only: no camera picture, no faces.
   Everyone points at the middle of the circle once, which gives each seat's direction from
   the centre. From that, the turn from "the middle" to any other player is simple geometry,
   and a compass that is wrong by X degrees only moves the answer by X/2. */
(function (root) {
  const D = Math.PI / 180, wrap = a => ((a + 180) % 360 + 360) % 360 - 180, norm = a => (a % 360 + 360) % 360;

  /** Direction the back camera faces, from the browser's orientation angles. Works in portrait and landscape. */
  function facing(alpha, beta, gamma) {
    const a = alpha * D, b = beta * D, g = gamma * D;
    const x = -(Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g));
    const y = -(Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g));
    return { yaw: norm(Math.atan2(x, y) / D), pitch: Math.asin(Math.max(-1, Math.min(1, -Math.cos(b) * Math.cos(g)))) / D };
  }
  /** seats: each player's heading while facing the middle, or null. Returns the turn from the middle to each other player. */
  function turns(seats, me) {
    const out = {}; if (seats[me] == null) return out;
    const at = h => [-Math.sin(h * D), -Math.cos(h * D)], m = at(seats[me]);
    seats.forEach((h, j) => {
      if (j === me || h == null) return;
      const p = at(h), dx = p[0] - m[0], dy = p[1] - m[1];
      out[j] = Math.hypot(dx, dy) < .02 ? 90 : wrap(Math.atan2(dx, dy) / D - seats[me]);
    });
    return out;
  }

  /** Remembers the seating and gets better each time the player confirms who they were pointing at. */
  class Table {
    constructor(seats, me) { this.me = me; this.mid = seats[me]; this.base = turns(seats, me); this.fix = {}; }
    angle(j) {
      const b = this.base[j]; if (b == null) return this.fix[j] == null ? null : this.fix[j];
      if (this.fix[j] != null) return b + this.fix[j];
      // half of any error comes from this phone's own compass, so it applies to everyone
      const f = Object.keys(this.fix).filter(k => this.base[k] != null).map(k => this.fix[k]);
      return b + (f.length ? f.reduce((x, y) => x + y, 0) / f.length / 2 : 0);
    }
    /** Candidates near this heading, closest first. */
    near(yaw, ids, within = 24) {
      if (this.mid == null) return [];
      const t = wrap(yaw - this.mid);
      return ids.map(j => ({ j, off: this.angle(j) == null ? 999 : Math.abs(wrap(t - this.angle(j))) })).filter(x => x.off <= within).sort((a, b) => a.off - b.off);
    }
    learn(j, yaw, sure) {
      if (this.mid == null) return;
      const t = wrap(yaw - this.mid), b = this.base[j], e = b == null ? t : wrap(t - b);
      if (!sure && b != null && Math.abs(e) > 45) return;          // tapped a name without really pointing
      this.fix[j] = this.fix[j] == null ? e : this.fix[j] + wrap(e - this.fix[j]) * .5;
    }
  }

  /** Live heading: the gyro for smooth turning, slowly pulled towards the compass. */
  class Sensor {
    constructor() { this.rel = null; this.off = null; this.pitch = 0; this.seen = 0; this.ios = false; }
    get yaw() { return this.rel == null || this.off == null ? null : norm(this.rel + this.off); }
    get state() { return this.yaw != null ? 'ok' : this.ios && this.rel != null ? 'flat' : 'none'; }
    pull(target) { this.off = this.off == null ? target : this.off + wrap(target - this.off) * .03; }
    relative(e) {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      const f = facing(e.alpha, e.beta, e.gamma); this.rel = f.yaw; this.pitch = f.pitch;
      const c = e.webkitCompassHeading;
      if (typeof c === 'number') {
        this.ios = true;                                          // an iPhone's compass is only reliable when it isn't upright
        if (c >= 0 && !(e.webkitCompassAccuracy < 0) && Math.abs(e.beta) < 60 && Math.abs(e.gamma) < 40) this.pull(c + e.alpha);
      } else if (e.absolute) this.off = 0;
    }
    absolute(e) {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      const f = facing(e.alpha, e.beta, e.gamma);
      if (this.rel == null) { this.solo = true; }
      if (this.solo) { this.rel = f.yaw; this.pitch = f.pitch; this.off = 0; } else this.pull(f.yaw - this.rel);
    }
    /** Must be called from a tap: iPhones ask permission. */
    start() {
      if (this.on || typeof DeviceOrientationEvent === 'undefined') return;
      const go = () => { if (this.on) return; this.on = true;
        addEventListener('deviceorientation', e => { if (this.solo) { this.solo = false; this.off = null; } this.relative(e); });
        addEventListener('deviceorientationabsolute', e => this.absolute(e)); };
      // Chrome can answer 'prompt' and still deliver readings, so listen whatever the answer; a refusal just means silence.
      if (DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then(go, go); else go();
    }
  }
  const api = { wrap, norm, facing, turns, Table, Sensor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SENSE = api;
})(this);
