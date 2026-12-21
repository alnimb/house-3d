import test from 'node:test';
import assert from 'node:assert/strict';
import { Climate, rooms, metrics, field } from '../src/climate.js';

test('centre readings match the field for all rooms and layers', () => {
  const c = new Climate();
  for (const [room] of rooms) {
    const morning = c.sample(room, 6, 0);
    const noon = c.sample(room, 12, 0);
    assert.ok(noon.temperature > morning.temperature);
    for (const key of Object.keys(metrics)) {
      assert.equal(field(room, key, noon[key], 0, 0, 0), noon[key]);
      assert.ok(c.sample(room, 12, 1)[key] < noon[key]);
    }
  }
});

test('cooking triggers fresh air, opening windows speeds recovery and reset clears it', () => {
  const a = new Climate(),
    b = new Climate();
  for (const c of [a, b]) {
    c.cooking();
    assert.equal(c.running, true);
  }
  for (let i = 0; i < 50; i++) {
    a.advance(0.1, 0);
    b.advance(0.1, 1);
  }
  assert.equal(a.running, true);
  assert.equal(b.running, false);
  assert.equal(b.completed, true);
  for (let i = 0; i < 100; i++) a.advance(0.1, 0);
  assert.equal(a.running, false);
  assert.ok(a.sample('厨房', 12, 0).co2 <= 900);
  a.cooking();
  a.reset();
  assert.deepEqual(a, new Climate());
});
