import * as THREE from 'three';
import { slopeTop } from './modelKit.js';

const grassY = -0.08;
const pavingY = 0.03;
const pavingHalfWidth = 8;
const pavingHalfDepth = 6.5;

export function groundHeightAt(x, z) {
  return Math.abs(x) <= pavingHalfWidth && Math.abs(z) <= pavingHalfDepth ? pavingY : grassY;
}

export function buildEnvironment(house) {
  house.scene.background = skybox();
  house.scene.fog = new THREE.Fog(0xe4ece6, 30, 65);
  createGround(house);
  createPath(house);
  createTrees(house);
  house.box(1.5, 0.24, 0.8, 0x899b7c, -pavingHalfWidth - 0.75, grassY + 0.12, 1.8);
  house.box(0.95, 0.18, 0.6, 0x9db58c, pavingHalfWidth + 0.475, grassY + 0.09, -2.1);
}

function skybox() {
  const side = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, '#b7d2df');
    gradient.addColorStop(0.52, '#dce9e6');
    gradient.addColorStop(1, '#eff0e3');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    return canvas;
  };
  const cap = (color) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 16, 16);
    return canvas;
  };
  const texture = new THREE.CubeTexture([
    side(),
    side(),
    cap('#b7d2df'),
    cap('#eff0e3'),
    side(),
    side(),
  ]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createGround(house) {
  const grass = house.box(140, 0.16, 140, 0xffffff, 0, grassY - 0.08, 0, {
    map: house.surface('grass', 50, 50),
  });
  const paving = house.box(
    2 * pavingHalfWidth,
    pavingY - grassY,
    2 * pavingHalfDepth,
    0xffffff,
    0,
    (pavingY + grassY) / 2,
    0,
    {
      map: house.surface('paving', pavingHalfWidth, pavingHalfDepth),
    },
  );
  // Let the opaque building fill the depth buffer before shading the grounds behind it.
  paving.renderOrder = 1;
  grass.renderOrder = 2;
  grass.castShadow = paving.castShadow = false;
}

function createPath(house) {
  // Meet the apron edge exactly and taper to a 2 cm lip at the lawn end.
  const length = 11.05 - pavingHalfDepth;
  const endY = grassY + 0.02;
  const thickness = (pavingY + endY) / 2 - grassY;
  const path = house.box(
    2.2,
    thickness,
    length,
    0xffffff,
    0,
    grassY + thickness / 2,
    pavingHalfDepth + length / 2,
    {
      map: house.surface('paving', 1, 2.5),
    },
  );
  slopeTop(path, (endY - pavingY) / length);
}

function createTrees(house) {
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.18, 1.2, 12),
    house.mat(0x8c7655),
    5,
  );
  const crowns = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 12, 8),
    house.mat(0x779a72),
    20,
  );
  trunks.castShadow = crowns.castShadow = trunks.receiveShadow = true;
  const matrix = new THREE.Matrix4();
  let trunk = 0,
    crown = 0;
  for (const [x, z, scale] of [
    [-10, -7, 1],
    [-10, 5, 0.82],
    [10, 7, 1.1],
    [10, -6, 0.9],
    [-7, 9, 0.75],
  ]) {
    const baseY = groundHeightAt(x, z);
    const height = 1.2 * scale;
    trunks.setMatrixAt(
      trunk++,
      matrix.makeScale(scale, scale, scale).setPosition(x, baseY + height / 2, z),
    );
    for (const [dx, dy, dz, radius] of [
      [0, 1.4, 0, 0.6],
      [-0.35, 1.52, 0.1, 0.43],
      [0.32, 1.56, -0.12, 0.45],
      [0.03, 1.85, 0.05, 0.35],
    ]) {
      const r = radius * scale;
      crowns.setMatrixAt(
        crown++,
        matrix
          .makeScale(r, r, r)
          .setPosition(x + dx * scale, baseY + (dy + 0.05) * scale, z + dz * scale),
      );
    }
  }
  house.scene.add(trunks, crowns);
}
