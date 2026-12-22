import * as THREE from 'three';
import { laneZ } from './landscape.js';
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
  // Vary the silhouette and soften the lower canopy with baked vertex tints.
  const canopy = new THREE.IcosahedronGeometry(1, 1);
  const points = canopy.attributes.position,
    colors = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    const noise = Math.sin(17 * x + 8 * y) * Math.cos(13 * z - 7 * y);
    const r = 0.96 + 0.14 * noise;
    points.setXYZ(i, x * r, y * r, z * r);
    const value = 0.78 + 0.29 * y + 0.13 * noise;
    colors.push(value, value, 0.96 * value);
  }
  canopy.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const crown = batch(canopy, house.mat(0xffffff, { vertexColors: true }));
  const wood = batch(new THREE.CylinderGeometry(0.68, 1, 1, 7));
  const slab = batch(new THREE.BoxGeometry(1, 1, 1));
  const blade = batch(new THREE.ConeGeometry(1, 1, 4));
  const lamp = house.pathLamps ?? house.mat(0xffefbf, { emissive: 0xffbc58 });
  house.pathLamps = lamp;
  const glow = batch(new THREE.CylinderGeometry(1, 1, 1, 10), lamp);

  // Reuse the indoor lamp falloff for all path lights in a single draw.
  const poolMaterial = new THREE.MeshBasicMaterial({
    map: house.haloMap,
    color: 0xffb558,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const pool = batch(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMaterial);
  function pathLight(x, z, height, radius, bulbHeight) {
    glow(0xffffff, x, grassY + height, z, radius, bulbHeight, radius);
    const diameter = height * 4.2;
    pool(0xffffff, x, grassY + 0.035, z, diameter, 1, diameter);
  }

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
  // Use broad crowns up close. Farther out, cluster much lighter evergreens,
  // keeping the orbit cameras and the public footpath free of tall vegetation.
  const pineGeo = new THREE.ConeGeometry(1, 1, 9, 1, true);
  const branches = pineGeo.attributes.position;
  for (let i = 0; i < branches.count; i++) {
    const y = branches.getY(i),
      angle = ((i % 10) * 2 * Math.PI) / 9;
    const size = (0.5 - y) * (1 + 0.17 * Math.cos(angle * 4));
    branches.setXYZ(
      i,
      size * Math.sin(angle),
      y + size * 0.084 * Math.sin(angle * 3),
      size * Math.cos(angle),
    );
  }
  pineGeo.computeVertexNormals();
  const pine = batch(pineGeo, house.mat(0xffffff));
  const forest = seeded(1804);
  const tones = [0x28584e, 0x376652, 0x3c7162, 0x426c59, 0x55734f];
  for (let i = 0; i < 48; i++) {
    const a = ((i + forest() * 0.65) * Math.PI * 2) / 48;
    const r = 26 + forest() * 7;
    for (let j = 0; j < 5; j++) {
      const x = Math.cos(a) * r + forest() * 6 - 3;
      const z = Math.sin(a) * r + forest() * 6 - 3;
      if (Math.abs(z - laneZ(x)) < 2.5 || Math.hypot(x, z) < 25) continue;
      const h = 2.9 + forest() * 4.4;
      const w = h * (0.21 + forest() * 0.11);
      const color = tones[Math.floor(forest() * tones.length)];
      // Slight overlap gives the two tiers a readable silhouette.
      pine(color, x, grassY + h * 0.325, z, w, h * 0.68, w, 0, a);
      pine(color, x, grassY + h * 0.56, z, w * 0.86, h * 0.56, w * 0.86, 0, a + 0.17);
      pine(color, x, grassY + h * 0.74, z, w * 0.72, h * 0.52, w * 0.72, 0, a + 0.4);
    }
  }
  for (let i = 0; i < 36; i++) {
    const a = i * 2.4,
      r = 14 + forest() * 9;
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    if (Math.abs(z - laneZ(x)) < 3.8) continue;
    for (let j = 0; j < 5; j++) {
      const size = 0.55 + forest() * 1.4;
      shrub(
        pick(bushes),
        x + forest() * 3 - 1.5,
        grassY + size * 0.19,
        z + forest() * 3 - 1.5,
        size,
        size * 0.69,
        size,
        0,
        a,
      );
    }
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
    crown(pick(bushes), x, grassY + s * 0.3, z, s, s * 0.83, s * 0.83, 0, rand() * 6);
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
      if (i % 3 === 0) flowers(sign * (sign < 0 && z < -2.5 ? 8.92 : 8.33), z, grassY, 0.83);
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
      pathLight(x, z, 0.62, 0.087, 0.13);
      wood(0x263934, x, grassY + 0.706, z, 0.115, 0.042, 0.115);
    }
    // Two low planting beds frame the walkway without hiding the gate.
    for (let i = 0; i < 13; i++) {
      const x = sign * (1.75 + i * 0.62);
      const z = laneZ(x) - 1.94 - 0.36 * Math.sin(i * 0.7);
      const size = 0.36 + rand() * 0.35;
      border(x, z, size);
      if (i % 2 === 0) flowers(x, z + 0.35, grassY, 0.69);
      else shrub(pick(stone), x, grassY + 0.04, z + 0.29, 0.28, 0.2, 0.25, 0, i);
    }
    for (let i = 0; i < 14; i++) {
      const x = sign * (1.5 + i * 1.18);
      const z = laneZ(x) + 1.7 + rand() * 0.56;
      const s = 0.28 + rand() * 0.42;
      shrub(pick(bushes), x, grassY + s * 0.32, z, s * 1.32, s, s, 0, i);
      if (i % 3 === 0) flowers(x, z - 0.3, grassY, 0.66);
    }
    for (const dist of [4.7, 11.4, 18.1]) {
      const x = sign * dist,
        z = laneZ(x) - 1.42;
      wood(0x354840, x, grassY + 0.4, z, 0.095, 0.8, 0.095);
      pathLight(x, z, 0.89, 0.094, 0.18);
      wood(0x354840, x, grassY + 1, z, 0.125, 0.05, 0.125);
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
    if (mat === poolMaterial) house.pathGlow = mesh;
    else {
      mesh.receiveShadow = true;
      mesh.castShadow = mat !== lamp;
    }
    house.scene.add(mesh);
  }
}
