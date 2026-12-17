import * as THREE from 'three';
import { walnut } from './modelKit.js';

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
  house.cylinder(0.03, 0.03, 0.13, walnut, 2.5, 1.225, -4.17);
  house.alarm = house.tag(
    house.sphere(0.18, 0xd0e4d0, 5.05, 1.7, -4.25, {
      emissive: 0x134c1e,
      emissiveIntensity: 0.25,
    }),
    '燃气报警器',
    '监测厨房燃气状态。',
    () => (house.gasActive ? '报警中' : '正常'),
  );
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
  house.curtain = house.tag(
    house.box(2.02, 1.57, 0.08, 0xb57951, -3.7, 1.83, -4.29),
    '智能窗帘',
    '回家、离家和观影模式会改变其开合。',
    () => (house.curtainClosed ? '关闭' : '开启'),
  );
}

function createSolarSystem(house) {
  // A small covered exterior area holds solar panels and is visible with the roof hidden.
  house.box(3.8, 0.13, 2.0, 0x899988, 3.4, 2.29, -6.18);
  for (const x of [1.7, 5.1])
    for (const z of [-6.96, -5.36]) house.cylinder(0.075, 0.075, 2.15, 0x859485, x, 1.07, z, 8);
  house.panels = [];
  for (const x of [2.5, 3.55, 4.6]) {
    const panel = house.tag(
      house.box(0.93, 0.055, 1.65, 0x274a61, x, 2.4, -6.18, { metalness: 0.38, roughness: 0.3 }),
      '屋顶光伏板',
      '太阳能发电设施；发电量随时间和天气变化。',
      () => `${house.energyPower.toFixed(1)} kW`,
    );
    panel.rotation.x = -0.15;
    house.panels.push(panel);
    house.box(0.015, 0.065, 1.6, 0x7ca7b4, x, 2.44, -6.18, {
      emissive: 0x173d58,
      emissiveIntensity: 0.3,
    });
  }
  house.inverter = house.tag(
    house.box(0.45, 0.73, 0.2, 0xf2eee2, 5.25, 1.35, -6.89),
    '光伏逆变器',
    '将光伏电能转换供家庭使用。',
    () => (house.energyPower > 0 ? '运行中' : '待机'),
  );
  house.box(0.24, 0.08, 0.36, 0x5daf86, 5.25, 1.55, -6.76, {
    emissive: 0x176443,
    emissiveIntensity: 0.3,
  });
}
