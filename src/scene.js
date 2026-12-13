import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

import { modelKit, FLOOR, walnut } from './modelKit.js';
import { buildHouse } from './house.js';
import { furnish } from './furniture.js';

// Small, deterministic textures keep the scene self-contained for the offline build.
function surfaceCanvas(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const colors = {
    plaster: '#e9e5d9',
    oak: '#ba906d',
    floor: '#d6b697',
    tile: '#d4ddda',
    paving: '#c8c5b9',
    grass: '#a8bc92',
    roof: '#708378',
  };
  ctx.fillStyle = colors[kind];
  ctx.fillRect(0, 0, 256, 256);

  if (kind === 'floor' || kind === 'oak') {
    const rows = kind === 'floor' ? 4 : 6;
    for (let row = 0; row < rows; row++) {
      const h = 256 / rows;
      ctx.fillStyle = row % 2 ? 'rgba(76, 48, 25, 0.08)' : 'rgba(255, 239, 205, 0.09)';
      ctx.fillRect(0, row * h + 2, 256, h - 4);
      ctx.strokeStyle = 'rgba(74, 51, 33, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, row * h);
      ctx.lineTo(256, row * h);
      ctx.moveTo(row % 2 ? 85 : 185, row * h);
      ctx.lineTo(row % 2 ? 85 : 185, (row + 1) * h);
      ctx.stroke();
    }
    for (let i = 0; i < 35; i++) {
      const y = (i * 79) % 256;
      ctx.strokeStyle = 'rgba(78, 49, 27, 0.10)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(70, y + 3, 140, y - 3, 256, y + 2);
      ctx.stroke();
    }
  } else if (kind === 'tile' || kind === 'paving' || kind === 'roof') {
    const size = kind === 'roof' ? 64 : 128;
    ctx.strokeStyle = kind === 'roof' ? 'rgba(28, 46, 39, 0.35)' : 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = kind === 'roof' ? 3 : 5;
    for (let at = 0; at <= 256; at += size) {
      ctx.beginPath();
      ctx.moveTo(at, 0);
      ctx.lineTo(at, 256);
      ctx.moveTo(0, at);
      ctx.lineTo(256, at);
      ctx.stroke();
    }
  }

  // A fixed sequence gives subtle surface variation without random changes on reload.
  let seed = 13579;
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const count = kind === 'grass' ? 2100 : 650;
  for (let i = 0; i < count; i++) {
    const x = random() * 256;
    const y = random() * 256;
    ctx.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(41,48,37,0.07)';
    ctx.fillRect(x, y, kind === 'grass' ? 2 : 1, kind === 'grass' ? 4 : 1);
  }
  return canvas;
}

