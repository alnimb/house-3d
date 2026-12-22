import * as THREE from 'three';
import { brass, charcoal, ivory, walnut } from './modelKit.js';

export function foliage(kit, g, x, y, z, s) {
  const { round, shape } = kit;
  if (y > 0.1) kit.shadow(g, x, y, z, 0.68 * s, 0.61 * s);
  const pot = s < 0.7 ? 0xe4d9c4 : 0xb66b4e;
  round(g, pot, 0.158 * s, 0.362 * s, x, y + 0.181 * s, z, 0.205 * s);
  round(g, pot, 0.219 * s, 0.045 * s, x, y + 0.357 * s, z);
  round(g, 0x483829, 0.196 * s, 0.018 * s, x, y + 0.374 * s, z);
  round(g, 0x885345, 0.183 * s, 0.024 * s, x, y + 0.012 * s, z);
  const greens = [0x547b3f, 0x386842, 0x67944b, 0x315e48, 0x769754];
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + s * 9 + x;
    const h = (0.46 + 0.038 * i) * s,
      r = (0.52 - 0.023 * i) * s;
    const leaf = new THREE.PlaneGeometry(1, 1, 2, 8);
    const p = leaf.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const t = 0.5 - p.getY(j),
        u = p.getX(j) * 2;
      const width = (0.003 + 0.096 * Math.sin(Math.PI * t) ** 0.78) * s;
      p.setXYZ(
        j,
        r * (0.08 + t ** 1.26),
        h * (1.55 * t - (1.1 - i * 0.046) * t * t) + Math.abs(u) * width * 0.28,
        u * width,
      );
    }
    leaf.computeVertexNormals();
    // Show the folded underside with the existing batched, single-sided material.
    const indices = Array.from(leaf.index.array);
    leaf.setIndex([...indices, ...indices.reverse()]);
    const blade = shape(g, leaf, greens[i % greens.length], x, y + 0.38 * s, z);
    blade.rotation.y = a;
  }
}

// The two covers follow the same surface. Fold lines continue down the sides.
export function bedding(kit, g, upper) {
  const w = upper ? 0.98 : 0.9,
    top = upper ? 0.692 : 0.637,
    foot = upper ? 1.09 : 1.02;
  const start = -0.46;
  function layer(front, back, material, lift, thickness, segments) {
    const geo = new THREE.BoxGeometry(2, 1, 1, 54, 1, segments);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getX(i),
        u = p.getZ(i) + 0.5;
      const z = front + u * (back - front);
      const side = Math.max(0, Math.abs(t) * 1.24 - 1);
      const end = Math.max(0, z - foot + 0.085);
      const x = t * 1.24 * w - Math.sign(t) * side * side * 2.49 * w;
      const folds =
        0.006 * Math.sin(17 * x + 3 * z) +
        0.003 * Math.sin(38 * x + 5 * Math.sin(2 * z)) +
        0.003 * Math.cos(26 * z + 4 * x);
      const edge = Math.pow(side / 0.24, 1.7);
      const drop = Math.hypot(edge * (0.264 + 0.019 * Math.sin(16 * z)), end * end * 4.1);
      const fold = 0.038 * Math.exp(-((z - start - 0.11) ** 2) / 0.003);
      const y = top + folds + fold - drop + lift + thickness * (p.getY(i) - 0.5);
      p.setXYZ(
        i,
        x + Math.sign(t) * edge * (lift + 0.013 * Math.cos(20 * z) + end * 0.32),
        y,
        z - end * end * 1.61 + 0.01 * Math.sin(8 * x),
      );
    }
    geo.computeVertexNormals();
    kit.shape(g, geo, material, 0, 0, 0);
  }
  layer(start, foot + 0.178, kit.cloth(0xf8efe1), 0, 0.078, 36);
  const center = foot - 0.41;
  layer(center - 0.259, center + 0.259, kit.cloth(upper ? 0x497973 : 0x729293), 0.042, 0.052, 14);
  for (const sign of [-1, 1])
    for (const offset of [0.182, 0.211]) {
      const z = center + sign * offset;
      layer(z - 0.006, z + 0.006, ivory, 0.048, 0.006, 1);
    }
}

