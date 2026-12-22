import * as THREE from 'three';
import { brass, walnut } from './modelKit.js';

const SWING = Math.PI / 2;
const DURATION = 0.85;

// The hinge is on the opening side of the slab. Local +X runs to the latch.
export function addDoor(house, kit, name, x, z, closedAngle, direction, entry = false) {
  const { group, box, oak } = kit;
  const width = entry ? 1.164 : 0.962;
  const depth = entry ? 0.09 : 0.046;
  const height = entry ? 2.265 : 2.12;
  const hinge = group(x, entry ? 0.025 : 0.01, z);
  const leaf = group(0, 0, (direction * depth) / 2, hinge);
  box(leaf, oak, width, height, depth, width / 2, height / 2, 0);
  if (entry) {
    for (let i = 0; i < 7; i++)
      box(leaf, walnut, 0.025, height, 0.022, 0.05 + i * 0.065, height / 2, direction * 0.056);
  }
  for (const side of [-1, 1]) {
    const face = (side * depth) / 2;
    const latch = width - 0.13;
    if (entry) {
      for (const y of [0.87, 1.33])
        box(leaf, brass, 0.038, 0.038, 0.045, latch, y, face + side * 0.0225);
      box(leaf, brass, 0.038, 0.58, 0.038, latch, 1.1, face + side * 0.064);
    } else {
      box(leaf, brass, 0.04, 0.04, 0.032, latch, 1, face + side * 0.016);
      box(leaf, brass, 0.14, 0.032, 0.024, latch - 0.048, 1, face + side * 0.044);
    }
  }
  const door = new SwingDoor(hinge, width, depth, closedAngle, direction);
  if (entry) house.entryDoor = door;
  house.tag(
    hinge,
    name,
    entry
      ? '连接客厅与室外。演练时自动开启并保持疏散出口畅通。'
      : '分隔室内空间。单击门扇开关门，运动中再次单击可反向。',
    () => door.status,
  );
  house.doors.push(door);
}

class SwingDoor {
  constructor(hinge, width, depth, closedAngle, direction) {
    this.hinge = hinge;
    this.width = width;
    this.depth = depth;
    this.closedAngle = closedAngle;
    this.direction = direction;
    this.reset();
  }

  reset() {
    this.open = false;
    this.blocked = false;
    this.progress = 0;
    this.hinge.rotation.y = this.closedAngle;
  }

  get status() {
    if (this.blocked) return '请退开，门扇将继续移动';
    if (this.open) return this.progress === 1 ? '已打开' : '开启中';
    return this.progress === 0 ? '已关闭' : '关闭中';
  }

  // Transform the visitor into the rotating slab's local coordinates.
  touches(x, z, radius, angle = this.hinge.rotation.y) {
    const dx = x - this.hinge.position.x;
    const dz = z - this.hinge.position.z;
    const along = dx * Math.cos(angle) - dz * Math.sin(angle);
    const across = this.direction * (dx * Math.sin(angle) + dz * Math.cos(angle));
    const u = along - THREE.MathUtils.clamp(along, 0, this.width);
    const v = across - THREE.MathUtils.clamp(across, 0, this.depth);
    return u * u + v * v < radius * radius;
  }

  update(delta, visitor, radius) {
    if (this.progress === Number(this.open)) return;
    const remaining = Number(this.open) - this.progress;
    const step = delta / DURATION;
    const next =
      Math.abs(remaining) <= step + 1e-9
        ? Number(this.open)
        : this.progress + Math.sign(remaining) * step;
    const angle =
      this.closedAngle + this.direction * SWING * THREE.MathUtils.smoothstep(next, 0, 1);
    this.blocked = !!visitor && this.touches(visitor.x, visitor.z, radius, angle);
    if (this.blocked) return;
    this.progress = next;
    this.hinge.rotation.y = angle;
  }
}
