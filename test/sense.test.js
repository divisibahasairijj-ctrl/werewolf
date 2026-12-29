const test = require('node:test'), assert = require('node:assert');
const { pose, facing, ray, spot, locate, turns, Table, Sensor, wrap } = require('../sense'), M = require('../marker'), { shoot, gauss } = require('./scene');
const close = (a, b, t = .01) => assert.ok(Math.abs(wrap(a - b)) < t, `${a} is not ${b}`);
test('camera direction is right in portrait, landscape and tilted down', () => {
  const f = (...a) => facing(pose(...a));
  close(f(0, 90, 0).yaw, 0); close(f(270, 90, 0).yaw, 90); close(f(90, 60, 0).yaw, 270); close(f(0, 60, 0).pitch, -30); close(f(0, 0, -90).yaw, 90); close(f(0, 0, 90).yaw, 270);
});
test('a direction in the room and its place on screen agree, whichever way the phone is held', () => {
  for (const [a, turn] of [[[20, 70, 3], 0], [[110, 5, -70], 90], [[300, -4, 75], 270]]) {
    const R = pose(...a), c = facing(R), p = spot(R, c.yaw + 7, c.pitch + 5, turn), v = ray(R, p[0], p[1], turn);
    close(Math.atan2(v[0], v[1]) * 180 / Math.PI, c.yaw + 7); assert.ok(p[0] > 0 && p[1] < 0, 'right of and above centre: ' + p); assert.equal(spot(R, c.yaw + 180, 0, turn), null);
  }
});
test('seats turn into the right directions', () => {
  const t = turns([[0, 5], [90, 5], [180, 5], [270, 5]], 2); close(t[0], 0); close(t[1], 45); close(t[3], -45);
  assert.deepEqual(turns([null, [90, 5]], 0), {}); assert.deepEqual(Object.keys(turns([[0, 5], null, [180, 5]], 0)), ['2']);
});
test('finds the iPad and works out the seat from a picture; finds nothing when it is not there', () => {
  for (const turn of [0, 90]) for (const az of [15, 100, 200, 290]) {
    const s = shoot({ az, dist: 1.2, height: .42, turn, tilt: .5 }), m = M.find(s.gray, s.w, s.h); assert.ok(m, 'not found at ' + az);
    const l = locate(m.corners, s.w, s.h, s.R, turn); close(l.seat[0], az, 9); close(l.yaw, s.bearing, 4); assert.ok(Math.abs(l.seat[1] / s.units - 1) < .25);
  }
  const s = shoot({ az: 0, dist: 1.2, height: .42 }); for (let i = 0; i < s.gray.length; i++) s.gray[i] = 90 + 60 * Math.sin(i / 90) + 30 * Math.random(); assert.equal(M.find(s.gray, s.w, s.h), null);
});
test('needs three agreeing sightings, and a still phone', () => {
  const s = new Sensor(), l = (a, yaw = 50) => ({ yaw, down: 20, seat: [a, 6] });
  assert.equal(s.saw(l(359), 0), null); assert.equal(s.saw(l(200), 200), null); assert.equal(s.saw(l(1), 400), null); assert.equal(s.saw(l(359), 600), null); close(s.saw(l(3), 800)[0], 1);
  assert.equal(s.saw(l(1), 9000), null);
  s.read({ alpha: 0, beta: 90, gamma: 0 }, 0); assert.ok(s.still); s.read({ alpha: 10, beta: 90, gamma: 0 }, 100); assert.ok(!s.still); s.read({ alpha: 10, beta: 90, gamma: 0 }, 600); assert.ok(s.still); close(s.turned, -60);
});
test('corrections survive someone else changing seat, but not your own move', () => {
  const a = [[0, 5], [90, 5], [180, 5]], t = new Table(a, 0); t.learn(1, t.angle(1) + 8, true); t.learn(2, t.angle(2) + 5, true);
  const u = new Table([[0, 5], [90, 5], [200, 5]], 0, t); assert.equal(Math.round(u.fix[1]), 8); assert.equal(u.fix[2], undefined); assert.deepEqual(new Table([[40, 5], [90, 5], [180, 5]], 0, t).fix, {});
});
// Imperfect rooms: uneven circle, errors as measured from pictures (doubled), a drifting gyro, unsteady hands.
test('names the right person', () => {
  for (const n of [4, 5, 6, 8]) {
    let hit = 0; const runs = 3000;
    for (let k = 0; k < runs; k++) {
      const real = Array.from({ length: n }, (_, i) => [(i * 360 / n + gauss() * 6 + 720) % 360, 11 * (1 + gauss() * .1)]), seen = real.map(([a, d]) => [(a + gauss() * 4 + 720) % 360, d * (1 + gauss() * .12)]);
      const j = 1 + k % (n - 1), t = turns(real, 0)[j] + gauss() * 3 + gauss() * 3; if ((new Table(seen, 0).near(t, real.map((_, i) => i).slice(1))[0] || {}).j === j) hit++;
    }
    console.log(`${n} players: right first time ${(100 * hit / runs).toFixed(1)}%`); assert.ok(hit / runs > (n > 6 ? .85 : .95));
  }
});
