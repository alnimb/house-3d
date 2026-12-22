import * as THREE from 'three';
import { slopeTop, walnut } from './modelKit.js';
import { groundHeightAt } from './environment.js';

export function buildDevices(house) {
  createBathroomVent(house);
  const vent = house.tag(
    house.box(1.12, 0.36, 0.23, 0xf4f6ee, 0.23, 2.48, -4.3),
    '过滤新风机',
    '监测厨房颗粒物与二氧化碳，自动引入过滤后的室外空气。',
    () => (house.freshDots?.visible ? '送风中' : '待机'),
  );
  vent.add(house.box(0.94, 0.075, 0.012, 0x285758, 0, -0.09, 0.12));
  house.fanLed = house.sphere(0.035, 0x689e91, 0.43, 0.07, 0.12);
  vent.add(house.fanLed);
  createGasDevices(house);
  createSmartLights(house);
  createCurtains(house);
  createSolarSystem(house);
}

function createBathroomVent(house) {
  const fan = new THREE.Group();
  fan.position.set(4.72, 2.37, 4.42);
  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.205, 0.065, 24),
    house.mat(0xf1eee2, { roughness: 0.5 }),
  );
  housing.rotation.x = Math.PI / 2;
  fan.add(housing);
  const grille = new THREE.Mesh(
    new THREE.CylinderGeometry(0.158, 0.158, 0.012, 24),
    house.mat(0x40575a, { roughness: 0.72 }),
  );
  grille.rotation.x = Math.PI / 2;
  grille.position.z = 0.038;
  fan.add(grille);
  const blades = new THREE.Group();
  blades.position.z = 0.052;
  for (let i = 0; i < 5; i++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.125, 0.012),
      house.mat(0xb8d1ce, { roughness: 0.65 }),
    );
    blade.position.y = 0.07;
    blade.rotation.z = (i * Math.PI * 2) / 5;
    blades.add(blade);
  }
  fan.add(blades);
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 10, 8),
    house.mat(0x4d9d82, { emissive: 0x134c38, emissiveIntensity: 0.35 }),
  );
  led.position.set(0.12, -0.13, 0.06);
  fan.add(led);
  house.scene.add(fan);
  house.bathVent = house.tag(
    fan,
    '卫生间排风扇',
    '小窗辅助自然通风，排风扇在开窗或湿度偏高时运行。',
    () => (house.bathVentActive ? '运行中' : '待机'),
  );
  house.bathVentFan = blades;
  house.bathVentLed = led;
}

function createGasDevices(house) {
  house.valve = house.tag(
    house.cylinder(0.105, 0.105, 0.14, 0x4c9c63, 2.5, 1.39, -4.17),
    '燃气阀门',
    '控制厨房供气，接到报警信号后自动关闭。',
    () => (house.gasActive ? '已自动关闭' : '正常开启'),
  );
  house.valve.rotation.z = Math.PI / 2;
  house.cylinder(0.03, 0.03, 0.125, walnut, 2.5, 1.2225, -4.17);
  // Flat housing against the inner face of the 16 cm rear wall.
  const wallZ = -4.5 + 0.08;
  const housing = house.cylinder(0.16, 0.16, 0.06, 0xf5f3e8, 5.05, 1.7, wallZ + 0.03);
  housing.rotation.x = Math.PI / 2;
  house.tag(housing, '燃气报警器', '监测厨房燃气状态。', () =>
    house.gasActive ? '报警中' : '正常',
  );
  house.alarm = house.cylinder(0.112, 0.125, 0.035, 0xd0e4d0, 0, 0.0475, 0);
  housing.add(house.alarm);
}

function createSmartLights(house) {
  house.kitchenLight = new THREE.PointLight(0xfff5cf, 0, 5, 2);
  house.kitchenLight.position.set(3.6, 2.15, -2.1);
  house.scene.add(house.kitchenLight);
  house.livingLight = new THREE.PointLight(0xffe8b2, 0, 7, 2);
  house.livingLight.position.set(-1.46, 1.78, 1.14);
  house.scene.add(house.livingLight);
  house.bedroomLight = new THREE.PointLight(0xffebc4, 0, 5, 2);
  house.bedroomLight.position.set(-5.12, 1.22, -3.56);
  house.scene.add(house.bedroomLight);
  house.cylinder(0.19, 0.21, 0.05, walnut, -1.46, 0.285, 1.14);
  house.cylinder(0.02, 0.02, 1.35, walnut, -1.46, 0.985, 1.14);
  house.lightFixtures = [
    house.tag(
      house.sphere(0.185, 0xf9ecd1, -1.46, 1.78, 1.14, {
        emissive: 0xe8b958,
        emissiveIntensity: 0.5,
      }),
      '客厅智能灯',
      '随生活场景模式改变亮度。',
      () => (house.smartMode === 'away' ? '关闭' : '开启'),
    ),
    house.tag(
      house.sphere(0.082, 0xf9ecd1, -5.12, 1.22, -3.56, {
        emissive: 0xe8b958,
        emissiveIntensity: 0.5,
      }),
      '卧室智能灯',
      '随生活场景模式改变亮度。',
      () => (house.smartMode === 'away' ? '关闭' : '开启'),
    ),
  ];
}

