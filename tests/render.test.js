import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createReflections } from '../src/reflections.js';
import { HouseScene } from '../src/scene.js';

test('reflect one cube face per idle frame, publish only complete and current panes', async () => {
  const scene = new THREE.Scene();
  scene.background = new THREE.CubeTexture();
  const pane = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  scene.add(pane);
  let target = null;
  const faces = [];
  const renderer = {
    coordinateSystem: THREE.WebGLCoordinateSystem,
    getRenderTarget: () => target,
    setRenderTarget: (value, face) => {
      target = value;
      if (value) faces.push(face);
    },
    compileAsync: async () => {},
    render: () => assert.ok(target?.isWebGLCubeRenderTarget),
  };
  const house = {
    scene,
    renderer,
    ambient: new THREE.HemisphereLight(),
    daylight: 1,
    roof: scene,
    secondFloor: scene,
    windowProgress: 0,
    airflowOpen: false,
    doors: [],
    hour: 10,
  };
  const refresh = createReflections(house, scene, pane.material);
  await Promise.resolve();
  faces.length = 0;
  const map = pane.material.uniforms.localMap;
  for (let i = 0; i < 3; i++) refresh();
  assert.deepEqual(faces, [0, 1, 2]);
  assert.equal(map.value, scene.background);
  house.hour = 21;
  for (let i = 0; i < 5; i++) refresh();
  assert.equal(map.value, scene.background);
  refresh();
  assert.notEqual(map.value, scene.background);
  assert.equal(target, null);
  refresh();
  assert.deepEqual(faces, [0, 1, 2, 0, 1, 2, 3, 4, 5]);
});

test('camera motion, held keys and a moving resident defer background rendering', () => {
  const h = {
    keyboard: { pressed: new Set() },
    camera: new THREE.PerspectiveCamera(),
    renderer: { shadowMap: { needsUpdate: false } },
    previousCamera: new THREE.Matrix4(),
    quietTime: 0,
    shadowAge: 0,
    refreshGlass() {
      this.count++;
    },
    count: 0,
  };
  function frames(n) {
    for (let i = 0; i < n; i++) HouseScene.prototype.updateRenderWork.call(h, 1 / 60);
  }
  h.keyboard.pressed.add('KeyW');
  frames(40);
  h.keyboard.pressed.clear();
  for (let i = 0; i < 40; i++) {
    h.camera.rotation.y += 0.1;
    frames(1);
  }
  h.resident = { moving: true };
  frames(40);
  h.resident.moving = false;
  frames(1);
  h.renderer.shadowMap.needsUpdate = false;
  frames(20);
  assert.equal(h.count, 0);
  frames(12);
  assert.ok(h.count > 0);
});
