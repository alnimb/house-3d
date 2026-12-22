import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FLOOR } from './modelKit.js';
import { floorHeight } from './walk.js';
import { EXIT_Z } from './safety.js';

import { stair, FLOOR_Y } from './layout.js';
// A tree rooted at the exit. A trip interrupted on an edge can leave by either end.
const nodes = new Map();
function point(id, parent, x, z, y = FLOOR) {
  const node = { id, parent: nodes.get(parent), position: new THREE.Vector3(x, y, z) };
  nodes.set(id, node);
  return node;
}
const exit = point('室外', null, 0, EXIT_Z, floorHeight(0, EXIT_Z));
point('门厅', '室外', 0, stair.z);
point('过道', '门厅', 0, 2.38);
const living = point('客厅', '过道', 0.68, 2.38);
point('餐厅', '过道', -0.04, -0.72);
point('厨房入口', '餐厅', 1.8, -0.6);
point('厨房', '厨房入口', 3.55, -0.7);
point('梯脚', '门厅', stair.foot, stair.z);
point('梯顶', '梯脚', stair.top, stair.z, FLOOR_Y);
point('平台', '梯顶', -5.91, stair.z, FLOOR_Y);
point('楼梯间', '平台', -5.91, 2.84, FLOOR_Y);
point('起居厅', '楼梯间', -0.38, 2.84, FLOOR_Y);
point('走廊', '起居厅', -0.15, 1.96, FLOOR_Y);
point('主卧入口', '走廊', -0.15, -0.77, FLOOR_Y);
point('主卧', '主卧入口', -1.6, -1.5, FLOOR_Y);
point('书房入口', '走廊', 2.68, 1.96, FLOOR_Y);
point('书房', '书房入口', 2.68, -2, FLOOR_Y);
const daily = ['餐厅', '厨房', '书房', '主卧', '客厅'];
function ancestors(node) {
  const path = [];
  while (node) {
    path.push(node);
    node = node.parent;
  }
  return path;
}
function route(from, to) {
  const up = ancestors(from),
    down = ancestors(to);
  let common;
  while (up.length && up.at(-1) === down.at(-1)) {
    common = up.pop();
    down.pop();
  }
  return [...up, common, ...down.reverse()];
}
const STRIDE = 1.06;
const TURN_RATE = 3.6;

export async function buildCharacters(house) {
  try {
    const { scene, animations } = await new GLTFLoader().loadAsync('/models/characters/brian.glb');
    const resident = new Resident(scene, animations);
    const textures = new Set();
    scene.traverse((part) => {
      if (part.isMesh)
        for (const value of Object.values(part.material)) if (value?.isTexture) textures.add(value);
    });
    for (const texture of textures) house.renderer.initTexture(texture);
    await house.renderer.compileAsync(scene, house.camera, house.scene);
    resident.doors = house.doors;
    house.resident = resident;
    house.walk.resident = resident;
    if (house.gasActive) resident.startEvacuation(house.entryDoor);
    house.scene.add(scene);
    house.tag(
      scene,
      '居民 Brian',
      '可在两层住宅内活动，报警时自动撤至室外。遇到漫游者会停下等候。',
      () => resident.status,
    );
    house.onResidentChange?.();
  } catch (error) {
    console.error('居民模型加载失败', error);
    house.residentUnavailable = true;
    house.onResidentChange?.();
  }
}

