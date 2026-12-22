import * as THREE from 'three';
import { createBackdrop } from './landscape.js';
import { plantGarden } from './garden.js';
import { slopeTop } from './modelKit.js';

const grassY = -0.08;
const pavingY = 0.03;
const pavingHalfWidth = 8;
const pavingHalfDepth = 6.5;

export function groundHeightAt(x, z) {
  return Math.abs(x) <= pavingHalfWidth && Math.abs(z) <= pavingHalfDepth ? pavingY : grassY;
}

export function buildEnvironment(house, onReady) {
  house.scene.background = skybox();
  house.scene.fog = new THREE.Fog(0xe4ece6, 30, 65);
  createGround(house);
  createPath(house);
  createBoundaryWall(house);
  // Reserve the path-lamp material before the lighting pass. The heavy garden
  // instancing can then wait until the first usable frame has appeared.
  house.pathLamps = house.mat(0xffefbf, { emissive: 0xffbc58 });
  const populateGarden = () => {
    const start = house.scene.children.length;
    plantGarden(house, grassY);
    createBackdrop(house, grassY);
    for (const obj of house.scene.children.slice(start)) house.outdoors.add(obj);
    onReady?.();
    house.renderer.shadowMap.needsUpdate = true;
  };
  if (typeof window.requestIdleCallback === 'function')
    window.requestIdleCallback(populateGarden, { timeout: 700 });
  else setTimeout(populateGarden, 80);
  house.box(1.5, 0.24, 0.8, 0x899b7c, -pavingHalfWidth - 0.75, grassY + 0.12, 1.8);
  house.box(0.95, 0.18, 0.6, 0x9db58c, pavingHalfWidth + 0.475, grassY + 0.09, -2.1);
}

function createBoundaryWall(house) {
  const wallColor = 0xc9c9b9;
  const capColor = 0x8b8172;
  const height = 1.28;
  const y = grassY + height / 2;
  const sideX = 9.35;
  const frontZ = 7.2;
  const backZ = -7.2;
  const sideLength = 14.55;
  const frontSegment = 6.95;

  // Three sides create a clear property boundary while the front gate stays open
  // for the camera path and the evacuation demonstration.
  house.box(0.22, height, sideLength, wallColor, -sideX, y, 0, {
    roughness: 0.9,
  });
  house.box(0.22, height, sideLength, wallColor, sideX, y, 0, {
    roughness: 0.9,
  });
  house.box(2 * sideX, height, 0.22, wallColor, 0, y, backZ, {
    roughness: 0.9,
  });
  house.box(frontSegment, height, 0.22, wallColor, -(sideX - frontSegment / 2), y, frontZ, {
    roughness: 0.9,
  });
  house.box(frontSegment, height, 0.22, wallColor, sideX - frontSegment / 2, y, frontZ, {
    roughness: 0.9,
  });

  for (const [x, z] of [
    [-sideX, 0],
    [sideX, 0],
    [-3.45, frontZ],
    [3.45, frontZ],
  ]) {
    house.box(0.38, 1.68, 0.38, capColor, x, grassY + 0.84, z, {
      roughness: 0.82,
    });
  }
  const gate = house.tag(
    house.box(5.1, 1.1, 0.08, 0x665447, 0, grassY + 0.55, frontZ - 0.02, {
      transparent: true,
      opacity: 0.22,
      roughness: 0.72,
    }),
    '庭院入口围墙',
    '住宅庭院围墙与开放式入口，围合庭院并保持消防疏散通道畅通。',
    () => '正常',
  );
  gate.castShadow = false;
  for (const x of [-2.28, -1.52, -0.76, 0, 0.76, 1.52, 2.28])
    house.box(0.05, 0.86, 0.12, 0x3f4b46, x, grassY + 0.5, frontZ - 0.09, {
      roughness: 0.7,
    });
}

function skybox() {
  const face = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    return canvas;
  };
  const side = face();
  const texture = new THREE.CubeTexture([side, side, face(), face(), side, side]);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function paintSky(texture, zenith, horizon) {
  const [side, , top, base] = texture.images;
  const ctx = side.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, side.height);
  gradient.addColorStop(0, zenith);
  gradient.addColorStop(0.31, zenith);
  gradient.addColorStop(0.54, horizon);
  for (const [canvas, fill] of [
    [side, gradient],
    [top, zenith],
    [base, horizon],
  ]) {
    const context = canvas.getContext('2d');
    context.fillStyle = fill;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  texture.needsUpdate = true;
}

function createGround(house) {
  const grass = house.box(140, 0.16, 140, 0xd4e6be, 0, grassY - 0.08, 0, {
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
