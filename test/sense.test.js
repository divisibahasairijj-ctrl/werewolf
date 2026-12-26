const test = require('node:test'), assert = require('node:assert');
const { facing, turns, Table, Sensor, wrap } = require('../sense');
const close = (a, b, t = .01) => assert.ok(Math.abs(wrap(a - b)) < t, `${a} is not ${b}`);
test('camera direction is right in portrait, landscape and tilted down', () => {
  close(facing(0, 90, 0).yaw, 0); close(facing(270, 90, 0).yaw, 90); close(facing(90, 60, 0).yaw, 270);
  close(facing(0, 60, 0).pitch, -30); close(facing(0, 0, -90).yaw, 90); close(facing(0, 0, 90).yaw, 270);
});
test('seats turn into the right directions', () => {
  // four people at N, E, S, W facing the middle; from the south seat, west is 45 left and east 45 right
  const t = turns([180, 270, 0, 90], 2); close(t[0], 0); close(t[1], 45); close(t[3], -45);
  assert.deepEqual(turns([null, 90], 0), {});
});
test('an iPhone keeps its bearings when lifted upright, and says when it has none', () => {
  const s = new Sensor(), bias = 77; assert.equal(s.state, 'none');
  s.relative({ alpha: 10, beta: 85, gamma: 0, webkitCompassHeading: 200 }); assert.equal(s.state, 'flat');
  for (let i = 0; i < 50; i++) s.relative({ alpha: 360 - 120 + bias, beta: 40, gamma: 0, webkitCompassHeading: 120, webkitCompassAccuracy: 10 });
  s.relative({ alpha: 360 - 150 + bias, beta: 90, gamma: 0, webkitCompassHeading: 330, webkitCompassAccuracy: 10 });
  close(s.yaw, 150);
});
test('Android: smooth gyro is lined up with the compass, in either event order', () => {
  for (const first of ['a', 'r']) { const s = new Sensor(), a = { alpha: 300, beta: 80, gamma: 5 }, r = { alpha: 20, beta: 80, gamma: 5 };
    if (first === 'a') { s.absolute(a); s.solo = false; s.off = null; } s.relative(r); s.absolute(a); close(s.yaw, facing(300, 80, 5).yaw); }
});
// Imperfect rooms: uneven seats, uneven distances, every compass wrong by its own amount, hands not steady.
function accuracy(n, sd, runs = 1500) {
  const N = s => s * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  let first = 0, taught = 0, total = 0;
  for (let k = 0; k < runs; k++) {
    const pos = Array.from({ length: n }, (_, i) => { const a = (i * 360 / n + N(5)) * Math.PI / 180, r = 1.3 + N(.12); return [r * Math.sin(a), r * Math.cos(a)]; });
    const bias = pos.map(() => N(sd)), head = (i, x, y) => Math.atan2(x - pos[i][0], y - pos[i][1]) * 180 / Math.PI + bias[i] + N(3);
    const seats = pos.map((_, i) => (head(i, 0, 0) + 720) % 360), t = new Table(seats, 0), ids = pos.map((_, i) => i).slice(1);
    const hit = j => (t.near(head(0, ...pos[j]), ids)[0] || {}).j === j;
    const j = 1 + k % (n - 1); total++; if (hit(j)) first++;
    for (const x of ids) t.learn(x, head(0, ...pos[x]), true); if (hit(j)) taught++;
  }
  return [first / total, taught / total];
}
test('names the right person despite bad compasses', () => {
  for (const [n, sd] of [[4, 10], [5, 10], [5, 20], [6, 10], [8, 10], [8, 20]]) {
    const [a, b] = accuracy(n, sd); console.log(`${n} players, compass off by ~${sd}°: right first time ${(a * 100).toFixed(0)}%, after a confirmation ${(b * 100).toFixed(0)}%`);
    assert.ok(b > .97); if (n <= 5 && sd === 10) assert.ok(a > .9);
  }
});
