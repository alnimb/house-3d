import * as THREE from 'three';
import { balcony, OUTER_Z } from './layout.js';
import { brass, charcoal } from './modelKit.js';

export class SlidingDoor {
  constructor(hinge, width, direction, side = false) {
    this.upper = true;
    this.hinge = hinge;
    this.origin = hinge.position.clone();
    this.width = width;
    this.travel = (width + 0.04) * direction;
    this.axis = side ? 'z' : 'x';
    this.across = side ? 'x' : 'z';
    this.reset();
  }
  reset() {
    this.open = true;
    this.blocked = false;
    this.place(1);
  }
  place(t) {
    this.progress = t;
    this.hinge.position[this.axis] = this.origin[this.axis] + this.travel * t;
  }
  touches(x, z, r, t = this.progress) {
    const along = (this.axis === 'x' ? x : z) - this.origin[this.axis] - t * this.travel;
    const across = (this.axis === 'x' ? z : x) - this.origin[this.across];
    return Math.abs(across) < r + 0.035 && Math.abs(along) < this.width / 2 + r;
  }
  update(dt, visitor, r, resident) {
    const next = THREE.MathUtils.clamp(this.progress + (this.open ? 1 : -1) * dt * 1.35, 0, 1);
    if (next === this.progress) {
      this.blocked = false;
      return;
    }
    const p = resident?.level === 'upper' ? resident.model.position : null;
    this.blocked = !!(
      (visitor && this.touches(visitor.x, visitor.z, r, next)) ||
      (p && this.touches(p.x, p.z, resident.radius, next))
    );
    if (!this.blocked) this.place(next);
  }
  get status() {
    if (this.blocked) return '防夹暂停';
    return this.open
      ? this.progress === 1
        ? '已打开'
        : '开启中'
      : this.progress === 0
        ? '已关闭'
        : '关闭中';
  }
}
export function upperDevices(house, kit, parent) {
  const { group, box, oak, cloth } = kit;
  for (const [name, x, z, w, dir, side, glass] of [
    ['主卧移门', -0.1, 0.23, 1.24, -1],
    ['书房移门', 2.68, 0.23, 1.28, -1],
    ['卫生间隐私门', 3.79, 1.98, 1.16, 1, true],
    ['阳台玻璃推拉门', balcony.door, OUTER_Z - 0.13, balcony.width, 1, false, true],
  ]) {
    const leaf = group(x, 0.015, z, parent);
    if (side) leaf.rotation.y = -Math.PI / 2;
    const h = glass ? 2.8 : 2.22;
    box(leaf, glass ? house.upperGlass : side ? 0xe1ded1 : oak, w, h, 0.044, 0, h / 2, 0);
    for (const sign of [-1, 1]) {
      box(leaf, charcoal, 0.04, h, 0.062, (sign * (w - 0.04)) / 2, h / 2, 0);
      box(leaf, charcoal, w, 0.042, 0.062, 0, sign === 1 ? h - 0.021 : 0.021, 0);
      box(leaf, brass, 0.035, 0.38, 0.045, -dir * (w / 2 - 0.13), 1.05, sign * 0.045);
    }
    const door = new SlidingDoor(leaf, w, dir, side);
    house.doors.push(door);
    house.tag(leaf, name, '单击移门可开关，遇到行人暂停。居民经过时自动开门。', () => door.status);
  }
  const curtains = group(0, 0, 0, parent);
  house.tag(curtains, '主卧智能窗帘', '可独立调节主卧后窗遮光。', () =>
    house.upperClosed ? '关闭' : '打开',
  );
  const panels = [];
  for (const x of [-5.46, -1.72]) {
    box(curtains, brass, 1.8, 0.035, 0.05, x, 2.96, -4.83);
    for (const sign of [-1, 1]) {
      const panel = group(x + sign * 0.85, 0, -4.83, curtains);
      for (let i = 0; i < 12; i++)
        box(
          panel,
          cloth(i % 2 ? 0x778f92 : 0x8da4a3),
          0.077,
          2.36,
          0.047,
          -sign * (i + 0.5) * 0.071,
          1.74,
          (i % 2) * 0.029,
        );
      panels.push(panel);
    }
  }
  house.setUpperCurtains = (closed) => {
    house.upperClosed = closed;
    for (const p of panels) p.scale.x = closed ? 1 : 0.22;
    house.renderer.shadowMap.needsUpdate = true;
  };
  const sensor = group(0.594, 1.42, -1.18, parent);
  box(sensor, 0xfff9e8, 0.05, 0.22, 0.17, 0, 0, 0, 0.016);
  box(sensor, 0x155956, 0.012, 0.12, 0.128, -0.028, 0.01, 0);
  house.upperReading = () => {
    const sun = house.daylight ?? 0,
      vent = house.windowProgress;
    const t = 22.4 + sun * (house.upperClosed ? 1.7 : 3.9) - vent * 1.3;
    return t.toFixed(1) + ' °C · ' + Math.round(59 - 6 * sun - 5 * vent) + '% RH';
  };
  house.tag(
    sensor,
    '主卧温湿度传感器',
    '按日照、遮光和通风状态估算室内温湿度。',
    house.upperReading,
  );
}