export class Resident {
  constructor(model, animations) {
    this.model = model;
    this.radius = 0.39;
    this.mixer = new THREE.AnimationMixer(model);
    this.idle = this.mixer.clipAction(THREE.AnimationClip.findByName(animations, 'Idle'));
    this.walk = this.mixer.clipAction(THREE.AnimationClip.findByName(animations, 'Walk'));
    this.speed = STRIDE / this.walk.getClip().duration;
    this.shoes = model.getObjectByName('Ch01_Sneakers');
    this.vertex = new THREE.Vector3();
    model.traverse((part) => {
      if (!part.isMesh) return;
      part.castShadow = part.receiveShadow = true;
      // The skin moves beyond the bounds of any single pose.
      if (part.isSkinnedMesh)
        part.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 90, 0), 130);
    });
    this.reset();
  }

  reset() {
    this.evacuation = null;
    this.model.position.copy(living.position);
    this.model.rotation.y = 0.18;
    this.ground = FLOOR;
    this.from = living;
    this.path = [];
    this.goal = '客厅';
    this.auto = this.moving = this.paused = this.waiting = false;
    this.delay = this.index = 0;
    this.rate = 1;
    this.idle.reset().setEffectiveWeight(1).play();
    this.walk.reset().setEffectiveWeight(0).play();
    this.mixer.update(0);
  }
  get level() {
    return this.ground === FLOOR_Y ? 'upper' : this.ground > FLOOR ? 'stairs' : 'ground';
  }
  go(goal) {
    if (this.evacuation && goal !== '室外') return;
    this.goal = goal;
    const next = this.path[0];
    this.path = route(this.from, nodes.get(goal));
    if (
      (next && this.path[1] === next) ||
      this.model.position.distanceToSquared(this.from.position) < 1e-8
    )
      this.path.shift();
    else if (next) this.from = next;
    this.moving = !!this.path.length;
    this.paused = this.waiting = false;
    this.delay = this.moving ? 0 : 3;
  }
  startEvacuation(door) {
    if (this.evacuation) return;
    const { position, rotation } = this.model;
    const { goal, path, from, moving, paused, auto, delay, index, rate, ground } = this;
    this.evacuation = {
      door,
      position: position.clone(),
      yaw: rotation.y,
      saved: { goal, path, from, moving, paused, auto, delay, index, rate, ground },
    };
    this.auto = false;
    this.rate = 1;
    this.go('室外');
  }
  endEvacuation() {
    if (!this.evacuation) return;
    const { position, yaw, saved } = this.evacuation;
    this.model.position.copy(position);
    this.model.rotation.y = yaw;
    Object.assign(this, saved);
    this.waiting = false;
    this.evacuation = null;
  }
  get status() {
    if (this.evacuation) {
      if (!this.moving) return '已撤至室外';
      if (this.evacuation.door.progress < 1) return '等待入户门开启';
      if (this.waiting) return '通道有人，请让行';
      if (this.level === 'upper') return '前往二楼楼梯';
      if (this.level === 'stairs') return '正沿楼梯下楼';
      return this.model.position.z < 4.58 ? '正前往入户门' : '正沿台阶撤离';
    }
    if (this.paused) return '行走暂停';
    if (this.waiting) return '等待让行';
    if (!this.moving) return this.goal + '休息';
    return (this.goal === '客厅' ? '返回' : '前往') + this.goal;
  }
  get action() {
    if (this.evacuation) return '演练期间自动疏散';
    if (this.paused) return '继续行走';
    if (this.moving || this.auto) return '暂停行走';
    return this.goal === '客厅' ? '前往餐厅' : '返回客厅';
  }
  toggle() {
    if (this.evacuation) return;
    if (this.moving || this.auto) this.paused = !this.paused;
    else this.go(this.goal === '客厅' ? '餐厅' : '客厅');
    this.waiting = false;
  }
  setDaily(active) {
    if (this.evacuation) return;
    this.auto = active;
    this.paused = false;
    if (active) {
      this.index = 0;
      this.go(daily[0]);
    } else {
      this.rate = 1;
      if (this.moving) this.paused = true;
    }
  }
  overlaps(x, z, radius) {
    const p = this.model.position;
    return Math.hypot(p.x - x, p.z - z) < this.radius + radius;
  }
  advance(dt, visitor, radius) {
    const p = this.model.position,
      target = this.path[0].position;
    const dx = target.x - p.x,
      dz = target.z - p.z,
      distance = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz) - this.model.rotation.y;
    const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
    this.model.rotation.y += THREE.MathUtils.clamp(turn, -TURN_RATE * dt, TURN_RATE * dt);
    if (Math.abs(turn) > 0.15 || this.evacuation?.door.progress < 1) return false;
    const step = Math.min(distance, this.speed * dt),
      t = distance ? step / distance : 1;
    const x = p.x + dx * t,
      z = p.z + dz * t;
    this.waiting = !!visitor && Math.hypot(x - visitor.x, z - visitor.z) < this.radius + radius;
    if (this.waiting) return false;
    if (this.level === 'upper' && this.doors) {
      for (const door of this.doors) {
        if (!door.upper || !door.touches(x, z, this.radius + 0.08)) continue;
        door.open = true;
        door.blocked = false;
        if (door.touches(x, z, this.radius)) return false;
      }
    }
    this.ground =
      target === exit.position ? floorHeight(x, z) : this.ground + (target.y - this.ground) * t;
    p.set(x, this.ground, z);
    if (step === distance) {
      this.from = this.path.shift();
      p.copy(target);
      this.ground = p.y;
      if (!this.path.length) {
        this.moving = false;
        this.delay = 3;
      }
    }
    return true;
  }
  update(delta, visitor, radius) {
    const dt = Math.min(delta, 0.1) * this.rate;
    if (this.auto && !this.paused && !this.moving && (this.delay -= dt) <= 0) {
      this.index = (this.index + 1) % daily.length;
      this.go(daily[this.index]);
    }
    let walking = false;
    if (this.moving && !this.paused) {
      const steps = Math.max(1, Math.ceil(dt / 0.04));
      for (let i = 0; i < steps && this.moving; i++)
        walking = this.advance(dt / steps, visitor, radius);
    }
    // Blend the two clips without resetting the planted foot when paused.
    const weight = THREE.MathUtils.clamp(this.walk.weight + (walking ? dt : -dt) / 0.18, 0, 1);
    this.walk.setEffectiveWeight(weight);
    this.walk.paused = !walking;
    this.idle.setEffectiveWeight(1 - weight);
    this.mixer.update(dt);
    const ground = this.ground;
    this.model.position.y = ground;
    // Only the crossfade needs correction. The individual clips are already grounded.
    if (weight > 0 && weight < 1 && this.shoes) {
      this.model.updateMatrixWorld(true);
      let bottom = Infinity;
      for (let i = 0; i < this.shoes.geometry.attributes.position.count; i++) {
        this.shoes.getVertexPosition(i, this.vertex).applyMatrix4(this.shoes.matrixWorld);
        bottom = Math.min(bottom, this.vertex.y);
      }
      this.model.position.y += ground - bottom;
    }
  }
}
