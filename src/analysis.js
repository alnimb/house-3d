import * as THREE from 'three';
import { FLOOR } from './modelKit.js';
import { FLOOR_Y } from './layout.js';
import { rooms } from './climate.js';

export class Activity {
  constructor() {
    this.clear();
  }
  clear() {
    this.layers = [0, 1].map(() => ({ cells: new Map(), zones: new Map(), trail: [], seconds: 0 }));
    this.lastCell = this.lastZone = null;
  }
  record(r, dt) {
    const { x, z } = r.model.position;
    if (r.level === 'stairs' || z > 4.58) {
      this.lastCell = this.lastZone = null;
      return;
    }
    const upper = r.level === 'upper',
      layer = this.layers[+upper];
    const name = upper
      ? z > 0.1
        ? '起居厅'
        : x < 0.7
          ? '主卧'
          : '书房'
      : rooms.find(([, a, b, c, d]) => x >= a && x < b && z >= c && z <= d)?.[0];
    if (!name) return;
    const i = Math.round(x * 4),
      j = Math.round(z * 4),
      id = i * 100 + j;
    if (!layer.cells.has(id)) layer.cells.set(id, { x: i / 4, z: j / 4, seconds: 0, visits: 0 });
    if (!layer.zones.has(name)) layer.zones.set(name, { name, seconds: 0, visits: 0 });
    const zone = layer.zones.get(name),
      cell = layer.cells.get(id);
    layer.seconds += dt;
    cell.seconds += dt;
    zone.seconds += dt;
    if (zone !== this.lastZone) zone.visits++;
    if (cell !== this.lastCell) {
      cell.visits++;
      layer.trail.push({
        x,
        z,
        start: !this.lastCell || Math.hypot(this.lastCell.x - x, this.lastCell.z - z) > 0.75,
      });
      if (layer.trail.length > 1500) layer.trail.splice(0, 250);
    }
    this.lastZone = zone;
    this.lastCell = cell;
  }
}
export function activityOverlay(house) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  const layer = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  layer.rotation.x = -Math.PI / 2;
  layer.renderOrder = 15;
  layer.visible = false;
  house.scene.add(layer);
  const model = new Activity();
  const px = (v) => 256 + (v * 512) / 14;
  function draw(index, trail) {
    layer.position.y = (index ? FLOOR_Y : FLOOR) + 0.055;
    const data = model.layers[index];
    ctx.clearRect(0, 0, 512, 512);
    const weight = (c) => Math.log1p(c.seconds + c.visits * 0.35);
    let peak = 0.01;
    for (const c of data.cells.values()) peak = Math.max(peak, weight(c));
    for (const c of data.cells.values()) {
      const x = px(c.x),
        y = px(c.z),
        t = weight(c) / peak;
      const hue = 218 * (1 - t),
        color = 'hsla(' + hue + ',94%,52%,';
      const g = ctx.createRadialGradient(x, y, 1, x, y, 23);
      g.addColorStop(0, color + '.94)');
      g.addColorStop(0.47, color + '.58)');
      g.addColorStop(1, color + '0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 23, y - 23, 46, 46);
    }
    if (trail) {
      ctx.beginPath();
      for (const p of data.trail) ctx[p.start ? 'moveTo' : 'lineTo'](px(p.x), px(p.z));
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#134b56';
      ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = 'white';
      ctx.stroke();
    }
    map.needsUpdate = true;
  }
  return { layer, model, draw };
}

export const cuts = { X: [-7, 7, 0], Y: [0, 7, 3.8], Z: [-5.5, 7.2, 0] };
// Keep one local plane outside the scene when disabled. Sliding or enabling it
// only updates uniforms, avoiding another shader compilation on first use.
export function section(house, axis, offset, refresh = false) {
  const plane = (house.cutPlane ??= new THREE.Plane());
  if (!refresh) {
    plane.normal.set(0, 0, 0);
    plane.normal[(axis ?? 'Y').toLowerCase()] = -1;
    plane.constant = axis ? offset : 1000;
    house.sectionActive = !!axis;
    if (house.renderer.localClippingEnabled) return;
  }
  house.renderer.localClippingEnabled = true;
  const planes = [plane];
  for (const object of house.scene.children) {
    if (house.outdoors.has(object)) continue;
    object.traverse((part) => {
      if (!part.material) return;
      for (const m of Array.isArray(part.material) ? part.material : [part.material]) {
        m.clippingPlanes = planes;
      }
    });
  }
}
// Draw the actual remaining escape segments, including the descending flight.
export function escapePath(house) {
  const group = new THREE.Group();
  const green = new THREE.MeshBasicMaterial({
    color: 0x008461,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });
  const white = new THREE.MeshBasicMaterial({
    color: 0xfaffee,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });
  const box = new THREE.BoxGeometry(1, 1, 1);
  function strip(a, b, w, mat, order) {
    const part = new THREE.Mesh(box, mat);
    part.position.lerpVectors(a, b, 0.5);
    part.scale.set(w, 0.023, a.distanceTo(b));
    part.lookAt(b);
    part.renderOrder = order;
    group.add(part);
  }
  const r = house.resident;
  let a = r.model.position.clone();
  for (const node of r.path) {
    const b = node.position;
    const len = a.distanceTo(b);
    if (len > 0.01) {
      strip(a, b, 0.34, green, 9);
      const dir = b.clone().sub(a).normalize(),
        right = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      for (let s = 0.32; s < len; s += 0.56) {
        const tip = a.clone().addScaledVector(dir, s);
        for (const sign of [-1, 1])
          strip(
            tip,
            tip
              .clone()
              .addScaledVector(dir, -0.11)
              .addScaledVector(right, 0.105 * sign),
            0.046,
            white,
            10,
          );
      }
    }
    a = b;
    if (node.id === '门厅') break;
  }
  house.scene.add(group);
  return {
    group,
    dispose() {
      group.removeFromParent();
      green.dispose();
      white.dispose();
      box.dispose();
    },
  };
}
