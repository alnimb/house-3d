import * as THREE from 'three';
import { FLOOR } from './modelKit.js';
import { stair, FLOOR_Y, OUTER_X, OUTER_Z, WALL, balcony } from './layout.js';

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
    this.level = 'ground';
    this.upperObstacles = [];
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
    this.level = 'ground';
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

  get groundVisitor() {
    return this.active && this.level === 'ground' ? this.camera.position : null;
  }

  addUpperObstacle(object) {
    object.updateWorldMatrix(true, true);
    this.upperObstacles.push(new THREE.Box3().setFromObject(object));
  }

  nextLevel(x, z) {
    const { foot, top, half, z: center } = stair;
    if (this.level === 'stairs') {
      if (x >= foot) return 'ground';
      if (x <= top) return 'upper';
      return 'stairs';
    }
    if (x <= top || x >= foot || Math.abs(z - center) >= half) return this.level;
    const from = this.camera.position.x;
    if (this.level === 'ground' ? from >= foot : from <= top) return 'stairs';
    return null;
  }

  canStand(x, z, level = this.nextLevel(x, z)) {
    const { radius } = this;
    if (!level) return false;
    if ((this.resident?.level ?? 'ground') === level && this.resident?.overlaps(x, z, radius))
      return false;
    if (
      this.doors.some((door) => !!door.upper === (level === 'upper') && door.touches(x, z, radius))
    )
      return false;
    const { top, foot, half } = stair;
    const lateral = Math.abs(z - stair.z);
    if (level === 'stairs') return lateral <= half - radius - 0.045;
    const upper = level === 'upper';
    // Only the lower end opens on the ground floor and only the landing opens upstairs.
    const byFlight = upper ? x > top && x < foot + radius : x > top - radius && x < foot;
    if (byFlight && lateral < half + radius + 0.035) return false;
    // Keep the visitor's shoulders clear of the end posts while turning.
    const distanceToEnd = upper ? top - x : x - foot;
    if (distanceToEnd >= 0 && distanceToEnd < radius && Math.abs(lateral - half) < radius + 0.035)
      return false;
    if (upper) {
      const inside =
        Math.abs(x) <= OUTER_X - WALL / 2 - radius && Math.abs(z) <= OUTER_Z - WALL / 2 - radius;
      const onDeck =
        x >= balcony.left + radius + 0.06 &&
        x <= balcony.right - radius - 0.06 &&
        z >= OUTER_Z + WALL / 2 + radius &&
        z <= balcony.front - radius - 0.06;
      const threshold =
        Math.abs(x - balcony.door) <= balcony.width / 2 - radius - 0.06 &&
        Math.abs(z - OUTER_Z) <= WALL / 2 + radius;
      if (!inside && !onDeck && !threshold) return false;
    } else {
      if (Math.abs(x) > 5.92 - radius || z < -4.42 + radius || z > 6.5) return false;
    }
    for (const { min, max } of upper ? this.upperObstacles : this.obstacles) {
      const dx = x - THREE.MathUtils.clamp(x, min.x, max.x);
      const dz = z - THREE.MathUtils.clamp(z, min.z, max.z);
      if (dx * dx + dz * dz < radius * radius) return false;
    }
    return true;
  }

  moveTo(x, z) {
    const level = this.nextLevel(x, z);
    if (!this.canStand(x, z, level)) return;
    const position = this.camera.position;
    position.x = x;
    position.z = z;
    if (level !== this.level) {
      this.level = level;
      this.onLevelChange?.();
    }
  }

  tryMove(dx, dz) {
    const p = this.camera.position;
    // Resolve small steps independently, even after a slow frame or a large input.
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.08));
    for (let i = 0; i < n; i++) {
      if (dx) this.moveTo(p.x + dx / n, p.z);
      if (dz) this.moveTo(p.x, p.z + dz / n);
    }
    this.updateHeight();
  }

  updateHeight() {
    const p = this.camera.position;
    let y = FLOOR_Y;
    if (this.level === 'ground') y = floorHeight(p.x, p.z);
    if (this.level === 'stairs') {
      // Interpolate between successive tread heights so a steady walk
      // doesn't stop and accelerate vertically sixteen times.
      y = FLOOR + stair.rise * ((stair.foot - p.x) / stair.tread);
    }
    p.y = EYE_HEIGHT + y;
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
