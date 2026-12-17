import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { modelKit } from './modelKit.js';
import { createMaterials } from './materials.js';
import { buildHouse } from './house.js';
import { furnish, loadObjChair } from './furniture.js';
import { buildEnvironment } from './environment.js';
import { buildCharacters } from './characters.js';
import { buildDevices } from './devices.js';
import { createLighting, updateSunHour } from './lighting.js';
import { createEffects, updateEffects } from './effects.js';

export class HouseScene {
  constructor(container, { onSelect, onFps } = {}) {
    this.container = container;
    this.onSelect = onSelect;
    this.onFps = onFps;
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
    this.gasActive = false;
    this.selectables = [];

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

    this.renderer.domElement.addEventListener('pointerup', (event) => this.handleSelect(event));
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.animate();
  }

  buildScene() {
    createLighting(this);
    buildEnvironment(this);

    const kit = modelKit(this);
    buildHouse(this, kit);
    furnish(kit);
    kit.finish();

    buildCharacters(this);
    buildDevices(this);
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
    this.roof.visible = visible;
    this.roofVisible = visible;
    if (this.resizeObserver) this.focus(this.feature ?? 'overview');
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
    this.livingWindow.rotation.y = open ? -0.42 : 0;
    this.kitchenWindow.rotation.y = open ? 0.42 : 0;
    for (const dot of this.airDots) dot.visible = open;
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
        const info = object.userData.info;
        this.onSelect?.({
          name: info.name,
          description: info.description,
          status: info.status?.() || '',
        });
        return;
      }
    }
  }

  resize() {
    const width = this.container.clientWidth,
      height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.fov = THREE.MathUtils.radToDeg(
      2 *
        Math.atan(Math.tan(THREE.MathUtils.degToRad(22)) * Math.max(1, 1.08 / this.camera.aspect)),
    );
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const delta = this.clock.getDelta();
    this.controls.update();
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
