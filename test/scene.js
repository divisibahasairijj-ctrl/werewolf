'use strict';
// Draws what a phone camera would see: an 11-inch iPad lying flat on a cluttered table.
const { CELLS } = require('../marker'), S = require('../sense');
const D = Math.PI / 180, gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
/** az: seat angle around the marker (its own top = 0), dist and height in metres, turn: screen rotation (0 or 90). */
function shoot({ az, dist, height, turn = 0, lens = .78, tilt = 1, blur = 1, noise = 4, contrast = 1, room = Math.random() * 360, aimOff = 3, cell = .0228 }) {
  const w = turn ? 1280 : 720, h = turn ? 720 : 1280, f = lens * 1280;
  const bearing = room + az + 180, pitch = -Math.atan2(height, dist) / D + gauss() * aimOff;
  // upright phone: alpha turns it, beta tips it; in landscape gamma does the tipping
  const ang = turn ? [90 - bearing - gauss() * aimOff, 0, -90 - pitch] : [360 - bearing - gauss() * aimOff, 90 + pitch, 0];
  const R = S.pose(...ang), cam = [dist * Math.sin((room + az) * D), dist * Math.cos((room + az) * D)], c = Math.cos(room * D), s = Math.sin(room * D);
  const clutter = Array.from({ length: 7 }, () => [(Math.random() - .5) * 1.6, (Math.random() - .5) * 1.6, .04 + Math.random() * .12, 20 + Math.random() * 200]).filter(o => Math.hypot(o[0], o[1]) > .3);
  const col = (X, Y) => {
    const x = (X * c - Y * s) / cell, y = (X * s + Y * c) / cell, i = Math.floor(x + 2.5), j = Math.floor(2.5 - y);
    if (i >= 0 && j >= 0 && i < 5 && j < 5 && CELLS[j][i]) return 128 - 98 * contrast;
    if (Math.abs(x) < 5 && Math.abs(y) < 3.5) return 128 + 97 * contrast; if (Math.abs(x) < 5.5 && Math.abs(y) < 4) return 15;
    for (const o of clutter) if (Math.hypot(X - o[0], Y - o[1]) < o[2]) return o[3];
    return Math.abs(X) < .7 && Math.abs(Y) < .7 ? 120 + 14 * Math.sin(Y * 90 + X * 7) : 70;
  };
  const g = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0;
    for (const [a, b] of [[-.25, -.25], [.25, .25], [.25, -.25], [-.25, .25]]) { const v = S.ray(R, (x + a - w / 2 + .5) / f, (y + b - h / 2 + .5) / f, turn); t += v[2] > -.02 ? 165 : col(cam[0] + v[0] / -v[2] * height, cam[1] + v[1] / -v[2] * height); } g[y * w + x] = t / 4; }
  const k = [], r = Math.ceil(blur * 2.5); let sum = 0; for (let i = -r; i <= r; i++) { k.push(Math.exp(-i * i / 2 / blur / blur)); sum += k[i + r]; }
  let a = g; for (const st of [1, w]) { const b = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { let t = 0; for (let j = -r; j <= r; j++) { const q = i + j * st; t += k[j + r] * a[q < 0 || q >= w * h ? i : q]; } b[i] = t / sum; } a = b; }
  const out = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) out[i] = Math.max(0, Math.min(255, a[i] + gauss() * noise));
  // what the phone believes about its own tilt is slightly wrong
  const read = [ang[0], ang[1] + gauss() * tilt, ang[2] + gauss() * tilt];
  return { gray: out, w, h, read, R: S.pose(...read), turn, bearing: S.norm(bearing), units: dist / (5 * cell) };
}
module.exports = { shoot, gauss };
if (require.main === module) {
  // node test/scene.js <distance> <height> [pictures] [easy|dim|small]
  const M = require('../marker'), [dist, height, n = 16, mode = 'easy'] = [+process.argv[2] || 1.2, +process.argv[3] || .4, +process.argv[4] || 16, process.argv[5]];
  for (const turn of [0, 90]) {
    let ms = 0, bad = 0; const e = [], b = [], r = [];
    for (let i = 0; i < n; i++) {
      const az = Math.random() * 360, x = mode === 'dim' ? { contrast: .3, noise: 8, blur: 1.6 } : mode === 'small' ? { cell: .0165 } : {};
      const s = shoot({ az, dist, height, turn, lens: .78 * (1 + gauss() * .06), blur: .8 + Math.random() * .8, ...x }), t = performance.now(), m = M.find(s.gray, s.w, s.h); ms += performance.now() - t;
      const l = m && S.locate(m.corners, s.w, s.h, s.R, turn); if (!l) continue; const q = Math.abs(S.wrap(l.seat[0] - az)); if (q > 30) bad++; e.push(q); b.push(Math.abs(S.wrap(l.yaw - s.bearing))); r.push(l.seat[1] / s.units);
    }
    const p = (a, q) => a.length ? a.sort((x, y) => x - y)[Math.round((a.length - 1) * q)].toFixed(1) : '-';
    console.log(`${mode} ${dist}m away ${height}m up ${turn ? 'sideways' : 'upright '} found ${e.length}/${n}  seat error 90%<${p(e, .9)}  bearing 90%<${p(b, .9)}  distance x${p(r, .1)}-${p(r, .9)}  wrong side ${bad}  ${(ms / n).toFixed(0)}ms`);
  }
}
