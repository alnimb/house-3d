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
import { createLighting, finishLighting, updateSunHour, updateLamps } from './lighting.js';
import { bakeContacts } from './contacts.js';
import { createReflections } from './reflections.js';
import { createEffects, updateEffects } from './effects.js';
import { buildSecondFloor } from './secondFloor.js';
import { inspectComponent } from './safety.js';

const WINDOW_ANGLE = THREE.MathUtils.degToRad(20);
const WINDOW_SECONDS = 0.8;

export class HouseScene {
  constructor(
    container,
    { onSelect, onFps, onWindowsSettled, onResidentChange, onExitChange } = {},
  ) {
    this.onExitChange = onExitChange;
    this.onResidentChange = onResidentChange;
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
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
    this.resetStats();
    this.shadowAge = 0;
    document.addEventListener('visibilitychange', () => {
      this.clock.getDelta();
      this.fpsFrames = this.fpsTime = this.fastSeconds = 0;
    });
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
    this.setRoofVisible(true);

    this.walk.bind(this.renderer.domElement, (event) => this.handleSelect(event));
    this.keyboard.bind(() => this.walk.active);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.animate();
  }

  buildScene() {
    createLighting(this);
    buildEnvironment(this);

    const kit = modelKit(this);
    buildHouse(this, kit);
    // Build the envelope before the first render, including its visible roof.
    this.secondFloor = buildSecondFloor(this, kit);
    // Upper furniture and partitions register separate bounds before batching.
    this.walk.addStructure(kit.root);
    const start = kit.root.children.length;
    furnish(kit);
    kit.finish();
    kit.root.updateMatrixWorld(true);
    for (const furniture of kit.root.children.slice(start)) this.walk.addObstacle(furniture);

    const loaded = () => {
      this.renderer.shadowMap.needsUpdate = true;
    };
    buildDevices(this);
    finishLighting(this);
    this.walk.addObstacle(this.lightFixtures[0]);
    createEffects(this);
    const loadOptionalModels = () => {
      buildCharacters(this).then(loaded);
      loadObjChair(this).then(() => {
        const finishVisualEnhancements = () => {
          bakeContacts(this, kit.root);
          this.refreshGlass = createReflections(this, kit.root, kit.glass);
          loaded();
        };
        // Let the first usable frame appear before the contact-shadow canvas and
        // glass reflection probes do their CPU work.
        if (typeof window.requestIdleCallback === 'function')
          window.requestIdleCallback(finishVisualEnhancements, { timeout: 900 });
        else setTimeout(finishVisualEnhancements, 120);
      });
    };
    // Brian and the imported chair are optional presentation assets. Loading
    // them after the first frame keeps the controls responsive on slower disks.
    // A fixed short delay gives the browser a guaranteed paint opportunity.
    // requestIdleCallback may run before the first frame on an otherwise idle page.
    setTimeout(loadOptionalModels, 3000);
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
    this.roofVisible = visible;
    this.focus(this.feature ?? 'overview');
  }

  updateFloors() {
    const exterior = this.roofVisible || this.walk.active;
    const showUpper = exterior || this.feature === 'overview' || this.feature === 'second';
    this.roof.visible = exterior;
    this.upperWalls.visible = showUpper;
    this.secondFloor.visible = showUpper;
    if (this.daylight !== undefined) updateLamps(this);
    this.renderer.shadowMap.needsUpdate = true;
  }

  setWalking(active) {
    if (active === this.walk.active) return;
    this.keyboard.clear();
    this.controls.enabled = !active;
    if (active) {
      this.controls.saveState();
      this.walk.enter(this.gasActive);
    } else {
      this.walk.active = false;
      this.controls.reset();
    }
    this.updateFloors();
    this.resize();
  }

  setSunHour(hour, weather = 'sunny') {
    if (hour === this.hour && weather === this.weather) return;
    this.hour = hour;
    this.weather = weather;
    updateSunHour(this, hour, weather);
  }

