import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Resident } from '../src/characters.js';
import { EXIT_Z } from '../src/safety.js';
import { floorHeight } from '../src/walk.js';

function createResident() {
  const clips = ['Idle', 'Walk'].map((name) => new THREE.AnimationClip(name, 1, []));
  return new Resident(new THREE.Group(), clips);
}

function advance(resident, seconds, visitor = null) {
  for (let i = 0; i < seconds * 60; i++) resident.update(1 / 60, visitor, 0.18);
}

test('wait for the door, yield, cross the entrance and stay outside', () => {
  const r = createResident();
  r.toggle();
  advance(r, 6);
  assert.equal(r.status, '餐厅休息');
  const door = { progress: 0 };
  const p = r.model.position;
  const start = p.clone();
  r.startEvacuation(door);
  advance(r, 2);
  assert.deepEqual(p, start);
  door.progress = 1;
  advance(r, 5, { x: 0, z: 3 });
  assert.ok(r.waiting && p.z < 3);
  for (let i = 0; i < 360; i++) {
    r.update(1 / 60, null, 0.18);
    if (p.z > 3.3) assert.equal(p.x, 0);
    assert.equal(p.y, floorHeight(p.x, p.z));
  }
  assert.equal(p.z, EXIT_Z);
  assert.equal(r.status, '已撤至室外');
  assert.equal(r.walk.weight, 0);
  r.endEvacuation();
  assert.deepEqual(p, start);
  assert.equal(r.status, '餐厅休息');
});

test('an interrupted drill restores a paused trip and reset clears the drill', () => {
  const r = createResident();
  r.toggle();
  advance(r, 2);
  r.toggle();
  const start = r.model.position.clone();
  const door = { progress: 1 };
  r.startEvacuation(door);
  advance(r, 2);
  r.toggle();
  assert.equal(r.paused, false);
  r.startEvacuation(door);
  r.endEvacuation();
  assert.deepEqual(r.model.position, start);
  assert.equal(r.status, '行走暂停');
  r.toggle();
  assert.equal(r.status, '前往餐厅');
  r.startEvacuation(door);
  r.reset();
  advance(r, 2);
  assert.equal(r.status, '客厅休息');
});