function skybox() {
  const side = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, '#b7d2df');
    gradient.addColorStop(0.52, '#dce9e6');
    gradient.addColorStop(1, '#eff0e3');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    return canvas;
  };
  const cap = (color) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 16, 16);
    return canvas;
  };
  const texture = new THREE.CubeTexture([
    side(),
    side(),
    cap('#b7d2df'),
    cap('#eff0e3'),
    side(),
    side(),
  ]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export class HouseScene {
  constructor(container, { onSelect, onFps } = {}) {
    this.container = container;
    this.onSelect = onSelect;
    this.onFps = onFps;
    this.scene = new THREE.Scene();
    this.scene.background = skybox();
    this.scene.fog = new THREE.Fog(0xe4ece6, 30, 65);
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 100);
    this.camera.position.set(6, 14, 14);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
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
    this.energyDots = [];
    this.airDots = [];
    this.textures = new Map();

    this.makeEnvironment();
    const kit = modelKit(this);
    buildHouse(this, kit);
    furnish(kit);
    kit.finish();
    this.makeResident();
    this.makeDevices();
    this.makeEffects();
    this.loadObjChair();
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

  mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...opts });
  }
  surface(kind, repeatX = 1, repeatY = 1) {
    const key = `${kind}:${repeatX}:${repeatY}`;
    if (!this.textures.has(key)) {
      const texture = new THREE.CanvasTexture(surfaceCanvas(kind));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeatX, repeatY);
      texture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      this.textures.set(key, texture);
    }
    return this.textures.get(key);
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
  makeEnvironment() {
    const ambient = new THREE.HemisphereLight(0xf4f9ff, 0x9daf91, 1.1);
    this.scene.add(ambient);
    this.ambient = ambient;
    const sun = new THREE.DirectionalLight(0xffefd4, 2.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 18;
    sun.shadow.camera.bottom = -18;
    sun.shadow.normalBias = 0.035;
    this.scene.add(sun);
    this.sun = sun;
    this.box(140, 0.16, 140, 0xffffff, 0, -0.16, 0, {
      map: this.surface('grass', 50, 50),
    });
    this.box(16, 0.12, 13, 0xffffff, 0, -0.03, 0, {
      map: this.surface('paving', 8, 6.5),
    });
    this.box(2.2, 0.025, 5.1, 0xffffff, 0, -0.05, 8.5, {
      map: this.surface('paving', 1, 3),
    });
    for (const [x, z, scale] of [
      [-10, -7, 1],
      [-10, 5, 0.82],
      [10, 7, 1.1],
      [10, -6, 0.9],
      [-7, 9, 0.75],
    ]) {
      this.cylinder(0.12 * scale, 0.18 * scale, 1.2 * scale, 0x8c7655, x, 0.55 * scale, z);
      for (const [dx, dy, dz, radius] of [
        [0, 1.4, 0, 0.6],
        [-0.35, 1.52, 0.1, 0.43],
        [0.32, 1.56, -0.12, 0.45],
        [0.03, 1.85, 0.05, 0.35],
      ])
        this.sphere(radius * scale, 0x779a72, x + dx * scale, dy * scale, z + dz * scale);
    }
    this.box(1.5, 0.24, 0.8, 0x899b7c, -8, 0.08, 1.8);
    this.box(0.95, 0.18, 0.6, 0x9db58c, 8, 0.05, -2.1);
  }

  makeResident() {
    // A small human resident for scale and scene context. Replace it with a
    // licensed realistic human model before the final character assessment.
    const person = new THREE.Group();
    const mesh = (geometry, color, x, y, z) => {
      const part = new THREE.Mesh(geometry, this.mat(color));
      part.position.set(x, y, z);
      part.castShadow = true;
      person.add(part);
      return part;
    };
    const skin = 0xc39370,
      shirt = 0xb2bca7,
      pants = 0x566f72,
      hair = 0x403b36;
    mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.55, 16), shirt, 0, 1.15, 0);
    mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 12), skin, 0, 1.47, 0);
    mesh(new THREE.SphereGeometry(0.15, 18, 14), skin, 0, 1.61, 0);
    const hairCap = mesh(
      new THREE.SphereGeometry(0.151, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      hair,
      0,
      1.65,
      0,
    );
    hairCap.scale.y = 0.72;
    for (const side of [-1, 1]) {
      const arm = mesh(new THREE.CapsuleGeometry(0.068, 0.42, 4, 10), shirt, side * 0.25, 1.13, 0);
      arm.rotation.z = side * 0.12;
      mesh(new THREE.SphereGeometry(0.068, 12, 10), skin, side * 0.28, 0.87, 0);
      const leg = mesh(new THREE.CapsuleGeometry(0.085, 0.5, 4, 10), pants, side * 0.11, 0.48, 0);
      leg.rotation.z = side * 0.025;
      mesh(new THREE.BoxGeometry(0.18, 0.1, 0.28), 0x514b41, side * 0.11, 0.09, 0.08);
    }
    person.position.set(0.8, FLOOR - 0.04, 2.38);
    person.rotation.y = -0.25;
    this.scene.add(person);
    this.tag(
      person,
      '居民示意人物',
      '用于展示人与住宅的尺度关系；最终人物模型可替换为更真实的角色资产。',
    );
  }

  makeDevices() {
    this.valve = this.tag(
      this.cylinder(0.105, 0.105, 0.14, 0x4c9c63, 2.5, 1.39, -4.17),
      '燃气阀门',
      '检测到燃气泄漏后自动关闭。',
      () => (this.gasActive ? '已自动关闭' : '正常开启'),
    );
    this.valve.rotation.z = Math.PI / 2;
    this.cylinder(0.03, 0.03, 0.13, walnut, 2.5, 1.225, -4.17);
    this.alarm = this.tag(
      this.sphere(0.18, 0xd0e4d0, 5.05, 1.7, -4.25, {
        emissive: 0x134c1e,
        emissiveIntensity: 0.25,
      }),
      '燃气报警器',
      '监测厨房燃气状态。',
      () => (this.gasActive ? '报警中' : '正常'),
    );
    this.gasCloud = this.sphere(0.56, 0xf0a775, 3.45, 1.35, -3.08, {
      transparent: true,
      opacity: 0.18,
      emissive: 0xf07237,
      emissiveIntensity: 0.4,
      depthWrite: false,
    });
    this.gasCloud.castShadow = false;
    this.kitchenLight = new THREE.PointLight(0xfff5cf, 0, 5, 2);
    this.kitchenLight.position.set(3.6, 2.15, -2.1);
    this.scene.add(this.kitchenLight);
    this.livingLight = new THREE.PointLight(0xffe8b2, 0, 7, 2);
    this.livingLight.position.set(-1.46, 1.78, 1.14);
    this.scene.add(this.livingLight);
    this.bedroomLight = new THREE.PointLight(0xffebc4, 0, 5, 2);
    this.bedroomLight.position.set(-5.12, 1.22, -3.56);
    this.scene.add(this.bedroomLight);
    this.cylinder(0.19, 0.21, 0.05, walnut, -1.46, 0.285, 1.14);
    this.cylinder(0.02, 0.02, 1.35, walnut, -1.46, 0.985, 1.14);
    this.lightFixtures = [
      this.tag(
        this.sphere(0.185, 0xf9ecd1, -1.46, 1.78, 1.14, {
          emissive: 0xe8b958,
          emissiveIntensity: 0.5,
        }),
        '客厅智能灯',
        '随生活场景模式改变亮度。',
        () => (this.smartMode === 'away' ? '关闭' : '开启'),
      ),
      this.tag(
        this.sphere(0.082, 0xf9ecd1, -5.12, 1.22, -3.56, {
          emissive: 0xe8b958,
          emissiveIntensity: 0.5,
        }),
        '卧室智能灯',
        '随生活场景模式改变亮度。',
        () => (this.smartMode === 'away' ? '关闭' : '开启'),
      ),
    ];
    this.curtain = this.tag(
      this.box(2.02, 1.57, 0.08, 0xb57951, -3.7, 1.83, -4.29),
      '智能窗帘',
      '回家、离家和观影模式会改变其开合。',
      () => (this.curtainClosed ? '关闭' : '开启'),
    );

    // A small covered exterior area holds solar panels and is visible with the roof hidden.
    this.box(3.8, 0.13, 2.0, 0x899988, 3.4, 2.29, -6.18);
    for (const x of [1.7, 5.1])
      for (const z of [-6.96, -5.36]) this.cylinder(0.075, 0.075, 2.15, 0x859485, x, 1.07, z, 8);
    this.panels = [];
    for (const x of [2.5, 3.55, 4.6]) {
      const panel = this.tag(
        this.box(0.93, 0.055, 1.65, 0x274a61, x, 2.4, -6.18, { metalness: 0.38, roughness: 0.3 }),
        '屋顶光伏板',
        '太阳能发电设施；发电量随时间和天气变化。',
        () => `${this.energyPower.toFixed(1)} kW`,
      );
      panel.rotation.x = -0.15;
      this.panels.push(panel);
      this.box(0.015, 0.065, 1.6, 0x7ca7b4, x, 2.44, -6.18, {
        emissive: 0x173d58,
        emissiveIntensity: 0.3,
      });
    }
    this.inverter = this.tag(
      this.box(0.45, 0.73, 0.2, 0xf2eee2, 5.25, 1.35, -6.89),
      '光伏逆变器',
      '将光伏电能转换供家庭使用。',
      () => (this.energyPower > 0 ? '运行中' : '待机'),
    );
    this.box(0.24, 0.08, 0.36, 0x5daf86, 5.25, 1.55, -6.76, {
      emissive: 0x176443,
      emissiveIntensity: 0.3,
    });
  }

  makeEffects() {
    this.energyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.55, 2.55, -6.2),
      new THREE.Vector3(4.55, 2.5, -6.75),
      new THREE.Vector3(5.2, 1.75, -6.85),
      new THREE.Vector3(5.5, 1.0, -4.7),
      new THREE.Vector3(4.2, 1.13, -3.85),
    ]);
    const energyLine = new THREE.Mesh(
      new THREE.TubeGeometry(this.energyCurve, 48, 0.025, 7, false),
      this.mat(0xf0bd58, { emissive: 0xe7a737, emissiveIntensity: 0.9 }),
    );
    this.scene.add(energyLine);
    this.energyLine = energyLine;
    for (let i = 0; i < 9; i++) {
      const dot = this.sphere(0.075, 0xffdf77, 0, 0, 0, {
        emissive: 0xffb940,
        emissiveIntensity: 1.4,
      });
      dot.castShadow = false;
      this.energyDots.push(dot);
    }
    this.airCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-6.55, 1.5, 3.82),
      new THREE.Vector3(-6, 1.5, 3.27),
      new THREE.Vector3(-3.4, 1.4, 2.26),
      new THREE.Vector3(-0.8, 1.35, 1.5),
      new THREE.Vector3(1.46, 1.38, -0.56),
      new THREE.Vector3(2.26, 1.43, -0.66),
      new THREE.Vector3(3.8, 1.66, -5.04),
    ]);
    for (let i = 0; i < 13; i++) {
      const dot = this.sphere(0.055, 0x5dbac5, 0, 0, 0, {
        transparent: true,
        opacity: 0.78,
        emissive: 0x27a1ad,
        emissiveIntensity: 0.5,
      });
      dot.castShadow = false;
      this.airDots.push(dot);
    }
  }

  async loadObjChair() {
    try {
      const chair = await new OBJLoader().loadAsync('/models/chair.obj');
      chair.traverse((child) => {
        if (!child.isMesh) return;
        child.material = this.mat(walnut, { side: THREE.DoubleSide });
        child.castShadow = true;
        child.receiveShadow = true;
      });
      chair.scale.setScalar(0.83);
      for (const side of [-1, 1])
        for (const z of [-3, -2.16]) {
          const seat = chair.clone();
          seat.position.set(0.25 + side * 0.72, FLOOR, z);
          seat.rotation.y = (-side * Math.PI) / 2;
          this.scene.add(seat);
          this.tag(seat, '餐椅（OBJ 模型）', '从 OBJ 文件导入的独立家具模型。');
        }
    } catch (error) {
      console.warn('OBJ 椅子加载失败：', error);
    }
  }

  setRoofVisible(visible) {
    if (this.roofVisible === visible) return;
    this.roof.visible = visible;
    this.roofVisible = visible;
    if (this.resizeObserver) this.focus(this.feature ?? 'overview');
  }
  setSunHour(hour) {
    this.hour = hour;
    const t = Math.max(0, Math.min(1, (hour - 6) / 12));
    const elevation = Math.max(0.15, Math.sin(t * Math.PI));
    this.sun.position.set((t - 0.5) * 24, 4 + elevation * 14, 8 - elevation * 10);
    this.sun.intensity = 0.65 + elevation * 1.55;
    this.ambient.intensity = 0.62 + elevation * 0.48;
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
    const elapsed = this.clock.elapsedTime;
    this.controls.update();
    if (this.gasActive) this.gasCloud.scale.setScalar(1 + Math.sin(elapsed * 3) * 0.13);
    if (this.energyPower > 0.05)
      for (const [index, dot] of this.energyDots.entries()) {
        const t =
          (elapsed * (0.11 + this.energyPower * 0.025) + index / this.energyDots.length) % 1;
        dot.position.copy(this.energyCurve.getPoint(t));
      }
    if (this.airflowOpen)
      for (const [index, dot] of this.airDots.entries()) {
        const t = (elapsed * 0.13 + index / this.airDots.length) % 1;
        dot.position.copy(this.airCurve.getPoint(t));
      }
    this.renderer.render(this.scene, this.camera);
    this.fpsFrames++;
    this.fpsTime += delta;
    if (this.fpsTime >= 1) {
      this.onFps?.(Math.round(this.fpsFrames / this.fpsTime));
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }
  }
}
