import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FLOOR } from './modelKit.js';

// A clear strip between the entry swing, the bathroom doorway and the dining table.
const LIVING = new THREE.Vector3(0.68, FLOOR, 2.38);
const DINING = new THREE.Vector3(-0.04, FLOOR, -0.72);
const STRIDE = 1.06;
const TURN_RATE = 3.6;

export async function buildCharacters(house) {
  try {
    const { scene, animations } = await new GLTFLoader().loadAsync('/models/characters/brian.glb');
    const resident = new Resident(scene, animations);
    house.resident = resident;
    house.walk.resident = resident;
    house.scene.add(scene);
    house.tag(
      scene,
      '居民 Brian',
      '在房屋总览中可让居民往返客厅和餐厅，遇到漫游者会停下等候。',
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
    this.model.position.copy(LIVING);
    this.model.rotation.y = 0.18;
    this.destination = DINING;
    this.moving = this.paused = this.waiting = false;
    this.idle.reset().setEffectiveWeight(1).play();
    this.walk.reset().setEffectiveWeight(0).play();
    this.mixer.update(0);
  }

  get status() {
    if (this.paused) return '行走暂停';
    if (this.waiting) return '等待让行';
    if (this.moving) return this.destination === DINING ? '前往餐厅' : '返回客厅';
    return this.destination === DINING ? '客厅休息' : '餐厅休息';
  }

  get action() {
    if (this.paused) return '继续行走';
    if (this.moving) return '暂停行走';
    return this.destination === DINING ? '前往餐厅' : '返回客厅';
  }

  toggle() {
    if (this.moving) this.paused = !this.paused;
    else this.moving = true;
    this.waiting = false;
  }

  overlaps(x, z, radius) {
    const p = this.model.position;
    return Math.hypot(p.x - x, p.z - z) < this.radius + radius;
  }

  advance(dt, visitor, radius) {
    const p = this.model.position;
    const dx = this.destination.x - p.x,
      dz = this.destination.z - p.z;
    const distance = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz) - this.model.rotation.y;
    const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
    this.model.rotation.y += THREE.MathUtils.clamp(turn, -TURN_RATE * dt, TURN_RATE * dt);
    if (Math.abs(turn) > 0.15) return false;

    const step = Math.min(distance, this.speed * dt);
    const x = p.x + (dx * step) / distance,
      z = p.z + (dz * step) / distance;
    this.waiting = !!visitor && Math.hypot(x - visitor.x, z - visitor.z) < this.radius + radius;
    if (this.waiting) return false;
    p.set(x, FLOOR, z);
    if (step === distance) {
      p.copy(this.destination);
      this.moving = false;
      this.destination = this.destination === DINING ? LIVING : DINING;
      this.model.rotation.y = Math.atan2(
        Math.sin(this.model.rotation.y),
        Math.cos(this.model.rotation.y),
      );
    }
    return true;
  }

  update(delta, visitor, radius) {
    const dt = Math.min(delta, 0.1);
    const walking = this.moving && !this.paused && this.advance(dt, visitor, radius);
    // Blend the two clips without resetting the planted foot when paused.
    const weight = THREE.MathUtils.clamp(this.walk.weight + (walking ? dt : -dt) / 0.18, 0, 1);
    this.walk.setEffectiveWeight(weight);
    this.walk.paused = !walking;
    this.idle.setEffectiveWeight(1 - weight);
    this.mixer.update(dt);
    this.model.position.y = FLOOR;
    // Only the crossfade needs correction. The individual clips are already grounded.
    if (weight > 0 && weight < 1 && this.shoes) {
      this.model.updateMatrixWorld(true);
      let bottom = Infinity;
      for (let i = 0; i < this.shoes.geometry.attributes.position.count; i++) {
        this.shoes.getVertexPosition(i, this.vertex).applyMatrix4(this.shoes.matrixWorld);
        bottom = Math.min(bottom, this.vertex.y);
      }
      this.model.position.y += FLOOR - bottom;
    }
  }
}
