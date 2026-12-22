import * as THREE from 'three';
import { FLOOR_Y } from './layout.js';

export class Reservoir {
  constructor() {
    this.capacity = 500;
    this.reset();
  }
  reset() {
    this.stored = this.used = this.overflow = this.collected = 0;
    this.raining = this.irrigating = false;
  }
  advance(seconds) {
    // One real second represents one minute. 18 mm/h on 100 m², 80% yield.
    const incoming = this.raining ? 24 * seconds : 0;
    this.collected += incoming;
    const used = this.irrigating ? Math.min(15 * seconds, this.stored + incoming) : 0;
    this.used += used;
    const total = this.stored + incoming - used;
    this.overflow += Math.max(0, total - this.capacity);
    this.stored = Math.min(total, this.capacity);
    if (this.stored <= 0) this.irrigating = false;
  }
}
export function rainSystem(house, kit) {
  const model = new Reservoir();
  const { group, round, box, finish } = kit;
  const base = group(-7.6, 0, -5.72, house.scene);
  house.tag(
    base,
    '雨水过滤储罐',
    '屋面雨水经滤芯进入储罐，仅供庭院灌溉。',
    () => Math.round(model.stored) + ' / 500 L',
  );
  const steel = 0x385853;
  round(base, steel, 0.61, 0.16, 0, 0.1, 0);
  round(
    base,
    house.mat(0x82baba, { transparent: true, opacity: 0.32, depthWrite: false }),
    0.54,
    1.44,
    0,
    0.91,
    0,
  );
  for (const a of [0.63, 2.51, 3.77, 5.65])
    round(base, steel, 0.026, 1.46, 0.54 * Math.cos(a), 0.92, 0.54 * Math.sin(a));
  for (const y of [0.2, 0.91, 1.64]) round(base, steel, 0.56, 0.05, 0, y, 0);
  round(base, steel, 0.59, 0.09, 0, 1.69, 0);
  round(base, 0xced5bf, 0.23, 0.35, 0, 1.91, 0);
  for (const y of [1.8, 1.98, 2.08]) round(base, steel, 0.24, 0.035, 0, y, 0);
  for (let i = 0; i <= 10; i++)
    box(base, 0xf7faf4, 0.024, 0.018, i % 5 ? 0.08 : 0.15, -0.55, 0.22 + i * 0.136, 0);
  function pipe(a, b) {
    const v = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b),
      mid = v.clone().lerp(end, 0.5);
    const tube = round(base, steel, 0.057, v.distanceTo(end), ...mid.toArray());
    tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(v).normalize());
  }
  const y = FLOOR_Y - 2.97;
  // Ground collection manifold and pump connect both downspouts to the filter.
  for (const x of [1.39, 13.81]) pipe([x, y, 0.88], [x, y, 0.4]);
  pipe([13.81, y, 0.4], [0.79, y, 0.4]);
  box(base, 0x48786b, 0.35, 0.45, 0.4, 0.79, 0.265, 0.4, 0.04);
  pipe([0.79, 0.4, 0.4], [0.79, 2.19, 0.4]);
  pipe([0.79, 2.19, 0.4], [0, 2.19, 0]);
  pipe([0, 2.19, 0], [0, 2, 0]);
  pipe([0, 0.28, 0.5], [0, 0.28, 1.94]);
  const plot = group(0, 0, 1.94, base);
  plot.rotation.y = Math.PI / 2;
  box(plot, 0x876249, 2.2, 0.28, 1.08, 0, 0.16, 0, 0.04);
  box(plot, 0x594333, 2.11, 0.05, 1, 0, 0.31, 0);
  for (let i = -3; i <= 3; i++)
    for (const z of [-0.25, 0.25])
      kit.oval(plot, i % 2 ? 0x69a05d : 0x478953, 0.16, 0.19, 0.2, i * 0.29, 0.41, z);
  round(plot, steel, 0.05, 0.48, 0, 0.56, 0);
  finish(base);
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(0.522, 0.522, 1, 32),
    house.mat(0x149ecc, { roughness: 0.25, emissive: 0x074062 }),
  );
  base.add(water);
  function particles(count, drip) {
    const pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', pos);
    const dots = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: drip ? 0xdbfcff : 0x72d9ff,
        size: drip ? 0.044 : 0.033,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    dots.frustumCulled = false;
    dots.visible = false;
    house.scene.add(dots);
    const seeds = Array.from({ length: count }, () => [
      Math.random(),
      Math.random(),
      Math.random(),
    ]);
    return (on, t) => {
      dots.visible = on;
      if (!on) return;
      for (let i = 0; i < count; i++) {
        const [a, b, c] = seeds[i],
          u = (t * (drip ? 0.96 : 1.6) + c) % 1;
        if (drip) {
          const x = a * 21 - 10.5,
            z = b * 19 - 10;
          const roof = Math.abs(x) < 7 && Math.abs(z) < 5.4;
          pos.setXYZ(i, x, (roof ? 6.7 : 0) + (1 - u) * (roof ? 3.3 : 10), z);
        } else
          pos.setXYZ(
            i,
            -7.6 + (a - 0.5) * u,
            0.79 + 1.9 * u - 2.27 * u * u,
            -3.78 + (b - 0.5) * 2 * u,
          );
      }
      pos.needsUpdate = true;
    };
  }
  const rain = particles(3200, true),
    spray = particles(160, false);
  function update(delta, t) {
    model.advance(Math.min(delta, 0.1));
    rain(model.raining, t);
    spray(model.irrigating, t);
    water.visible = model.stored > 0;
    water.scale.y = (model.stored / model.capacity) * 1.39;
    water.position.y = 0.21 + water.scale.y / 2;
  }
  return { model, update };
}
