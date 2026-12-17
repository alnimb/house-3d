import { Vector3 } from 'three';

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
const HEIGHT_KEYS = new Set(['KeyQ', 'KeyE']);
const ORBIT_SPEED = 4; // metres per second
const WALK_SPEED = 2;

export class KeyboardMovement {
  constructor() {
    this.pressed = new Set();
    this.offset = new Vector3();
  }

  bind(isWalking) {
    window.addEventListener('keydown', (event) => {
      // Leave browser shortcuts and OrbitControls' Ctrl + drag gesture alone.
      if (event.ctrlKey || event.metaKey || event.altKey) {
        this.clear();
        return;
      }
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.target.isContentEditable ||
        event.target.matches?.('textarea, select, input:not([type=range])')
      )
        return;
      if (!MOVE_KEYS.has(event.code) && (isWalking() || !HEIGHT_KEYS.has(event.code))) return;
      event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
    });
    window.addEventListener('keyup', (event) => this.pressed.delete(event.code));
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => this.clear());
  }

  clear() {
    this.pressed.clear();
  }

  get side() {
    return this.pressed.has('KeyD') - this.pressed.has('KeyA');
  }

  get forward() {
    return this.pressed.has('KeyW') - this.pressed.has('KeyS');
  }

  getDirection(yaw, allowHeight) {
    const { side, forward } = this;
    const up = allowHeight ? this.pressed.has('KeyE') - this.pressed.has('KeyQ') : 0;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    // Follow the camera heading on the ground plane, independent of pitch.
    return this.offset.set(side * cos - forward * sin, up, -side * sin - forward * cos).normalize();
  }

  getMovement(delta, yaw, speed, allowHeight = false) {
    return this.getDirection(yaw, allowHeight).multiplyScalar(speed * delta);
  }

  moveWalk(walk, delta) {
    if (!this.pressed.size) return;
    const { x, z } = this.getMovement(delta, walk.look.y, WALK_SPEED);
    if (x || z) walk.tryMove(x, z);
  }

  moveOrbit(controls, delta) {
    if (!this.pressed.size) return;
    const offset = this.getMovement(
      Math.min(delta, 0.1),
      controls.getAzimuthalAngle(),
      ORBIT_SPEED,
      true,
    );
    const position = controls.object.position;
    if (offset.y < 0) offset.y = Math.max(offset.y, Math.min(0, 0.4 - position.y));
    // Moving the pivot too preserves the current view direction and orbit radius.
    position.add(offset);
    controls.target.add(offset);
  }
}