  setGasLeak(active) {
    if (active !== this.gasActive) {
      if (active) this.entryWasOpen = this.entryDoor.open;
      this.entryDoor.open = active || this.entryWasOpen;
      this.entryDoor.blocked = false;
      if (active) this.resident?.startEvacuation(this.entryDoor);
      else this.resident?.endEvacuation();
    }
    this.gasActive = active;
    this.gasCloud.visible = active;
    this.leakRing.visible = active;
    this.route.visible = active && this.entryDoor.progress === 1;
    this.alarm.material.color.setHex(active ? 0xf7ac14 : 0x4c9c63);
    this.alarm.material.emissive.setHex(active ? 0xed9000 : 0x134c1e);
    this.alarm.material.emissiveIntensity = active ? 1.25 : 0.25;
  }

  setAirflow(open) {
    this.airflowOpen = open;
    this.upstairsFanLed.color.setHex(open ? 0x7ec8d1 : 0xf3f2ea);
    this.upstairsFanLed.emissive.setHex(open ? 0x196a72 : 0x000000);
    this.bathVentActive = open;
    if (this.bathVentFan) this.bathVentFan.visible = open;
    if (this.bathVentLed) {
      this.bathVentLed.material.emissive.setHex(open ? 0x00d48c : 0x134c38);
      this.bathVentLed.material.emissiveIntensity = open ? 1.6 : 0.35;
    }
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
    this.airDots.visible = fraction > 0;
    this.airDots.material.opacity = 0.78 * fraction;
    this.renderer.shadowMap.needsUpdate = true;
    if (this.windowProgress === target) this.onWindowsSettled?.();
  }

  setEnergy(row) {
    this.energy = row;
    this.setSolarPower(row.generation);
    this.gridDots.visible = row.grid > 0.001;
    this.batteryDots.visible = row.charge + row.discharge > 0.001;
    for (const [i, cell] of this.cells.entries()) {
      const lit = i < Math.round(row.percent / 10);
      cell.material.color.setHex(lit ? 0x38cfa0 : 0x315248);
      cell.material.emissive.setHex(lit ? 0x00a469 : 0);
    }
  }

  setSolarPower(power) {
    this.energyPower = power;
    const active = power > 0.05;
    this.energyLine.visible = active;
    this.energyDots.visible = active;
    for (const panel of this.panels) panel.material.emissive.setHex(active ? 0x153d65 : 0x000000);
  }

  setSmartMode(mode) {
    if (mode === this.smartMode) return;
    this.renderer.shadowMap.needsUpdate = true;
    this.smartMode = mode;
    const curtainClosed = mode !== 'home';
    updateLamps(this);
    this.curtainClosed = curtainClosed;
    this.curtain.scale.x = curtainClosed ? 1 : 0.32;
    this.curtain.position.x = -3.7 - 1.01 * (1 - this.curtain.scale.x);
  }

