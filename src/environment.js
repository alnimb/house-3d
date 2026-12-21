import * as THREE from 'three';
import { plantGarden } from './garden.js';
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
  plantGarden(house, grassY);
  house.box(1.5, 0.24, 0.8, 0x899b7c, -pavingHalfWidth - 0.75, grassY + 0.12, 1.8);
  house.box(0.95, 0.18, 0.6, 0x9db58c, pavingHalfWidth + 0.475, grassY + 0.09, -2.1);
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
  gradient.addColorStop(0.52, horizon);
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
