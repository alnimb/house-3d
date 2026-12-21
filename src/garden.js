import * as THREE from 'three';
import { seeded } from './finishes.js';

// A single draw per shape, with per-instance colour and orientation.
export function plantGarden(house, grassY) {
  const rand = seeded(31597);
  const pick = (palette) => palette[Math.floor(rand() * palette.length)];
  const leaves = [0x477c52, 0x699946, 0x7b9e50, 0x417658, 0x81a567];
  const bushes = [0x406745, 0x4b8362, 0x668c4e, 0x869950];
  const stone = [0x999585, 0xa6a89c, 0x807e72];
  const petals = [0xe39051, 0xffdd85, 0xeab2a2, 0xf7ecd4, 0xb59bc5];
  const batches = [];
  function batch(geometry, mat = house.mat(0xffffff, { flatShading: true })) {
    const entries = [];
    batches.push({ geometry, mat, entries });
    return (color, x, y, z, w, h, d, roll = 0, yaw = 0) =>
      entries.push({ color, x, y, z, w, h, d, roll, yaw });
  }
  const shrub = batch(new THREE.IcosahedronGeometry(1, 0));
  const crown = batch(new THREE.DodecahedronGeometry(1, 0));
  const wood = batch(new THREE.CylinderGeometry(0.68, 1, 1, 7));
  const slab = batch(new THREE.BoxGeometry(1, 1, 1));
  const blade = batch(new THREE.ConeGeometry(1, 1, 4));
  const lamp = house.mat(0xffefbf, { emissive: 0xffbc58 });
  house.pathLamps = lamp;
  const glow = batch(new THREE.CylinderGeometry(1, 1, 1, 10), lamp);

  function tree(x, z, s) {
    const height = s * 2.15;
    wood(0x79513a, x, grassY + height / 2, z, 0.145 * s, height, 0.145 * s);
    const hue = pick([0x397350, 0x6e9141, 0x55864c, 0x638962]);
    for (let n = 0; n < 5; n++) {
      const a = n * 2.4;
      const dx = Math.cos(a) * 0.65 * s,
        dz = Math.sin(a) * 0.65 * s;
      const y = grassY + height + n * 0.158 * s;
      wood(
        0x785640,
        x + dx / 2,
        y - 0.57 * s,
        z + dz / 2,
        0.075 * s,
        1.34 * s,
        0.075 * s,
        -0.52,
        -a,
      );
      crown(hue, x + dx, y, z + dz, 0.91 * s, 0.8 * s, 0.85 * s, 0.2, a);
      for (let k = 0; k < 4; k++) {
        const angle = rand() * 6.283,
          r = (0.35 + rand() * 0.4) * s;
        crown(
          pick(leaves),
          x + dx + 0.66 * s * Math.cos(angle),
          y + (rand() - 0.25) * s,
          z + dz + 0.66 * s * Math.sin(angle),
          r,
          r * 0.88,
          r,
          angle,
          a,
        );
      }
    }
    crown(pick(leaves), x, grassY + 3.15 * s, z, 0.97 * s, 0.92 * s, 0.98 * s);
  }
  for (const parts of [
    [-10.4, 2, 1.19],
    [-9, -8.6, 1.25],
    [-4, -10.2, 1.04],
    [2, -11, 1.28],
    [11, 1, 1.3],
    [10, 7.8, 1.22],
    [-8.4, 8.8, 1.1],
    [-13, 6, 0.9],
  ])
    tree(...parts);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      r = 19 + rand() * 10;
    tree(Math.sin(a) * r, Math.cos(a) * r, 1 + rand() * 1.15);
  }
  function flowers(x, z, y, s) {
    const hue = pick(petals);
    for (let i = 0; i < 7; i++) {
      const dx = (rand() - 0.5) * s,
        dz = (rand() - 0.5) * s,
        h = (0.32 + rand() * 0.45) * s;
      const yaw = rand() * 6.28;
      blade(pick(bushes), x + dx, y + h / 2, z + dz, 0.07, h, 0.05, 0.18, yaw);
      shrub(
        hue,
        x + dx - 0.085 * h * Math.cos(yaw),
        y + h,
        z + dz + 0.085 * h * Math.sin(yaw),
        0.065,
        0.07,
        0.065,
      );
    }
  }
  function border(x, z, s) {
    shrub(pick(bushes), x, grassY + s * 0.3, z, s, s * 0.83, s * 0.83, 0, rand() * 6);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        h = (0.4 + rand() * 0.55) * s;
      blade(
        pick(leaves),
        x + s * 0.8 * Math.cos(a),
        grassY + h * 0.36,
        z + s * 0.8 * Math.sin(a),
        0.105,
        h,
        0.09,
        -0.61,
        -a,
      );
    }
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 23; i++) {
      const z = -8 + i * 0.72;
      border(sign * (8.7 + rand() * 0.38), z, 0.44 + rand() * 0.44);
      if (i % 3 === 0) flowers(sign * 8.33, z, grassY, 0.83);
    }
    for (let i = 0; i < 11; i++) {
      const x = sign * (1.9 + i * 0.62);
      border(x, 7.67 + rand() * 0.3, 0.39 + rand() * 0.36);
      flowers(x, 7.02, grassY, 0.67);
      shrub(pick(stone), x, grassY, 6.7, 0.28, 0.17, 0.22, 0, rand() * 3);
    }
    for (const z of [6.9, 9.45]) {
      const x = sign * 1.4;
      wood(0x263934, x, grassY + 0.28, z, 0.09, 0.56, 0.09);
      glow(0xffffff, x, grassY + 0.62, z, 0.087, 0.13, 0.087);
      wood(0x263934, x, grassY + 0.706, z, 0.115, 0.042, 0.115);
    }
    // Raised beds sit entirely outside the door swing and the evacuation strip.
    const cx = sign * 3.85;
    house.walk.obstacles.push(
      new THREE.Box3(
        new THREE.Vector3(cx - 1.98, 0.03, 4.77),
        new THREE.Vector3(cx + 1.98, 0.86, 5.55),
      ),
    );
    slab(0x92745c, cx, 0.198, 5.16, 3.96, 0.336, 0.78);
    slab(0x524738, cx, 0.37, 5.16, 3.83, 0.02, 0.66);
    for (let i = 0; i < 9; i++) {
      const x = cx - 1.68 + i * 0.42;
      crown(pick(bushes), x, 0.5, 5.06, 0.31, 0.23 + rand() * 0.14, 0.27, 0, i);
      flowers(x, 5.31, 0.38, 0.51);
    }
  }
  for (let i = 0; i < 23; i++) border(i * 0.74 - 8, -8.1 - rand() * 0.5, 0.5 + rand() * 0.48);
  for (const { geometry, mat, entries } of batches) {
    const mesh = new THREE.InstancedMesh(geometry, mat, entries.length);
    const obj = new THREE.Object3D();
    entries.forEach(({ color, x, y, z, w, h, d, roll, yaw }, i) => {
      obj.position.set(x, y, z);
      obj.scale.set(w, h, d);
      obj.rotation.set(0, yaw, roll, 'YXZ');
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
      mesh.setColorAt(i, new THREE.Color(color));
    });
    mesh.receiveShadow = true;
    mesh.castShadow = mat !== lamp;
    house.scene.add(mesh);
  }
}
