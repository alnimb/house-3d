import * as THREE from 'three';

export function buildEnvironment(house) {
  house.scene.background = skybox();
  house.scene.fog = new THREE.Fog(0xe4ece6, 30, 65);
  createGround(house);
  createPath(house);
  createTrees(house);
  house.box(1.5, 0.24, 0.8, 0x899b7c, -8, 0.08, 1.8);
  house.box(0.95, 0.18, 0.6, 0x9db58c, 8, 0.05, -2.1);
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
  house.box(140, 0.16, 140, 0xffffff, 0, -0.16, 0, {
    map: house.surface('grass', 50, 50),
  });
  house.box(16, 0.12, 13, 0xffffff, 0, -0.03, 0, {
    map: house.surface('paving', 8, 6.5),
  });
}

function createPath(house) {
  house.box(2.2, 0.025, 5.1, 0xffffff, 0, -0.05, 8.5, {
    map: house.surface('paving', 1, 3),
  });
}

function createTrees(house) {
  for (const [x, z, scale] of [
    [-10, -7, 1],
    [-10, 5, 0.82],
    [10, 7, 1.1],
    [10, -6, 0.9],
    [-7, 9, 0.75],
  ]) {
    house.cylinder(0.12 * scale, 0.18 * scale, 1.2 * scale, 0x8c7655, x, 0.55 * scale, z);
    for (const [dx, dy, dz, radius] of [
      [0, 1.4, 0, 0.6],
      [-0.35, 1.52, 0.1, 0.43],
      [0.32, 1.56, -0.12, 0.45],
      [0.03, 1.85, 0.05, 0.35],
    ])
      house.sphere(radius * scale, 0x779a72, x + dx * scale, dy * scale, z + dz * scale);
  }
}
