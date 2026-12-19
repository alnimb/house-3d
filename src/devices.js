import * as THREE from 'three';
import { slopeTop, walnut } from './modelKit.js';
import { groundHeightAt } from './environment.js';

export function buildDevices(house) {
  createGasDevices(house);
  createSmartLights(house);
  createCurtains(house);
  createSolarSystem(house);
}

function createGasDevices(house) {
  house.valve = house.tag(
    house.cylinder(0.105, 0.105, 0.14, 0x4c9c63, 2.5, 1.39, -4.17),
    '燃气阀门',
    '检测到燃气泄漏后自动关闭。',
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
}

function createSolarSystem(house) {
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
