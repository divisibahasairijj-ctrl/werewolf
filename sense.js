/* Where is everyone, and who is this phone pointing at?
   Each phone looks at the marker in the middle once. Gravity says the marker is lying flat, so its shape in
   the picture gives the phone's own seat, and the gyro then keeps track of which way the phone has turned.
   No compass (iPads and laptops are full of magnets), no faces, and no picture leaves the phone. */
(function (root) {
  const D = Math.PI / 180, wrap = a => ((a + 180) % 360 + 360) % 360 - 180, norm = a => (a % 360 + 360) % 360;
  const LENS = .78;                                      // focal length of a typical main camera, as a share of the picture's long side

  /** Rotation from phone axes (x right, y up the screen, z out of the screen) to room axes (z up). */
  function pose(alpha, beta, gamma) {
    const [a, b, g] = [alpha * D, beta * D, gamma * D], ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    return [ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg, sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg, -cb * sg, sb, cb * cg];
  }
  const out = (R, v) => [0, 3, 6].map(i => R[i] * v[0] + R[i + 1] * v[1] + R[i + 2] * v[2]);
  const back = (R, v) => [0, 1, 2].map(i => R[i] * v[0] + R[i + 3] * v[1] + R[i + 6] * v[2]);
  const facing = R => ({ yaw: norm(Math.atan2(-R[2], -R[5]) / D), pitch: Math.asin(Math.max(-1, Math.min(1, -R[8]))) / D });
  /** Direction in the room of a spot in the picture. x right and y down from its centre, in focal lengths; turn = screen rotation. */
  function ray(R, x, y, turn) { const c = Math.cos(turn * D), s = Math.sin(turn * D); return out(R, [x * c - y * s, -x * s - y * c, -1]); }
  /** The reverse: where a room direction (bearing, elevation) shows up. null when it is behind the phone. */
  function spot(R, bearing, up, turn) {
    const e = Math.cos(up * D), v = back(R, [Math.sin(bearing * D) * e, Math.cos(bearing * D) * e, Math.sin(up * D)]); if (v[2] > -.05) return null;
    const c = Math.cos(turn * D), s = Math.sin(turn * D); return [(v[0] * c - v[1] * s) / -v[2], (-v[0] * s - v[1] * c) / -v[2]];
  }

  /** Marker corners in the picture -> this phone's seat and the direction of the marker. */
  function locate(corners, w, h, R, turn) {
    const f = LENS * Math.max(w, h), p = [];
    for (const [x, y] of corners) { const v = ray(R, (x - w / 2) / f, (y - h / 2) / f, turn); if (v[2] > -.06) return null; p.push([v[0] / -v[2], v[1] / -v[2]]); }
    const d = (a, b) => [p[b][0] - p[a][0], p[b][1] - p[a][1]], u1 = d(0, 1), u2 = d(3, 2), v1 = d(3, 0), v2 = d(2, 1);
    const ux = u1[0] + u2[0], uy = u1[1] + u2[1], vx = v1[0] + v2[0], vy = v1[1] + v2[1], U = Math.hypot(ux, uy) / 2, V = Math.hypot(vx, vy) / 2;
    // on a flat table the four corners must make a square; anything else is a mistake
    if (U / V > 1.5 || V / U > 1.5 || Math.abs(ux * vx + uy * vy) / (4 * U * V) > .35) return null;
    const x = p.reduce((s, q) => s + q[0], 0) / 4, y = p.reduce((s, q) => s + q[1], 0) / 4;
    // the marker's "up", using both pairs of sides
    const up = Math.atan2(vx / V - uy / U, vy / V + ux / U) / D, to = Math.atan2(x, y) / D, far = Math.hypot(x, y);
    return { yaw: norm(to), down: Math.atan2(1, far) / D, seat: [norm(to + 180 - up), Math.min(40, far * 2 / (U + V))] };
  }
  /** seats: [angle around the marker, distance in marker widths] or null. Returns the turn from the marker to each other player. */
  function turns(seats, me) {
    const o = {}, xy = s => [s[1] * Math.sin(s[0] * D), s[1] * Math.cos(s[0] * D)]; if (!seats[me]) return o;
    const m = xy(seats[me]);
    seats.forEach((s, j) => { if (j === me || !s) return; const p = xy(s); o[j] = wrap(Math.atan2(p[0] - m[0], p[1] - m[1]) / D - seats[me][0] - 180); });
    return o;
  }

  /** Remembers the seating and gets better each time the player confirms who they were pointing at. */
  class Table {
    constructor(seats, me, old) {
      this.seats = seats; this.me = me; this.base = turns(seats, me); this.fix = {}; const same = i => old && String(old.seats[i]) === String(seats[i]);
      if (same(me)) for (const j in old.fix) if (same(j)) this.fix[j] = old.fix[j];
    }
    /** Turn from the marker to player j, or null if unknown. */
    angle(j) { const b = this.base[j], f = this.fix[j]; return b == null ? (f == null ? null : f) : b + (f || 0); }
    /** Candidates near this turn, closest first. */
    near(t, ids, within = 22) {
      return ids.map(j => ({ j, off: this.angle(j) == null ? 999 : Math.abs(wrap(t - this.angle(j))) })).filter(x => x.off <= within).sort((a, b) => a.off - b.off);
    }
    learn(j, t, sure) {
      const b = this.base[j], e = wrap(t - (b == null ? 0 : b));
      if (!sure && b != null && Math.abs(e) > 30) return;          // tapped a name without really pointing
      this.fix[j] = this.fix[j] == null ? e : this.fix[j] + wrap(e - this.fix[j]) * .5;
    }
  }

  /** Live direction from the gyro, and where the marker is relative to it. */
  class Sensor {
    constructor() { this.R = null; this.yaw = null; this.pitch = 0; this.mid = null; this.down = 20; this.hist = []; this.hits = []; }
    read(e, now = performance.now()) {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      this.R = pose(e.alpha, e.beta, e.gamma); const f = facing(this.R); this.yaw = f.yaw; this.pitch = f.pitch;
      this.hist.push([now, f.yaw, f.pitch]); while (this.hist[0][0] < now - 350) this.hist.shift();
    }
    /** Pictures arrive a moment after they were taken, so only trust them while the phone is held still. */
    get still() { const h = this.hist; return h.length > 0 && h.every(x => Math.abs(wrap(x[1] - this.yaw)) < 2.5 && Math.abs(x[2] - this.pitch) < 2.5); }
    get turned() { return this.yaw == null || this.mid == null ? null : wrap(this.yaw - this.mid); }
    /** Takes one sighting; after three that agree, returns the averaged seat. */
    saw(l, now = performance.now()) {
      const a = this.hits; l = { ...l, at: now }; if (a.length && now - a[a.length - 1].at > 3000) a.length = 0;
      if (a.length && (Math.abs(wrap(l.seat[0] - a[0].seat[0])) > 12 || Math.abs(wrap(l.yaw - a[0].yaw)) > 6)) a.length = 0;
      a.push(l); if (a.length > 5) a.shift(); if (a.length < 3) return null;
      const mean = f => a.reduce((s, x) => s + wrap(f(x) - f(a[0])), 0) / a.length + f(a[0]);
      this.mid = norm(mean(x => x.yaw)); this.down = a.reduce((s, x) => s + x.down, 0) / a.length;
      return [norm(mean(x => x.seat[0])), a.reduce((s, x) => s + x.seat[1], 0) / a.length];
    }
    /** Must be called from a tap: iPhones ask permission. */
    start() {
      if (this.on || typeof DeviceOrientationEvent === 'undefined') return;
      const go = () => { if (this.on) return; this.on = true; addEventListener('deviceorientation', e => this.read(e)); };
      // Chrome can answer 'prompt' and still deliver readings, so listen whatever the answer; a refusal just means silence.
      if (DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then(go, go); else go();
    }
  }
  const api = { LENS, wrap, norm, pose, facing, ray, spot, locate, turns, Table, Sensor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SENSE = api;
})(this);
