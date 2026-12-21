import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FLOOR } from './modelKit.js';
import { floorHeight } from './walk.js';
import { EXIT_Z } from './safety.js';

// A clear strip between the entry swing, the bathroom doorway and the dining table.
const LIVING = new THREE.Vector3(0.68, FLOOR, 2.38);
const DINING = new THREE.Vector3(-0.04, FLOOR, -0.72);
const OUTSIDE = new THREE.Vector3(0, floorHeight(0, EXIT_Z), EXIT_Z);
const STRIDE = 1.06;
const TURN_RATE = 3.6;

export async function buildCharacters(house) {
  try {
    const { scene, animations } = await new GLTFLoader().loadAsync('/models/characters/brian.glb');
    const resident = new Resident(scene, animations);
    house.resident = resident;
    house.walk.resident = resident;
    if (house.gasActive) resident.startEvacuation(house.entryDoor);
    house.scene.add(scene);
    house.tag(
      scene,
      '居民 Brian',
      '平时往返客厅与餐厅，报警时自动撤至室外。遇到漫游者会停下等候。',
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
    this.model.position.copy(LIVING);
    this.model.rotation.y = 0.18;
    this.destination = DINING;
    this.moving = this.paused = this.waiting = false;
    this.idle.reset().setEffectiveWeight(1).play();
    this.walk.reset().setEffectiveWeight(0).play();
    this.mixer.update(0);
  }

  startEvacuation(door) {
    if (this.evacuation) return;
    const { position, rotation } = this.model;
    this.evacuation = {
      door,
      position: position.clone(),
      yaw: rotation.y,
      destination: this.destination,
      moving: this.moving,
      paused: this.paused,
    };
    // Join the centre of the aisle before the inward-swinging entrance leaf.
    this.destination = new THREE.Vector3(0, FLOOR, position.z + 0.8);
    this.paused = this.waiting = false;
    this.moving = true;
  }

  endEvacuation() {
    const saved = this.evacuation;
    if (!saved) return;
    this.model.position.copy(saved.position);
    this.model.rotation.y = saved.yaw;
    this.destination = saved.destination;
    this.moving = saved.moving;
    this.paused = saved.paused;
    this.waiting = false;
    this.evacuation = null;
  }

  get status() {
    if (this.evacuation) {
      if (!this.moving) return '已撤至室外';
      if (this.evacuation.door.progress < 1) return '等待入户门开启';
      if (this.waiting) return '通道有人，请让行';
      if (this.destination !== OUTSIDE) return '转向疏散通道';
      return this.model.position.z < 4.58 ? '正前往入户门' : '正沿台阶撤离';
    }
    if (this.paused) return '行走暂停';
    if (this.waiting) return '等待让行';
    if (this.moving) return this.destination === DINING ? '前往餐厅' : '返回客厅';
    return this.destination === DINING ? '客厅休息' : '餐厅休息';
  }

  get action() {
    if (this.evacuation) return '演练期间自动疏散';
    if (this.paused) return '继续行走';
    if (this.moving) return '暂停行走';
    return this.destination === DINING ? '前往餐厅' : '返回客厅';
  }

  toggle() {
    if (this.evacuation) return;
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
    if (Math.abs(turn) > 0.15 || (this.evacuation && this.evacuation.door.progress < 1))
      return false;

    const step = Math.min(distance, this.speed * dt);
    const x = p.x + (dx * step) / distance,
      z = p.z + (dz * step) / distance;
    this.waiting = !!visitor && Math.hypot(x - visitor.x, z - visitor.z) < this.radius + radius;
    if (this.waiting) return false;
    p.set(x, floorHeight(x, z), z);
    if (step === distance) {
      p.copy(this.destination);
      if (this.evacuation) {
        this.moving = this.destination !== OUTSIDE;
        this.destination = OUTSIDE;
      } else {
        this.moving = false;
        this.destination = this.destination === DINING ? LIVING : DINING;
      }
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
    const ground = floorHeight(this.model.position.x, this.model.position.z);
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
