/* Finds the table marker (the picture on the iPad) in a camera frame, on the phone itself.
   Works on plain brightness values, so it can be tested without a camera. */
(function (root) {
  // 5x5 cells, black outside. 1 = black. Looks different from each of its four sides.
  const CELLS = ['11111', '11001', '11011', '10001', '11111'].map(r => [...r].map(Number));
  // with the white ring around it: 7x7, +1 black, -1 white
  const FULL = Array.from({ length: 7 }, (_, y) => Array.from({ length: 7 }, (_, x) => (x && y && x < 6 && y < 6 && CELLS[y - 1][x - 1] ? 1 : -1)));

  /** Pixels clearly darker than their neighbourhood. */
  function dark(g, w, h, r, c) {
    const W = w + 1, s = new Float64Array(W * (h + 1)), out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) { let t = 0; for (let x = 0; x < w; x++) { t += g[y * w + x]; s[(y + 1) * W + x + 1] = s[y * W + x + 1] + t; } }
    for (let y = 0; y < h; y++) {
      const a = Math.max(0, y - r), b = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const l = Math.max(0, x - r), k = Math.min(w, x + r + 1);
        out[y * w + x] = g[y * w + x] + c < (s[b * W + k] - s[a * W + k] - s[b * W + l] + s[a * W + l]) / ((b - a) * (k - l)) ? 1 : 0;
      }
    }
    return out;
  }
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
  function hull(p) {
    p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = q => { const o = []; for (const x of q) { while (o.length > 1 && cross(o[o.length - 2], o[o.length - 1], x) <= 0) o.pop(); o.push(x); } o.pop(); return o; };
    return [...half(p), ...half([...p].reverse())];
  }
  /** Drops the corner that matters least until four are left. */
  function four(h) {
    h = h.slice();
    while (h.length > 4) { let b = 0, m = Infinity; for (let i = 0; i < h.length; i++) { const n = h.length, a = Math.abs(cross(h[(i + n - 1) % n], h[i], h[(i + 1) % n])); if (a < m) { m = a; b = i; } } h.splice(b, 1); }
    return h;
  }
  /** Maps the unit square onto four points. */
  function square(p) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p, dx = x0 - x1 + x2 - x3, dy = y0 - y1 + y2 - y3;
    const a = x1 - x2, b = x3 - x2, c = y1 - y2, d = y3 - y2, q = a * d - b * c, g = (dx * d - b * dy) / q, k = (a * dy - dx * c) / q;
    return (u, v) => { const w = g * u + k * v + 1; return [((x1 - x0 + g * x1) * u + (x3 - x0 + k * x3) * v + x0) / w, ((y1 - y0 + g * y1) * u + (y3 - y0 + k * y3) * v + y0) / w]; };
  }
  function at(g, w, h, x, y) {
    if (x < 0 || y < 0 || x > w - 1.001 || y > h - 1.001) return null;
    const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * w + i;
    return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + w] * (1 - a) + g[k + w + 1] * a) * b;
  }
  /** Moves each side onto the real black/white edge, to a fraction of a pixel. */
  function sharpen(g, w, h, q) {
    const cx = (q[0][0] + q[2][0]) / 2, cy = (q[0][1] + q[2][1]) / 2, lines = [];
    for (let i = 0; i < 4; i++) {
      const a = q[i], b = q[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;
      if ((a[0] - cx) * nx + (a[1] - cy) * ny < 0) { nx = -nx; ny = -ny; }
      const R = 3, pts = [], n = Math.max(6, Math.min(40, L | 0));
      for (let k = 0; k < n; k++) {
        const t = .1 + .8 * k / (n - 1), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; let sw = 0, sd = 0, prev = at(g, w, h, x - nx * R, y - ny * R);
        for (let d = -R + .5; d <= R; d += .5) { const v = at(g, w, h, x + nx * d, y + ny * d); if (v == null || prev == null) { sw = 0; break; } const e = Math.max(0, v - prev) ** 2; sw += e; sd += e * (d - .25); prev = v; }
        if (sw > 30) pts.push([x + nx * sd / sw, y + ny * sd / sw]);
      }
      if (pts.length < 5) return null;
      let use = pts, line;
      for (let pass = 0; pass < 2; pass++) {
        const mx = use.reduce((s, p) => s + p[0], 0) / use.length, my = use.reduce((s, p) => s + p[1], 0) / use.length; let xx = 0, yy = 0, xy = 0;
        for (const p of use) { xx += (p[0] - mx) ** 2; yy += (p[1] - my) ** 2; xy += (p[0] - mx) * (p[1] - my); }
        const th = Math.atan2(2 * xy, xx - yy) / 2; line = [mx, my, Math.cos(th), Math.sin(th)];
        const off = p => Math.abs((p[0] - mx) * line[3] - (p[1] - my) * line[2]), s = use.map(off).sort((x, y) => x - y)[use.length >> 1]; use = pts.filter(p => off(p) <= Math.max(.25, 2.5 * s)); if (use.length < 4) break;
      }
      lines.push(line);
    }
    return lines.map((m, i) => { const l = lines[(i + 3) % 4], d = l[2] * m[3] - l[3] * m[2]; if (Math.abs(d) < .02) return null; const t = ((m[0] - l[0]) * m[3] - (m[1] - l[1]) * m[2]) / d; return [l[0] + l[2] * t, l[1] + l[3] * t]; });
  }
  /** How well the picture inside these corners matches the marker, tried from all four sides. */
  function match(g, w, h, q) {
    const f = square(q), v = []; let m = 0;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
      let s = 0; for (const [a, b] of [[.3, .3], [.7, .3], [.5, .5], [.3, .7], [.7, .7]]) { const p = at(g, w, h, ...f((x - 1 + a) / 5, (y - 1 + b) / 5)); if (p == null) return null; s += p; }
      v.push(s / 5); m += s / 5;
    }
    m /= 49; const sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0)); if (sd < 7 * 12) return null;
    let best = null;
    for (let r = 0; r < 4; r++) {
      let c = 0, k = 0, kk = 0;
      for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { const [a, b] = [[x, y], [6 - y, x], [6 - x, 6 - y], [y, 6 - x]][r], t = -FULL[y][x]; c += v[b * 7 + a] * t; k += t; kk += t * t; }
      const score = (c - m * k) / (sd * Math.sqrt(kk - k * k / 49)); if (!best || score > best.score) best = { r, score };
    }
    return best;
  }
  function half(g, w, h) { const W = w >> 1, H = h >> 1, o = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * 2 * w + x * 2; o[y * W + x] = (g[i] + g[i + 1] + g[i + w] + g[i + w + 1]) >> 2; } return [o, W, H]; }

  function scan(g, w, h) {
    const d = dark(g, w, h, Math.max(8, Math.round(Math.max(w, h) / 40)), 8), stack = new Int32Array(w * h); let best = null;
    for (let i = 0; i < w * h; i++) if (d[i] === 1) {
      let n = 0, top = 0, count = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; stack[top++] = i; d[i] = 2; const L = new Map();
      while (top) {
        const p = stack[--top], x = p % w, y = (p - x) / w; count++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        const e = L.get(y); if (!e) L.set(y, [x, x]); else { if (x < e[0]) e[0] = x; if (x > e[1]) e[1] = x; }
        if (x && d[p - 1] === 1) { d[p - 1] = 2; stack[top++] = p - 1; } if (x < w - 1 && d[p + 1] === 1) { d[p + 1] = 2; stack[top++] = p + 1; }
        if (y && d[p - w] === 1) { d[p - w] = 2; stack[top++] = p - w; } if (y < h - 1 && d[p + w] === 1) { d[p + w] = 2; stack[top++] = p + w; }
      }
      if (count < 150 || x1 - x0 < 24 || y1 - y0 < 12) continue;
      const pts = []; for (const [y, [a, b]] of L) pts.push([a, y], [b, y]);
      const H = hull(pts); if (H.length < 4) continue;
      let q = four(H); if (area(q) < .82 * area(H) || count < .3 * area(H)) continue;
      if (q.reduce((s, a, k) => { const b = q[(k + 1) % 4]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) < 0) q.reverse();
      q = sharpen(g, w, h, q); if (!q || q.includes(null)) continue;
      const m = match(g, w, h, q); if (m && m.score > .8 && (!best || m.score > best.score)) best = { score: m.score, corners: [0, 1, 2, 3].map(k => q[(k + m.r) % 4]) };
    }
    return best;
  }
  /** gray: one byte per pixel. Returns the marker's corners (its own top left first, clockwise) or null. */
  function find(gray, w, h) {
    let best = null, k = 1;
    for (let pass = 0; pass < 3 && Math.max(w, h) > 200; pass++) {
      const r = scan(gray, w, h); if (r && (!best || r.score > best.score + .03)) best = { score: r.score, corners: r.corners.map(([x, y]) => [x * k + (k - 1) / 2, y * k + (k - 1) / 2]) };
      if (best && best.score > .93) break; [gray, w, h] = half(gray, w, h); k *= 2;
    }
    return best;
  }
  const api = { CELLS, find };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MARKER = api;
})(this);
