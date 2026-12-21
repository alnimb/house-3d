import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateDay, capacity } from '../src/energy.js';

test('hourly balance, storage losses and comparable purchase totals', () => {
  for (const weather of ['sunny', 'cloudy'])
    for (const smartMode of ['home', 'away', 'movie'])
      for (const ac of [true, false])
        for (const fan of [true, false]) {
          const { hours, totals } = simulateDay({ weather, smartMode, ac, fan });
          let previous = 0;
          assert.equal(hours.length, 24);
          for (const r of hours) {
            assert.ok(
              Math.abs(r.generation + r.discharge + r.grid - r.use - r.charge - r.surplus) < 1e-8,
            );
            assert.ok(Math.abs(previous + 0.95 * r.charge - r.discharge / 0.95 - r.stored) < 1e-8);
            assert.ok(r.stored >= 0 && r.stored <= capacity && r.grid >= 0);
            assert.ok(r.charge * r.discharge === 0 && Math.max(r.charge, r.discharge) <= 3);
            if (r.hour <= 6 || r.hour >= 18) assert.equal(r.generation, 0);
            previous = r.stored;
          }
          assert.ok(totals[0] >= totals[1] && totals[1] >= totals[2]);
          assert.equal(
            totals[2],
            hours.reduce((sum, r) => sum + r.grid, 0),
          );
        }
});
test('sunny day charges before noon and supplies the evening peak', () => {
  const options = { weather: 'sunny', smartMode: 'home', ac: true, fan: false };
  const { hours } = simulateDay(options);
  assert.equal(hours[12].generation, 4.8);
  assert.ok(hours[10].charge > 0 && hours[18].discharge > 0);
  assert.ok(simulateDay({ ...options, weather: 'cloudy' }).hours[12].grid > 0);
  assert.deepEqual(simulateDay(options).hours, hours);
});