  focus(feature) {
    this.feature = feature;
    this.updateFloors();
    if (this.walk.active) return;
    this.keyboard.clear();
    const views = {
      exterior: [
        [-9.2, 10, 21.5],
        [0, 2.94, 0.8],
      ],
      overview: [
        [5.6, 19, 16],
        [0, 3.65, 0.5],
      ],
      first: [
        [4, 14, 13],
        [0, 0.5, 0.35],
      ],
      second: [
        [2.3, 22.8, 10.8],
        [0, 4.05, 0.35],
      ],
      safety: [
        [3.6, 7, 2.7],
        [3.7, 0.65, -3.1],
      ],
      evacuation: [
        [0, 12.6, 12.6],
        [0, 0.25, 1.65],
      ],
      comfort: [
        [0, 15, 6.7],
        [0, 0.3, 0],
      ],
      green: [
        [8.4, 5.7, -12.8],
        [4.25, 0.97, -5.9],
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
    this.camera.updateMatrixWorld();
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.selectables, true);
    for (const hit of hits) {
      let object = hit.object;
      let hidden = !object.visible;
      object.traverseAncestors((parent) => {
        if (!parent.visible) hidden = true;
      });
      if (hidden) continue;
      while (object && !object.userData.info) object = object.parent;
      if (object?.userData.info) {
        const door = this.doors.find((door) => door.hinge === object);
        if (door && !(this.gasActive && door === this.entryDoor)) {
          door.open = !door.open;
          door.blocked = false;
        }
        this.selectedInfo = object.userData.info;
        this.refreshSelection(true);
        return;
      }
    }
  }

  refreshSelection(reveal = false) {
    if (!this.selectedInfo) return;
    const { name, description, status } = this.selectedInfo;
    const door = this.doors.find((door) => door.hinge.userData.info === this.selectedInfo);
    this.onSelect?.({
      name,
      description,
      status: status?.() || '',
      isDoor: !!door,
      safety: inspectComponent(name, this.gasActive, door?.blocked),
      reveal,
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
    const doorMoving = this.doors.some((door) => door.progress !== Number(door.open));
    if (!this.walk.active) {
      this.keyboard.moveOrbit(this.controls, delta);
      this.controls.update();
      if (!doorMoving) return;
    }
    // Advance doors and the visitor together so neither skips a collision on slow frames.
    const elapsed = Math.min(delta, 0.25);
    const steps = Math.ceil(elapsed * 60);
    if (!steps) return;
    const dt = elapsed / steps;
    const visitor = this.walk.groundVisitor;
    const before = this.selectedInfo?.status?.();
    const exitBefore = this.entryDoor.status;
    for (let i = 0; i < steps; i++) {
      if (doorMoving)
        for (const door of this.doors) {
          const progress = door.progress;
          door.update(dt, visitor, this.walk.radius);
          if (progress !== door.progress) this.renderer.shadowMap.needsUpdate = true;
        }
      if (this.walk.active) this.keyboard.moveWalk(this.walk, dt);
    }
    if (before !== this.selectedInfo?.status?.()) this.refreshSelection();
    if (this.gasActive && exitBefore !== this.entryDoor.status) {
      this.route.visible = this.entryDoor.progress === 1;
      this.onExitChange?.();
      this.onResidentChange?.();
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const delta = this.clock.getDelta();
    if (document.hidden) return;
    this.updateMovement(delta);
    if (this.resident) {
      const previous = this.resident.status;
      this.resident.update(delta, this.walk.groundVisitor, this.walk.radius);
      if (previous !== this.resident.status) this.onResidentChange?.();
    }
    this.updateWindows(delta);
    this.climateView?.update(delta);
    updateEffects(this, this.clock.elapsedTime);
    // Camera motion and light particles don't affect the directional shadow map.
    this.shadowAge += delta;
    const moving = this.resident?.moving && !this.resident.paused && !this.resident.waiting;
    if (this.resident && this.shadowAge >= (moving ? 1 / 15 : 0.4))
      this.renderer.shadowMap.needsUpdate = true;
    if (this.renderer.shadowMap.needsUpdate) this.shadowAge = 0;
    this.refreshGlass?.();
    this.renderer.render(this.scene, this.camera);
    this.updateFps(delta);
  }

  resetStats() {
    this.fpsFrames = this.fpsTime = this.fastSeconds = 0;
    this.totalFrames = this.totalTime = this.slowFrames = 0;
    this.minFps = Infinity;
  }

  updateFps(delta) {
    if (delta <= 0) return;
    this.totalTime += delta;
    this.totalFrames++;
    if (delta > 0.05) this.slowFrames++;
    this.fpsFrames++;
    this.fpsTime += delta;
    if (this.fpsTime >= 1) {
      const fps = this.fpsFrames / this.fpsTime;
      this.minFps = Math.min(this.minFps, fps);
      const ratio = this.renderer.getPixelRatio();
      this.onFps?.(Math.round(fps), {
        average: this.totalFrames / this.totalTime,
        minimum: this.minFps,
        elapsed: this.totalTime,
        slow: this.slowFrames,
        ratio,
        ...this.renderer.info.render,
      });
      // Reduce fill cost quickly, then require sustained headroom before stepping back up.
      this.fastSeconds = fps > 42 ? this.fastSeconds + 1 : 0;
      let next = ratio;
      if (fps < 30)
        next = Math.max(Math.min(0.75, window.devicePixelRatio), ratio - (fps < 22 ? 0.25 : 0.125));
      else if (this.fastSeconds >= 5) next = Math.min(window.devicePixelRatio, 1.25, ratio + 0.125);
      if (next !== ratio) {
        this.renderer.setPixelRatio(next);
        this.fastSeconds = 0;
      }
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }
  }
}
