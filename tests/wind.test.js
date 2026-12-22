import test from 'node:test';
import assert from 'node:assert/strict';
import { WindField, N, M, H } from '../src/wind.js';

const base = { bearing: 270, speed: 4, windows: true, entry: false, bed: false, bath: false };

test('closed windows, zero wind and equal exposure produce no cross-flow', () => {
  const w = new WindField();
  for (const option of [{ windows: false, entry: true }, { speed: 0 }, { bearing: 315 }]) {
    w.update({ ...base, ...option });
    assert.ok(Math.max(...w.speed) < 1e-6);
    assert.equal(w.stats.low, 1);
    assert.equal(w.seeds.length, 0);
  }
});
test('face velocities conserve flow, block solid walls, and respect single openings', () => {
  const w = new WindField();
  for (const entry of [true, false]) {
    w.update({ ...base, entry, bed: true, bath: true });
    const [l, r, b, f] = w.faces;
    let inlet = 0,
      outlet = 0;
    for (let i = 0; i < N * M; i++) {
      assert.ok(Math.abs(l[i] - r[i] + b[i] - f[i]) < 1e-5);
      const x = ((i % N) + 1) * H - 6,
        z = (Math.floor(i / N) + 0.5) * H - 4.5;
      if ((x === -1.25 && z < -1) || (x === 1.75 && Math.abs(z) > 1)) assert.equal(r[i], 0);
      if (Math.floor(i / N) === M / 2 - 1 && (x <= -1.25 || x > 1.75)) assert.equal(f[i], 0);
      if (i % N === 0) inlet += l[i];
      if (i < N) outlet -= b[i];
      if (i >= N * (M - 1)) outlet += f[i];
    }
    assert.ok(inlet > 0.01 && Math.abs(inlet - outlet) < 0.001);
  }
});
test('wind direction reverses transport and speed scales field without solving again', () => {
  const w = new WindField(),
    v = {};
  w.update(base);
  const m = w.stats.mean;
  const low = w.stats.low;
  w.sample(-5.8, 2.5, v);
  assert.ok(v.x > 0);
  const u = v.x;
  w.solve = () => assert.fail('unnecessary solve');
  w.update({ ...base, bearing: 90 });
  w.sample(-5.8, 2.5, v);
  assert.ok(Math.abs(v.x + u) < 1e-6);

  w.update({ ...base, bearing: 90, speed: 2 });
  assert.ok(Math.abs(w.stats.mean - m / 2) < 1e-10);
  assert.ok(w.stats.low > low);
  assert.equal(w.update({ ...base, bearing: 90, speed: 2 }), false);
});
test('tracers stay out of sealed rooms and opening the entry changes the low-speed area', () => {
  const w = new WindField();
  w.update({ ...base, bearing: 0 });
  const before = w.stats.low;
  w.update({ ...base, bearing: 0, entry: true });
  assert.ok(w.stats.low < before);
  for (const row of w.stats.rooms.filter((r) => ['卧室', '卫生间'].includes(r.name)))
    assert.equal(row.low, 1);
  for (let i = 0; i < 50; i++) {
    const p = { x: 3 + i * 0.03, z: -4.4 },
      v = {};
    for (let k = 0; k < 500 && w.advance(p, 0.1, v); k++) {
      assert.ok(p.z < 0 ? p.x >= -1.25 : p.x <= 1.75);
    }
  }
});

test('cached directional superposition preserves inlet and outlet balance with three openings', () => {
  const w = new WindField();
  for (const bearing of [0, 30, 135, 200, 270, 350]) {
    w.update({ ...base, entry: true, bearing });
    const [west, north, south] = w.stats.flux;
    assert.ok(Math.abs(west + north + south) < 0.001);
    if (!bearing) assert.ok(north > 0 && south < 0);
  }
  assert.equal(w.bases.size, 1);
});
