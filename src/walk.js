import * as THREE from 'three';
import { FLOOR } from './modelKit.js';

const EYE_HEIGHT = 1.6;

// Use the actual two entrance treads, with a short transition at each edge.
export function floorHeight(x, z) {
  if (z <= 4.58) return FLOOR;
  const step = (width, edge) =>
    (1 - THREE.MathUtils.smoothstep(Math.abs(x), width - 0.08, width + 0.08)) *
    (1 - THREE.MathUtils.smoothstep(z, edge - 0.1, edge + 0.1));
  return FLOOR - 0.23 + 0.115 * (step(1.2, 5.82) + step(1.05, 5.4));
}

export class Walk {
  constructor(camera, doors) {
    this.camera = camera;
    this.doors = doors;
    this.active = false;
    this.radius = 0.18;
    this.look = new THREE.Euler(0, 0, 0, 'YXZ');
    this.obstacles = [];
  }

  // Collect individual wall spans before batching so openings stay traversable.
  addStructure(root) {
    root.updateMatrixWorld(true);
    for (const part of root.children) {
      if (this.doors.some((door) => door.hinge === part)) continue;
      part.traverse((mesh) => {
        if (mesh.isMesh) this.addObstacle(mesh);
      });
    }
  }

  addObstacle(object) {
    const bounds = new THREE.Box3().setFromObject(object);
    if (bounds.max.y > FLOOR + 0.1 && bounds.min.y < FLOOR + 1.8) this.obstacles.push(bounds);
  }

  enter(evacuating = false) {
    this.active = true;
    // Leave the end of the evacuation path free for the resident.
    const x = evacuating ? 1.2 : 0;
    this.camera.position.set(x, EYE_HEIGHT + floorHeight(x, 6.45), 6.45);
    this.look.set(-0.13, evacuating ? 0.48 : 0, 0);
    this.camera.quaternion.setFromEuler(this.look);
  }

  turn(dx, dy) {
    this.look.y -= dx * 0.005;
    this.look.x = THREE.MathUtils.clamp(this.look.x - dy * 0.005, -1.35, 1.35);
    this.camera.quaternion.setFromEuler(this.look);
  }

  canStand(x, z) {
    const { radius } = this;
    if (this.resident?.overlaps(x, z, radius)) return false;
    // Limit the outdoor part of the tour to the paved entrance.
    if (Math.abs(x) > 5.92 - radius || z < -4.42 + radius || z > 6.5) return false;
    for (const { min, max } of this.obstacles) {
      const dx = x - THREE.MathUtils.clamp(x, min.x, max.x);
      const dz = z - THREE.MathUtils.clamp(z, min.z, max.z);
      if (dx * dx + dz * dz < radius * radius) return false;
    }
    return !this.doors.some((door) => door.touches(x, z, radius));
  }

  tryMove(dx, dz) {
    const position = this.camera.position;
    // Resolve each axis independently so the visitor can slide along a wall.
    if (dx && this.canStand(position.x + dx, position.z)) position.x += dx;
    if (dz && this.canStand(position.x, position.z + dz)) position.z += dz;
    this.updateHeight();
  }

  updateHeight() {
    const position = this.camera.position;
    position.y = EYE_HEIGHT + floorHeight(position.x, position.z);
  }

  bind(canvas, select) {
    let drag;
    canvas.addEventListener('pointerdown', (event) => {
      if (
        !event.isPrimary ||
        event.button !== 0 ||
        (!this.active && (event.ctrlKey || event.metaKey || event.shiftKey))
      ) {
        drag = null;
        return;
      }
      if (this.active) canvas.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    });
    canvas.addEventListener('pointermove', (event) => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x,
        dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      if (this.active) this.turn(dx, dy);
      drag.x = event.clientX;
      drag.y = event.clientY;
    });
    canvas.addEventListener('pointerup', (event) => {
      if (drag?.id !== event.pointerId) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5)
        select(event);
      drag = null;
    });
    canvas.addEventListener('pointercancel', () => {
      drag = null;
    });
    window.addEventListener('blur', () => {
      drag = null;
    });
  }
}
