const test = require('node:test'), assert = require('node:assert');
const { Game } = require('../rules');
const seated = () => { const g = new Game(['A', 'B', 'C']); for (const i of [0, 1, 2]) g.input(i, 'seat', [i * 120, 6]); g.advance(); return g; };
test('4000 random games with 2-8 players all finish and stay consistent', () => {
  for (let n = 0; n < 4000; n++) {
    const size = 2 + n % 7, g = new Game(Array.from({ length: size }, (_, i) => 'P' + i));
    let steps = 0;
    while (g.phase !== 'over') {
      assert.ok(++steps < 2000, 'stuck in ' + g.phase);
      for (const i of g.pending()) { if (g.phase === 'nerve') g.input(i, 'nerve', Math.random() < .4); else g.auto(i); if (g.phase === 'split') break; }
      g.advance();
      for (const p of g.players) assert.ok(p.live >= 0 && p.blank >= 0 && p.wounds >= 0 && p.money >= 0);
    }
    assert.ok(g.round === 7 || g.alive().length < 2);
  }
});
test('nobody can see a secret before the reveal', () => {
  const g = seated();
  g.input(1, 'load', 'live');
  assert.equal(g.view(0).players[1].load, null); assert.equal(g.view(1).players[1].load, 'live');
  g.input(0, 'load', 'blank'); g.input(2, 'load', 'blank'); g.advance();
  g.input(1, 'aim', 0); assert.equal(g.view(0).players[1].aim, null);
  g.input(0, 'aim', 2); g.input(2, 'aim', 1); g.advance();
  assert.equal(g.view(0).players[1].aim, 0); assert.equal(g.view(0).players[1].load, null);
  if (g.phase === 'boss') { g.input(g.boss, 'boss', null); g.advance(); }
  g.input(0, 'nerve', true); assert.equal(g.view(1).players[0].duck, null);
});
test('illegal moves are refused', () => {
  const s = new Game(['A', 'B', 'C']); for (const v of [360, '5', NaN, undefined, {}, [360, 5], [10, 0], [10, NaN], [1], [1, 2, 3], ['1', 2]]) assert.equal(s.input(0, 'seat', v), false);
  const g = seated();
  for (const [t, v] of [['aim', 1], ['load', 'x'], ['load', null], ['split', 1]]) assert.equal(g.input(0, t, v), false);
  for (const i of [0, 1, 2]) g.input(i, 'load', 'blank');
  assert.equal(g.input(0, 'load', 'live'), false); g.advance();
  for (const v of [0, 7, -1, '1', null, 1.5]) assert.equal(g.input(0, 'aim', v), false);
  assert.equal(g.input(0, 'aim', 1), true); assert.equal(g.input(0, 'aim', 2), false);
});
