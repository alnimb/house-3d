import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Walk } from '../src/walk.js';
import { FLOOR, modelKit } from '../src/modelKit.js';
import { buildHouse } from '../src/house.js';
import { furnish } from '../src/furniture.js';
import { buildSecondFloor } from '../src/secondFloor.js';
import { stair, FLOOR_Y, balcony } from '../src/layout.js';

function near(value, expected) {
  assert.ok(Math.abs(value - expected) < 1e-6, `expected ${expected}, got ${value}`);
}

test('the stair follows all sixteen risers, allows reversal and blocks side entry', () => {
  const walk = new Walk(new THREE.PerspectiveCamera(), []);
  walk.enter();
  const p = walk.camera.position;
  walk.tryMove(0, stair.z - p.z);
  const eye = p.y - FLOOR;
  walk.tryMove(stair.foot, 0);
  for (let i = 1; i <= stair.count; i++) {
    for (let j = 1; j <= 4; j++) {
      walk.tryMove(-stair.tread / 4, 0);
      near(p.y, FLOOR + eye + stair.rise * (i - 1 + j / 4));
    }
    near(p.y, FLOOR + eye + stair.rise * i);
  }
  walk.tryMove(-0.35, 0);
  assert.equal(walk.level, 'upper');
  assert.equal(walk.groundVisitor, null);
  near(p.y, FLOOR_Y + eye);
  walk.tryMove(2, 0);
  assert.equal(walk.level, 'stairs');
  const y = p.y;
  walk.tryMove(0, -2);
  assert.ok(p.z > stair.z - stair.half + walk.radius);
  near(p.y, y);
  walk.tryMove(-2, 0);
  assert.equal(walk.level, 'upper');
  walk.tryMove(0, -1.5);
  walk.tryMove(2, 0);
  walk.tryMove(0, 3);
  assert.ok(p.z < stair.z - stair.half);
  assert.equal(walk.level, 'upper');
  walk.enter();
  assert.equal(walk.level, 'ground');
  assert.equal(walk.groundVisitor, p);
  walk.tryMove(0, -4.3);
  walk.tryMove(-3.2, 0);
  walk.tryMove(0, 3);
  assert.ok(p.z < stair.z - stair.half);
  assert.equal(walk.level, 'ground');
});

test('the furnished house allows a round trip through the stair, rooms and balcony', () => {
  // Build the actual models without a WebGL context. Only textures and selection UI are stubbed.
  const doors = [];
  const walk = new Walk(new THREE.PerspectiveCamera(), doors);
  const house = {
    walk,
    doors,
    scene: new THREE.Scene(),
    surface: () => new THREE.Texture(),
    mat: (color, options) => new THREE.MeshStandardMaterial({ color, ...options }),
    tag(object, name, description, status) {
      object.userData.info = { name, description, status };
      return object;
    },
  };
  const kit = modelKit(house);
  buildHouse(house, kit);
  buildSecondFloor(house, kit);
  walk.addStructure(kit.root);
  const start = kit.root.children.length;
  furnish(kit);
  for (const piece of kit.root.children.slice(start)) walk.addObstacle(piece);
  const p = walk.camera.position;
  function reach(x, z) {
    walk.tryMove(x - p.x, z - p.z);
    near(p.x, x);
    near(p.z, z);
  }
  walk.enter();
  walk.tryMove(0, -4);
  assert.ok(p.z > 4.5);
  house.entryDoor.open = true;
  house.entryDoor.update(1, p, walk.radius);
  reach(0, stair.z);
  reach(-5.91, stair.z);
  assert.equal(walk.level, 'upper');
  reach(-5.91, 2.84);
  reach(-0.38, 2.84);
  walk.resident = { overlaps: () => true };
  assert.equal(walk.canStand(-3.6, -3.6), false);
  assert.equal(walk.canStand(4.11, -4.07), false);
  assert.equal(walk.canStand(5.5, 3.27), false);
  assert.equal(walk.canStand(2.05, 5.05), false);
  reach(-0.38, 6.03);
  walk.tryMove(0, 3);
  assert.ok(p.z < balcony.front - walk.radius);
  reach(-0.38, -0.77);
  reach(-0.38, 1.96);
  reach(2.68, 1.96);
  reach(2.68, -0.91);
  reach(2.68, 1.96);
  reach(4.53, 1.96);
  reach(4.53, 4.14);
  reach(4.53, 1.96);
  reach(-0.38, 1.96);
  reach(-0.38, 2.84);
  reach(-5.91, 2.84);
  reach(-5.91, stair.z);
  walk.resident = null;
  reach(0, stair.z);
  assert.equal(walk.level, 'ground');
  reach(0, 6.45);
});