function createCurtains(house) {
  // Rail rests on two wall brackets. The left edge remains fixed as the curtain gathers.
  const rail = house.box(2.22, 0.05, 0.09, walnut, -3.7, 2.64, -4.29);
  for (const x of [-1.03, 1.03]) rail.add(house.box(0.055, 0.05, 0.085, walnut, x, 0, -0.0875));
  house.curtain = house.tag(
    house.box(2.02, 1.57, 0.08, 0xb57951, -3.7, 1.83, -4.29),
    '智能窗帘',
    '回家、离家和观影模式会改变其开合。',
    () => (house.curtainClosed ? '关闭' : '开启'),
  );
  // Pleats follow the same hinge-side gather as the original motorised panel.
  const panel = house.curtain;
  panel.geometry.dispose();
  panel.geometry = new THREE.BoxGeometry(2.02, 1.57, 0.018, 120, 4, 1);
  const points = panel.geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const phase = (points.getX(i) * Math.PI * 12) / 1.01;
    points.setZ(i, points.getZ(i) + 0.035 * Math.cos(phase));
  }
  panel.geometry.computeVertexNormals();
  panel.material.map = house.surface('weave', 4, 3);
  panel.material.roughness = 1;
}

function createSolarSystem(house) {
  const x = 6.38,
    z = -5.85;
  const battery = house.tag(
    house.box(1.1, 1.48, 0.65, 0xf6f6ec, x, groundHeightAt(x, z) + 0.74, z),
    '家庭储能电池',
    '优先储存光伏余电，发电不足时为家庭供电。容量 10 kWh。',
    () => (house.energy ? house.energy.mode + ' · ' + house.energy.percent + '%' : '待机'),
  );
  battery.rotation.y = -0.52;
  battery.add(house.box(1.14, 0.11, 0.69, 0x2a4741, 0, -0.68, 0));
  battery.add(house.box(1.14, 0.07, 0.69, 0x2a4741, 0, 0.72, 0));
  battery.add(house.box(0.86, 0.36, 0.035, 0x16362e, 0, 0.34, -0.337));
  house.cells = Array.from({ length: 10 }, (_, i) => {
    const cell = house.box(0.058, 0.22, 0.014, 0x38cfa0, 0.35 - i * 0.078, 0.34, -0.36);
    battery.add(cell);
    return cell;
  });
  for (let i = 0; i < 5; i++)
    battery.add(house.box(0.65, 0.023, 0.015, 0x62746f, 0, -0.18 - i * 0.06, -0.33));
  house.battery = battery;
  // A small covered exterior area holds solar panels and is visible with the roof hidden.
  const roofY = 2.29,
    roofThickness = 0.13,
    centerZ = -6.18;
  const roofBottom = roofY - roofThickness / 2;
  const roofTop = roofY + roofThickness / 2;
  house.box(3.8, roofThickness, 2.0, 0x899988, 3.4, roofY, centerZ);
  for (const x of [1.7, 5.1]) {
    for (const z of [-6.96, -5.36]) {
      const baseY = groundHeightAt(x, z);
      house.cylinder(0.075, 0.075, roofBottom - baseY, 0x859485, x, (baseY + roofBottom) / 2, z, 8);
    }
  }

  // Clear the roof by 5 cm at the lowest corner of each tilted panel.
  const tilt = -0.15,
    thickness = 0.055,
    length = 1.65;
  const panelY =
    roofTop + 0.05 + (length * Math.abs(Math.sin(tilt)) + thickness * Math.cos(tilt)) / 2;
  // Both rails sit flat on the roof and follow the underside of all three panels.
  const slope = -Math.tan(tilt);
  const undersideY = panelY - thickness / (2 * Math.cos(tilt));
  for (const dz of [-0.58, 0.58]) {
    const height = undersideY + dz * slope - roofTop;
    const rail = house.box(2.95, height, 0.08, 0x54686a, 3.55, roofTop + height / 2, centerZ + dz);
    slopeTop(rail, slope);
  }

  house.panels = [];
  for (const x of [2.5, 3.55, 4.6]) {
    const panel = house.tag(
      house.box(0.93, thickness, length, 0x274a61, x, panelY, centerZ, {
        metalness: 0.38,
        roughness: 0.3,
      }),
      '屋顶光伏板',
      '太阳能发电设施；发电量随时间和天气变化。',
      () => `${house.energyPower.toFixed(1)} kW`,
    );
    panel.rotation.x = tilt;
    house.panels.push(panel);
    const trimThickness = 0.008;
    const trim = house.box(
      0.015,
      trimThickness,
      1.6,
      0x7ca7b4,
      0,
      (thickness + trimThickness) / 2,
      0,
      {
        emissive: 0x173d58,
        emissiveIntensity: 0.3,
      },
    );
    panel.add(trim);
  }
  // Clamp the backplate to the forward face of the rear right post.
  const plateZ = -6.96 + 0.075 + 0.02;
  house.box(0.36, 0.64, 0.04, 0x54686a, 5.1, 1.35, plateZ);
  house.inverter = house.tag(
    house.box(0.45, 0.73, 0.2, 0xf2eee2, 5.1, 1.35, plateZ + 0.12),
    '光伏逆变器',
    '将光伏电能转换供家庭使用。',
    () => (house.energyPower > 0 ? '运行中' : '待机'),
  );
  house.inverter.add(
    house.box(0.24, 0.08, 0.012, 0x5daf86, 0, 0.2, 0.106, {
      emissive: 0x176443,
      emissiveIntensity: 0.3,
    }),
  );
}
