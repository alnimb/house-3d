import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

const C = {
  lawn: 0xc8d9bf,
  ground: 0xe6e9dd,
  wall: 0xf0eee5,
  trim: 0xd2d7c8,
  wood: 0xb48c69,
  darkWood: 0x806b57,
  sofa: 0x789887,
  blue: 0x7ca4ac,
  sage: 0xa6b9a0,
  white: 0xf9f7ed,
  roof: 0x707f73,
  red: 0xc9564a,
};

export class HouseScene {
  constructor(container, { onSelect, onFps } = {}) {
    this.container = container;
    this.onSelect = onSelect;
    this.onFps = onFps;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe5ece4);
    this.scene.fog = new THREE.Fog(0xe5ece4, 25, 55);
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 100);
    this.camera.position.set(15, 13, 17);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.25, 0);
    this.controls.enableDamping = true;
    this.controls.minDistance = 9;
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

    this.makeEnvironment();
    this.makeHouse();
    this.makeFurniture();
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
  wall(w, d, x, z, height = 1.3) {
    return this.box(w, height, d, C.wall, x, height / 2 + 0.12, z);
  }

  makeEnvironment() {
    const ambient = new THREE.HemisphereLight(0xffffff, 0x9daf91, 1.8);
    this.scene.add(ambient);
    this.ambient = ambient;
    const sun = new THREE.DirectionalLight(0xfff4d9, 2.7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 18;
    sun.shadow.camera.bottom = -18;
    sun.shadow.normalBias = 0.035;
    this.scene.add(sun);
    this.sun = sun;
    this.box(31, 0.16, 27, C.lawn, 0, -0.16, 0);
    this.box(16, 0.12, 13, 0xe5dfd0, 0, -0.03, 0);
    this.box(2.2, 0.025, 5.1, 0xbdbda9, 0, -0.05, 8.5);
    for (const [x, z, scale] of [
      [-10, -7, 1],
      [-10, 5, 0.82],
      [10, 7, 1.1],
      [10, -6, 0.9],
      [-7, 9, 0.75],
    ]) {
      this.cylinder(0.12 * scale, 0.18 * scale, 1.2 * scale, 0x8c7655, x, 0.55 * scale, z);
      this.sphere(0.72 * scale, 0x7ca67a, x, 1.4 * scale, z);
      this.sphere(0.51 * scale, 0x92ba85, x - 0.3 * scale, 1.6 * scale, z + 0.12 * scale);
    }
    this.box(1.5, 0.24, 0.8, 0x899b7c, -8, 0.08, 1.8);
    this.box(0.95, 0.18, 0.6, 0x9db58c, 8, 0.05, -2.1);
  }

  makeHouse() {
    this.tag(
      this.box(12, 0.22, 9, 0xd5cbb7, 0, 0.1, 0),
      '住宅主体',
      '约 12 × 9 米的示意户型，包含主要生活空间和设备系统。',
    );
    const floors = [
      { name: '卧室', x: -3.55, z: -2.15, w: 4.65, d: 4.35, color: 0xdccfbb },
      { name: '客厅', x: -1.8, z: 2.25, w: 8.15, d: 4.25, color: 0xd7d1bd },
      { name: '厨房', x: 3.85, z: -2.15, w: 4.0, d: 4.35, color: 0xd9ddd3 },
      { name: '卫生间', x: 3.85, z: 2.25, w: 4.0, d: 4.25, color: 0xcbdad8 },
    ];
    for (const room of floors)
      this.tag(
        this.box(room.w, 0.045, room.d, room.color, room.x, 0.235, room.z),
        room.name,
        `${room.name}的地面与家具布置。点击设施可查看具体用途。`,
      );
    this.wall(12, 0.16, 0, -4.5, 1.7);
    this.wall(4.8, 0.16, -3.6, 4.5, 0.74);
    this.wall(4.8, 0.16, 3.6, 4.5, 0.74);
    this.wall(0.16, 9, -6, 0, 1.35);
    this.wall(0.16, 9, 6, 0, 1.35);
    this.wall(5, 0.14, -3.5, 0.1, 0.92);
    this.wall(4.1, 0.14, 3.95, 0.1, 0.92);
    this.wall(0.14, 4.0, 1.85, -2.45, 0.92);
    this.wall(0.14, 3.2, 1.85, 2.9, 0.92);
    this.tag(
      this.box(1.5, 1.25, 0.06, 0x86b2b7, -3.7, 1.42, -4.42, {
        transparent: true,
        opacity: 0.62,
        metalness: 0.1,
      }),
      '卧室窗户',
      '自然采光入口；改变时间可观察光照方向。',
    );
    this.kitchenWindow = this.tag(
      this.box(1.6, 1.25, 0.06, 0x86b2b7, 3.8, 1.42, -4.42, { transparent: true, opacity: 0.62 }),
      '厨房窗户',
      '燃气报警联动时会自动开启通风。',
      () => (this.gasActive ? '联动开启' : '正常'),
    );
    this.livingWindow = this.tag(
      this.box(1.6, 0.82, 0.06, 0x86b2b7, -3.6, 0.96, 4.43, { transparent: true, opacity: 0.62 }),
      '客厅窗户',
      '自然采光与通风入口。',
      () => (this.airflowOpen ? '开启通风' : '关闭'),
    );
    this.roof = new THREE.Group();
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(12.5, 0.21, 9.5),
      this.mat(0x596b60, { transparent: true, opacity: 0.84, metalness: 0.08 }),
    );
    roof.position.y = 2.72;
    roof.castShadow = false;
    this.roof.add(roof);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(12.7, 0.08, 9.7), this.mat(0xb6c3b5));
    rim.position.y = 2.63;
    this.roof.add(rim);
    this.scene.add(this.roof);
    this.tag(this.box(1.28, 0.08, 0.55, 0x8b7155, 0, 0.33, 4.66), '入户门槛', '住宅主要出入口。');
  }

  makeFurniture() {
    // Living room: sofa, table, shelf, dining table, chairs, floor lamp.
    this.tag(
      this.box(2.5, 0.44, 1.0, C.sofa, -3.3, 0.5, 2.1),
      '客厅沙发',
      '家庭休闲区域，围绕茶几布置。',
    );
    this.box(2.5, 0.62, 0.18, C.sofa, -3.3, 0.88, 1.6);
    this.box(0.22, 0.55, 1, C.sofa, -4.55, 0.76, 2.1);
    this.box(0.22, 0.55, 1, C.sofa, -2.05, 0.76, 2.1);
    this.tag(
      this.box(1.25, 0.12, 0.68, C.wood, -3.25, 0.59, 3.38),
      '茶几',
      '与沙发形成日常活动空间。',
    );
    for (const x of [-3.75, -2.75]) this.box(0.09, 0.46, 0.09, C.darkWood, x, 0.34, 3.38);
    this.tag(this.box(0.26, 1.3, 1.5, 0x739385, -5.25, 0.92, 3.2), '收纳柜', '客厅收纳设施。');
    this.tag(
      this.box(1.8, 0.11, 0.82, C.wood, 0.2, 0.74, 2.55),
      '餐桌',
      '靠近厨房布置，方便家庭用餐。',
    );
    for (const x of [-0.46, 0.86])
      for (const z of [2.18, 2.92]) this.box(0.1, 0.68, 0.1, C.darkWood, x, 0.39, z);
    this.cylinder(0.16, 0.17, 1.15, 0x677865, -0.55, 0.68, 3.72);
    this.sphere(0.27, 0xf5e7bb, -0.55, 1.32, 3.72, { emissive: 0x6d5824, emissiveIntensity: 0.3 });

    // Bedroom.
    this.tag(
      this.box(2.35, 0.32, 1.75, C.white, -3.95, 0.47, -2.1),
      '双人床',
      '卧室家具展示，留有通行空间。',
    );
    this.box(2.45, 0.68, 0.18, C.darkWood, -3.95, 0.73, -3.05);
    for (const x of [-4.48, -3.45]) this.box(0.68, 0.08, 0.48, 0xe8e4d7, x, 0.68, -2.53);
    this.box(0.75, 0.9, 0.45, C.wood, -1.68, 0.7, -3.48);
    this.tag(
      this.box(0.5, 0.63, 0.5, 0x9baf9b, -5.3, 0.55, -3.65),
      '床头柜',
      '可放置夜间照明及随身物品。',
    );

    // Kitchen.
    this.tag(
      this.box(3.35, 0.78, 0.7, 0x9cae9f, 3.87, 0.64, -3.87),
      '厨房操作台',
      '燃气泄漏演示区域，包含灶台与燃气阀。',
    );
    this.box(3.35, 0.08, 0.78, 0xe7e7db, 3.87, 1.07, -3.87);
    for (const x of [3.35, 4.2]) {
      this.cylinder(0.21, 0.21, 0.03, 0x4a5551, x, 1.13, -3.83);
      this.cylinder(0.12, 0.12, 0.02, 0x242c29, x, 1.16, -3.83);
    }
    this.tag(this.box(0.84, 1.73, 0.75, 0xe9efea, 5.25, 1.04, -1.26), '冰箱', '厨房冷藏设备。');
    this.box(0.96, 0.06, 0.84, 0xb1bcb1, 5.25, 1.94, -1.26);
    this.tag(
      this.box(0.77, 0.84, 0.71, 0xa7b5aa, 2.38, 0.67, -1.3),
      '洗碗柜',
      '厨房收纳与清洁设备。',
    );

    // Bathroom and exterior greenery.
    this.tag(
      this.box(1.25, 0.3, 0.7, C.white, 4.55, 0.42, 3.43),
      '浴缸',
      '卫生间设备，保持充足通行空间。',
    );
    this.tag(
      this.cylinder(0.38, 0.35, 0.54, C.white, 2.86, 0.48, 3.25),
      '坐便器',
      '卫生间基本设施。',
    );
    this.tag(this.box(0.9, 0.14, 0.52, C.white, 3.55, 0.77, 0.74), '洗手台', '日常清洁设施。');
    this.cylinder(0.11, 0.12, 0.5, 0x8eae80, -7.5, 0.15, -1.7);
    this.sphere(0.37, 0x70996e, -7.5, 0.56, -1.7);
    this.cylinder(0.11, 0.12, 0.5, 0x8eae80, 7.5, 0.15, 3.7);
    this.sphere(0.37, 0x70996e, 7.5, 0.56, 3.7);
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
    person.position.set(1.05, 0.23, 3.68);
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
      this.cylinder(0.17, 0.17, 0.14, 0x4c9c63, 2.5, 1.05, -3.88),
      '燃气阀门',
      '检测到燃气泄漏后自动关闭。',
      () => (this.gasActive ? '已自动关闭' : '正常开启'),
    );
    this.valve.rotation.z = Math.PI / 2;
    this.alarm = this.tag(
      this.sphere(0.18, 0xd0e4d0, 4.7, 1.48, -3.97, {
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
    this.livingLight.position.set(-2, 2.15, 2.1);
    this.scene.add(this.livingLight);
    this.bedroomLight = new THREE.PointLight(0xffebc4, 0, 5, 2);
    this.bedroomLight.position.set(-3.9, 2.15, -1.8);
    this.scene.add(this.bedroomLight);
    this.lightFixtures = [
      this.tag(
        this.sphere(0.16, 0xf9ecd1, -2, 2.05, 2.1, { emissive: 0xe8b958, emissiveIntensity: 0.5 }),
        '客厅智能灯',
        '随生活场景模式改变亮度。',
        () => (this.smartMode === 'away' ? '关闭' : '开启'),
      ),
      this.tag(
        this.sphere(0.14, 0xf9ecd1, -3.9, 2.05, -1.8, {
          emissive: 0xe8b958,
          emissiveIntensity: 0.5,
        }),
        '卧室智能灯',
        '随生活场景模式改变亮度。',
        () => (this.smartMode === 'away' ? '关闭' : '开启'),
      ),
    ];
    this.curtain = this.tag(
      this.box(1.62, 1.18, 0.09, 0xc7a98b, -3.7, 1.45, -4.24),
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
      new THREE.Vector3(-3.5, 1.15, 4.8),
      new THREE.Vector3(-3.0, 1.3, 2.8),
      new THREE.Vector3(-0.8, 1.35, 1.5),
      new THREE.Vector3(2.0, 1.3, 0.65),
      new THREE.Vector3(3.8, 1.35, -4.7),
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
        child.material = this.mat(C.darkWood);
        child.castShadow = true;
        child.receiveShadow = true;
      });
      chair.position.set(0.55, 0.24, 3.6);
      chair.scale.setScalar(0.8);
      this.scene.add(chair);
      this.tag(chair, '餐椅（OBJ 模型）', '从 OBJ 文件导入的独立家具模型。');
    } catch (error) {
      console.warn('OBJ 椅子加载失败：', error);
    }
  }

  setRoofVisible(visible) {
    this.roof.visible = visible;
    this.roofVisible = visible;
  }
  setSunHour(hour) {
    this.hour = hour;
    const t = Math.max(0, Math.min(1, (hour - 6) / 12));
    const elevation = Math.max(0.15, Math.sin(t * Math.PI));
    this.sun.position.set((t - 0.5) * 24, 4 + elevation * 14, 8 - elevation * 10);
    this.sun.intensity = 0.55 + elevation * 2.3;
    this.ambient.intensity = 0.9 + elevation * 0.9;
  }
  setGasLeak(active) {
    this.gasActive = active;
    this.gasCloud.visible = active;
    this.alarm.material.color.setHex(active ? C.red : 0xd0e4d0);
    this.alarm.material.emissive.setHex(active ? 0xff2f17 : 0x134c1e);
    this.alarm.material.emissiveIntensity = active ? 1.25 : 0.25;
    this.valve.material.color.setHex(active ? C.red : 0x4c9c63);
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
    this.curtain.position.x = curtainClosed ? -3.7 : -4.22;
    for (const [index, fixture] of this.lightFixtures.entries())
      fixture.material.emissiveIntensity = (index === 0 ? living : bedroom) * 0.75;
  }
  focus(feature) {
    const views = {
      overview: [
        [15, 13, 17],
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
    const [position, target] = views[feature] ?? views.overview;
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
