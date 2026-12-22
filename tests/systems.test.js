import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Resident } from '../src/characters.js';
import { Activity, section } from '../src/analysis.js';
import { Reservoir } from '../src/rain.js';
import { SlidingDoor } from '../src/upperDevices.js';
import { FLOOR_Y } from '../src/layout.js';
import { FLOOR } from '../src/modelKit.js';
function person() {
  return new Resident(
    new THREE.Group(),
    ['Idle', 'Walk'].map((name) => new THREE.AnimationClip(name, 1, [])),
  );
}
function until(r, done) {
  for (let i = 0; i < 10000; i++) {
    if (done()) return;
    for (const door of r.doors ?? []) door.update(1 / 60, null, 0.18, r);
    r.update(1 / 60, null, 0.18);
  }
  assert.fail('Timed out ' + r.status);
}
test('daily cycle crosses closed upper doors, reaches each stop and returns downstairs', () => {
  const r = person();
  r.rate = 4;
  r.doors = [-0.1, 2.68].map((x) => {
    const g = new THREE.Group();
    g.position.set(x, 0, 0.23);
    const d = new SlidingDoor(g, 1.24, -1);
    d.open = false;
    d.update(1, null, 0.18);
    return d;
  });
  r.setDaily(true);
  for (const name of ['餐厅', '厨房', '书房', '主卧', '客厅']) {
    until(r, () => r.goal === name && !r.moving);
    assert.equal(r.ground, ['书房', '主卧'].includes(name) ? FLOOR_Y : FLOOR);
  }
  assert.ok(r.doors.every((d) => d.progress === 1));
});
test('alarm during ascent or in the study returns to the original journey', () => {
  for (const upstairs of [false, true]) {
    const r = person();
    r.go('书房');
    until(r, () => (upstairs ? !r.moving : r.level === 'stairs' && r.ground > 1.8));
    const saved = r.model.position.clone();
    r.startEvacuation({ progress: 1 });
    let last = r.ground;
    until(r, () => {
      assert.ok(r.ground <= last + 1e-6);
      last = r.ground;
      return !r.moving;
    });
    assert.equal(r.status, '已撤至室外');
    r.endEvacuation();
    assert.deepEqual(r.model.position, saved);
    until(r, () => !r.moving);
    assert.equal(r.status, '书房休息');
    r.go('客厅');
    until(r, () => r.level === 'stairs');
    r.go('主卧');
    until(r, () => !r.moving);
    assert.equal(r.status, '主卧休息');
  }
});
test('sliding privacy door stops for a visitor and continues when clear', () => {
  const d = new SlidingDoor(new THREE.Group(), 1.16, 1, true);
  d.open = false;
  for (let i = 0; i < 60; i++) d.update(1 / 60, { x: 0, z: 0 }, 0.18);
  assert.ok(d.blocked);
  assert.ok(!d.touches(0, 0, 0.18));
  d.update(1, null, 0.18);
  assert.ok(d.touches(0, 0, 0.18));
  d.reset();
  assert.equal(d.status, '已打开');
});
test('activity counts entries separately from dwell time and splits the two floors', () => {
  const a = new Activity(),
    r = person();
  for (let i = 0; i < 3; i++) a.record(r, 1);
  assert.deepEqual(a.layers[0].zones.get('客厅'), { name: '客厅', seconds: 3, visits: 1 });
  r.go('书房');
  until(r, () => {
    a.record(r, 1 / 60);
    return !r.moving;
  });
  assert.equal(a.layers[1].zones.get('书房').visits, 1);
  assert.ok(a.layers[1].seconds > 0);
  a.clear();
  assert.ok(a.layers.every((l) => !l.seconds && !l.cells.size && !l.trail.length));
});
test('rainwater balance includes simultaneous irrigation, overflow and dry stop', () => {
  const m = new Reservoir();
  m.raining = true;
  m.advance(25);
  assert.equal(m.overflow, 100);
  m.irrigating = true;
  m.advance(10);
  assert.equal(m.overflow, 190);
  m.raining = false;
  m.advance(50);
  assert.equal(m.stored, 0);
  assert.ok(!m.irrigating);
  assert.equal(m.used + m.overflow, m.collected);
  m.reset();
  assert.equal(m.collected, 0);
});
test('all cut axes share a plane, preserve the surroundings and restore the building', () => {
  const mesh = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const wall = mesh(),
    tree = mesh(),
    house = { renderer: {}, outdoors: new Set([tree]), scene: { children: [wall, tree] } };
  for (const axis of ['X', 'Y', 'Z']) {
    section(house, axis, 1);
    const p = new THREE.Vector3();
    p[axis.toLowerCase()] = 2;
    assert.ok(wall.material.clippingPlanes[0].distanceToPoint(p) < 0);
    assert.equal(tree.material.clippingPlanes, null);
    section(house, axis, 3);
    assert.ok(house.cutPlane.distanceToPoint(p) > 0);
  }
  section(house, null);
  assert.equal(house.sectionActive, false);
  assert.ok(house.cutPlane.distanceToPoint(new THREE.Vector3(7, 7, 7)) > 0);
});
