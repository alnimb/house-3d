import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { modelKit } from './modelKit.js';
import { createMaterials } from './materials.js';
import { buildHouse } from './house.js';
import { Walk } from './walk.js';
import { KeyboardMovement } from './keyboard.js';
import { furnish, loadObjChair } from './furniture.js';
import { buildEnvironment } from './environment.js';
import { buildCharacters } from './characters.js';
import { buildDevices } from './devices.js';
import { createLighting, updateSunHour } from './lighting.js';
import { createEffects, updateEffects } from './effects.js';

const WINDOW_ANGLE = THREE.MathUtils.degToRad(20);
const WINDOW_SECONDS = 0.8;

export class HouseScene {
  constructor(container, { onSelect, onFps, onWindowsSettled } = {}) {
    this.container = container;
    this.onSelect = onSelect;
    this.onFps = onFps;
    this.onWindowsSettled = onWindowsSettled;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 100);
    this.camera.position.set(6, 14, 14);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.25, 0);
    this.controls.enableDamping = true;
    this.controls.minDistance = 3.5;
    this.controls.maxDistance = 34;
    this.controls.maxPolarAngle = Math.PI / 2.15;
    this.controls.update();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.clock = new THREE.Clock();
    this.fpsFrames = 0;
    this.fpsTime = 0;
    this.energyPower = 0;
    this.airflowOpen = false;
    this.windowProgress = 0;
    this.gasActive = false;
    this.selectables = [];
    this.doors = [];
    this.walk = new Walk(this.camera, this.doors);
    this.keyboard = new KeyboardMovement();

    const { mat, surface } = createMaterials(this.renderer);
    this.mat = mat;
    this.surface = surface;
    this.buildScene();

    this.setSunHour(10);
    this.setSmartMode('home');
    this.setGasLeak(false);
    this.setAirflow(false);
    this.setSolarPower(0);
    this.setRoofVisible(false);

    this.walk.bind(this.renderer.domElement, (event) => this.handleSelect(event));
    this.keyboard.bind(() => this.walk.active);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.animate();
  }

  buildScene() {
    createLighting(this);
    buildEnvironment(this);

    const kit = modelKit(this);
    buildHouse(this, kit);
    this.walk.addStructure(kit.root);
    const start = kit.root.children.length;
    furnish(kit);
    kit.finish();
    kit.root.updateMatrixWorld(true);
    for (const furniture of kit.root.children.slice(start)) this.walk.addObstacle(furniture);

    buildCharacters(this);
    buildDevices(this);
    this.walk.addObstacle(this.lightFixtures[0]);
    createEffects(this);
    loadObjChair(this);
  }

  box(w, h, d, color, x, y, z, opts = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat(color, opts));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }
  cylinder(rt, rb, h, color, x, y, z, segments = 24) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segments), this.mat(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }
  sphere(radius, color, x, y, z, opts = {}) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12), this.mat(color, opts));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    this.scene.add(mesh);
    return mesh;
  }
  tag(object, name, description, status = () => '') {
    object.userData.info = { name, description, status };
    this.selectables.push(object);
    return object;
  }

  setRoofVisible(visible) {
    if (this.roofVisible === visible) return;
    this.roof.visible = visible || this.walk.active;
    this.roofVisible = visible;
    if (this.resizeObserver) this.focus(this.feature ?? 'overview');
  }

  setWalking(active) {
    if (active === this.walk.active) return;
    this.keyboard.clear();
    this.controls.enabled = !active;
    if (active) {
      this.controls.saveState();
      this.walk.enter();
    } else {
      this.walk.active = false;
      this.controls.reset();
    }
    this.roof.visible = active || this.roofVisible;
    this.resize();
  }

  setSunHour(hour) {
    this.hour = hour;
    updateSunHour(this, hour);
  }

  setGasLeak(active) {
    this.gasActive = active;
    this.gasCloud.visible = active;
    this.alarm.material.color.setHex(active ? 0xc9564a : 0xd0e4d0);
    this.alarm.material.emissive.setHex(active ? 0xff2f17 : 0x134c1e);
    this.alarm.material.emissiveIntensity = active ? 1.25 : 0.25;
    this.valve.material.color.setHex(active ? 0xc9564a : 0x4c9c63);
  }

  setAirflow(open) {
    this.airflowOpen = open;
  }

  get windowStatus() {
    if (this.airflowOpen) {
      if (this.windowProgress < 1) return this.gasActive ? '联动开启中' : '开启中';
      return this.gasActive ? '联动开启' : '开启';
    }
    return this.windowProgress > 0 ? '关闭中' : '关闭';
  }

  updateWindows(delta) {
    const target = this.airflowOpen ? 1 : 0;
    if (this.windowProgress === target) return;
    // Time-based progress also allows a reversal from any intermediate angle.
    const remaining = target - this.windowProgress;
    const step = delta / WINDOW_SECONDS;
    this.windowProgress =
      Math.abs(remaining) <= step + 1e-9
        ? target
        : this.windowProgress + Math.sign(remaining) * step;
    const fraction = THREE.MathUtils.smoothstep(this.windowProgress, 0, 1);
    this.livingWindow.rotation.y = -WINDOW_ANGLE * fraction;
    this.kitchenWindow.rotation.y = WINDOW_ANGLE * fraction;
    for (const dot of this.airDots) {
      dot.visible = fraction > 0;
      dot.material.opacity = 0.78 * fraction;
    }
    if (this.windowProgress === target) this.onWindowsSettled?.();
  }

  setSolarPower(power) {
    this.energyPower = power;
    const active = power > 0.05;
    this.energyLine.visible = active;
    for (const dot of this.energyDots) dot.visible = active;
    for (const panel of this.panels) panel.material.emissive.setHex(active ? 0x153d65 : 0x000000);
  }

  setSmartMode(mode) {
    this.smartMode = mode;
    const values = { home: [1.5, 0.85, false], away: [0, 0, true], movie: [0.35, 0.12, true] };
    const [living, bedroom, curtainClosed] = values[mode] ?? values.home;
    this.livingLight.intensity = living;
    this.bedroomLight.intensity = bedroom;
    this.kitchenLight.intensity = mode === 'home' ? 0.65 : 0;
    this.curtainClosed = curtainClosed;
    this.curtain.scale.x = curtainClosed ? 1 : 0.32;
    this.curtain.position.x = curtainClosed ? -3.7 : -4.39;
    for (const [index, fixture] of this.lightFixtures.entries())
      fixture.material.emissiveIntensity = (index === 0 ? living : bedroom) * 0.75;
  }

  focus(feature) {
    this.feature = feature;
    if (this.walk.active) return;
    this.keyboard.clear();
    const views = {
      exterior: [
        [9, 7.1, 19],
        [0, 1.55, 0],
      ],
      overview: [
        [6, 14, 14],
        [0, 0.25, 0],
      ],
      safety: [
        [11, 8, 2],
        [3.7, 0.65, -2.6],
      ],
      comfort: [
        [9, 11, 14],
        [-1, 0.3, 0],
      ],
      green: [
        [11, 9, -10],
        [3.5, 1, -4.5],
      ],
      smart: [
        [9, 9, 13],
        [-1, 0.35, 1],
      ],
    };
    const [position, target] = views[this.roofVisible ? 'exterior' : feature] ?? views.overview;
    this.camera.position.set(...position);
    this.controls.target.set(...target);
    this.controls.update();
  }

  handleSelect(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.selectables, true);
    for (const hit of hits) {
      let object = hit.object;
      let hidden = false;
      object.traverseAncestors((parent) => {
        if (!parent.visible) hidden = true;
      });
      if (hidden) continue;
      while (object && !object.userData.info) object = object.parent;
      if (object?.userData.info) {
        const door = this.doors.find((door) => door.hinge === object);
        if (door) {
          door.open = !door.open;
          door.blocked = false;
        }
        this.selectedInfo = object.userData.info;
        this.refreshSelection();
        return;
      }
    }
  }

  refreshSelection() {
    if (!this.selectedInfo) return;
    const { name, description, status } = this.selectedInfo;
    this.onSelect?.({
      name,
      description,
      status: status?.() || '',
      isDoor: this.doors.some((door) => door.hinge.userData.info === this.selectedInfo),
    });
  }

  resize() {
    const width = this.container.clientWidth,
      height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.near = this.walk.active ? 0.035 : 0.1;
    this.camera.fov = this.walk.active
      ? 72
      : THREE.MathUtils.radToDeg(
          2 *
            Math.atan(
              Math.tan(THREE.MathUtils.degToRad(22)) * Math.max(1, 1.08 / this.camera.aspect),
            ),
        );
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  updateMovement(delta) {
    if (!this.walk.active) {
      this.keyboard.moveOrbit(this.controls, delta);
      this.controls.update();
      if (!this.doors.some((door) => door.progress !== Number(door.open))) return;
    }
    // Advance doors and the visitor together so neither skips a collision on slow frames.
    const elapsed = Math.min(delta, 0.25);
    const steps = Math.ceil(elapsed * 60);
    if (!steps) return;
    const dt = elapsed / steps;
    const visitor = this.walk.active ? this.camera.position : null;
    const before = this.selectedInfo?.status?.();
    for (let i = 0; i < steps; i++) {
      for (const door of this.doors) door.update(dt, visitor, this.walk.radius);
      if (this.walk.active) this.keyboard.moveWalk(this.walk, dt);
    }
    if (before !== this.selectedInfo?.status?.()) this.refreshSelection();
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const delta = this.clock.getDelta();
    this.updateMovement(delta);
    this.updateWindows(delta);
    updateEffects(this, this.clock.elapsedTime);
    this.renderer.render(this.scene, this.camera);
    this.updateFps(delta);
  }

  updateFps(delta) {
    this.fpsFrames++;
    this.fpsTime += delta;
    if (this.fpsTime >= 1) {
      this.onFps?.(Math.round(this.fpsFrames / this.fpsTime));
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }
  }
}