export function cup(kit, g, x, y, z) {
  kit.shadow(g, x, y, z, 0.29, 0.273);
  kit.round(g, ivory, 0.045, 0.09, x, y + 0.045, z, 0.054);
  kit.round(g, 0x513326, 0.046, 0.002, x, y + 0.091, z);
  kit.shape(g, new THREE.TorusGeometry(0.033, 0.008, 6, 16), ivory, x + 0.052, y + 0.05, z);
  kit.round(g, 0xac7951, 0.085, 0.007, x, y + 0.0035, z);
}

export function books(kit, g, x, y, z) {
  kit.shadow(g, x, y, z, 0.37, 0.27);
  for (let i = 0; i < 2; i++) {
    for (const [dy, h, color] of [
      [0.003, 0.006, i ? 0x42686b : 0xa85032],
      [0.021, 0.03, ivory],
      [0.039, 0.006, i ? 0x42686b : 0xa85032],
    ])
      kit.box(g, color, 0.208, h, 0.146, x, y + i * 0.042 + dy, z).rotation.y = i ? 0.13 : -0.09;
  }
}

export function toiletries(kit, g, x, y, z) {
  const { round, box } = kit;
  kit.shadow(g, x - 0.05, y, z, 0.37, 0.188);
  round(g, walnut, 0.048, 0.126, x, y + 0.063, z);
  round(g, ivory, 0.049, 0.06, x, y + 0.068, z);
  round(g, brass, 0.025, 0.03, x, y + 0.14, z);
  round(g, charcoal, 0.01, 0.023, x, y + 0.165, z);
  box(g, charcoal, 0.063, 0.011, 0.018, x + 0.023, y + 0.18, z);
  round(g, 0x668783, 0.036, 0.097, x - 0.104, y + 0.048, z - 0.03);
  round(g, brass, 0.032, 0.02, x - 0.104, y + 0.107, z - 0.03);
}

export function cookware(kit, g) {
  const { round, box, oval } = kit;
  const x = 0.21;
  round(g, 0xa74c2e, 0.132, 0.126, x, 1.05, 0, 0.155);
  round(g, charcoal, 0.16, 0.012, x, 1.118, 0);
  oval(g, 0xc8623d, 0.155, 0.031, 0.155, x, 1.127, 0);
  round(g, brass, 0.033, 0.028, x, 1.164, 0);
  for (const sign of [-1, 1]) {
    box(g, 0xaa492b, 0.07, 0.025, 0.083, x + sign * 0.174, 1.091, 0, 0.01);
    round(g, 0x648283, 0.055, 0.176, 1.37 + sign * 0.074, 0.988, -0.18);
    round(g, kit.oak, 0.057, 0.024, 1.37 + sign * 0.074, 1.088, -0.18);
  }
  box(g, kit.oak, 0.52, 0.034, 0.322, 0.91, 0.917, 0.083, 0.017).rotation.y = -0.13;
  for (const [dx, dz, color] of [
    [0, 0, 0xc04026],
    [0.1, 0.04, 0xd65b2f],
    [-0.07, 0.065, 0xe0a038],
  ]) {
    oval(g, color, 0.05, 0.046, 0.05, 0.92 + dx, 0.98, 0.07 + dz);
    round(g, 0x507c40, 0.017, 0.008, 0.92 + dx, 1.026, 0.07 + dz);
  }
  round(g, ivory, 0.081, 0.171, -0.95, 0.985, -0.21);
  for (const sign of [-1, 1]) {
    round(g, walnut, 0.012, 0.25, -0.95 + sign * 0.04, 1.14, -0.21).rotation.z = -sign * 0.18;
    oval(g, kit.oak, 0.034, 0.055, 0.012, -0.95 + sign * 0.069, 1.274, -0.21);
  }
}
