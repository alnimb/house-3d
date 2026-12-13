import * as THREE from 'three';
import { FLOOR, walnut, charcoal, brass, ivory } from './modelKit.js';

export function buildHouse(house, kit) {
  const { group, item, box, oak, plaster, glass } = kit;
  const shell = item(
    '住宅主体',
    '12 × 9 米单层住宅，室内净高 2.7 米。入口通往客餐厅，两侧分别连接卧室和厨卫空间。',
    0,
    0,
  );
  const top = 2.7;
  const roof = (house.roof = item(
    '屋顶与外立面',
    '深色金属屋面与挑檐，隐藏屋顶可查看各房间的内部布置。',
    0,
    0,
  ));
  box(shell, 0xb5a48d, 12.16, FLOOR - 0.08, 9.16, 0, -(FLOOR + 0.02) / 2, 0);
  // Adjacent floor slabs meet at the partition centre lines.
  for (const [name, left, right, back, front, kind] of [
    ['卧室', -6, -1.3, -4.5, 0, 'floor'],
    ['餐厅', -1.3, 1.8, -4.5, 0, 'floor'],
    ['客厅', -6, 1.8, 0, 4.5, 'floor'],
    ['厨房', 1.8, 6, -4.5, 0, 'tile'],
    ['卫生间', 1.8, 6, 0, 4.5, 'tile'],
  ]) {
    const w = right - left,
      d = front - back;
    const floor = item(name, name + '的地面与家具布置。', (left + right) / 2, (back + front) / 2);
    box(
      floor,
      house.mat(0xffffff, { map: house.surface(kind, w / 1.5, d / 1.5) }),
      w,
      0.05,
      d,
      0,
      -0.025,
      0,
    );
  }
  function wall(parent, a, b, bottom, height, z, depth = 0.16) {
    box(parent, plaster, b - a, height, depth, (a + b) / 2, bottom + height / 2, z);
  }
  function cut(a, b, z, h) {
    wall(shell, a, b, 0, h, z);
    wall(roof, a, b, h, top - h, z);
  }
  function windowUnit(x, z, w, sill, head, name, opens = false) {
    const h = head - sill;
    const frame = group(x, sill, z, shell);
    for (const sign of [-1, 1]) {
      box(frame, charcoal, 0.055, h, 0.115, (sign * (w - 0.055)) / 2, h / 2, 0);
      box(frame, charcoal, w - 0.11, 0.055, 0.115, 0, sign < 0 ? 0.0275 : h - 0.0275, 0);
    }
    box(frame, ivory, w + 0.1, 0.055, 0.26, 0, -0.0275, 0);
    const sash = group(-w / 2 + 0.06, 0.06, 0, frame);
    const span = w - 0.12;
    for (const t of [0, 0.5, 1])
      box(sash, charcoal, 0.032, h - 0.12, 0.045, 0.016 + t * (span - 0.032), (h - 0.12) / 2, 0);
    for (const y of [0.016, h - 0.136]) box(sash, charcoal, span, 0.032, 0.045, span / 2, y, 0);
    box(sash, glass, span - 0.05, h - 0.18, 0.015, span / 2, (h - 0.12) / 2, 0);
    house.tag(frame, name, opens ? '外开窗，参与住宅自然通风。' : '固定采光窗。', () =>
      opens ? (house.gasActive ? '联动开启' : house.airflowOpen ? '开启' : '关闭') : '',
    );
    return sash;
  }
  // Rear elevation stays full height to show the window openings and curtain.
  for (const [left, right] of [
    [-6.08, -4.65],
    [-2.75, 2.85],
    [4.75, 6.08],
  ])
    wall(shell, left, right, 0, top, -4.5);
  for (const [x, sill] of [
    [-3.7, 0.82],
    [3.8, 1.02],
  ]) {
    wall(shell, x - 0.95, x + 0.95, 0, sill, -4.5);
    wall(shell, x - 0.95, x + 0.95, 2.3, 0.4, -4.5);
  }
  windowUnit(-3.7, -4.5, 1.9, 0.82, 2.3, '卧室窗户');
  house.kitchenWindow = windowUnit(3.8, -4.5, 1.9, 1.02, 2.3, '厨房窗户', true);
  cut(-6.08, -0.68, 4.5, 0.6);
  cut(0.68, 3.2, 4.5, 0.6);
  cut(4.9, 6.08, 4.5, 0.6);
  wall(shell, 3.2, 4.9, 0, 0.6, 4.5);
  wall(roof, 3.2, 4.9, 0.6, 1.05, 4.5);
  wall(roof, 3.2, 4.9, 2.3, 0.4, 4.5);
  const highWindow = windowUnit(4.05, 4.5, 1.7, 1.65, 2.3, '卫浴高窗');
  roof.add(highWindow.parent);

  const windowZ = 2.46;
  const width = 2.5;
  house.livingWindow = windowUnit(-6, windowZ, width, 0.6, 2.22, '客厅窗户', true);
  house.livingWindow.parent.rotation.y = -Math.PI / 2;
  box(shell, plaster, 0.16, 0.6, width, -6, 0.3, windowZ);
  box(roof, plaster, 0.16, top - 2.22, width, -6, (top + 2.22) / 2, windowZ);
  for (const [x, back, front, h] of [
    [-6, -4.42, windowZ - width / 2, 1.45],
    [-6, windowZ + width / 2, 4.42, 1.45],
    [6, -4.42, 4.42, 0.68],
  ]) {
    const z = (back + front) / 2;
    box(shell, plaster, 0.16, h, front - back, x, h / 2, z);
    box(roof, plaster, 0.16, top - h, front - back, x, (top + h) / 2, z);
  }
  for (const x of [-6, 6]) {
    for (const z of [-4.34, 4.34])
      box(roof, walnut, 0.08, top, 0.25, x + Math.sign(x) * 0.12, top / 2, z);
  }
  // Interior partitions and flush doors. The cutaway reveals each clear passage.
  for (const [x, back, front, h] of [
    [-1.3, -4.42, -1.15, 1.05],
    [1.8, -4.42, -1.15, 0.95],
    [1.8, 1.18, 4.42, 0.82],
  ]) {
    box(shell, plaster, 0.12, h, front - back, x, h / 2, (back + front) / 2);
    box(roof, plaster, 0.12, top - h, front - back, x, (h + top) / 2, (back + front) / 2);
    const z = front < 0 ? -0.6 : 0.62;
    box(roof, plaster, 0.12, 0.54, front < 0 ? 1.1 : 1.12, x, 2.43, z);
    for (const side of [-1, 1]) box(roof, walnut, 0.16, 2.16, 0.05, x, 1.08, z + 0.52 * side);
    if (x < 0 || z > 0) {
      box(roof, oak, 0.046, 2.12, 0.98, x, 1.07, z);
      box(roof, brass, 0.15, 0.04, 0.14, x, 1, z + 0.35);
    }
  }
  for (const [a, b, h] of [
    [-5.92, -1.24, 0.85],
    [1.74, 5.92, 1.62],
  ]) {
    wall(shell, a, b, 0, h, 0, 0.12);
    wall(roof, a, b, h, top - h, 0, 0.12);
  }
  const entry = item('入户门', '木饰面入户门，门前设两级台阶与遮雨挑檐。', 0, 4.5, roof);
  wall(roof, -0.68, 0.68, 2.3, 0.4, 4.5);
  for (const x of [-0.635, 0.635]) box(entry, charcoal, 0.09, 2.3, 0.22, x, 1.15, 0);
  box(entry, oak, 1.18, 2.29, 0.09, 0, 1.145, 0);
  for (let i = 0; i < 7; i++)
    box(entry, walnut, 0.025, 2.29, 0.022, -0.54 + i * 0.065, 1.145, 0.055);
  box(entry, brass, 0.04, 0.58, 0.07, 0.43, 1.13, 0.08);
  box(entry, charcoal, 2.55, 0.11, 1.23, 0, 2.44, 0.68);
  box(entry, oak, 2.43, 0.035, 1.12, 0, 2.368, 0.68);
  box(shell, 0xb8ac98, 2.4, 0.115, 1.24, 0, -0.1725, 5.2);
  box(shell, 0xddd3be, 2.1, 0.115, 0.82, 0, -0.0575, 4.99);
  box(shell, walnut, 1.36, 0.018, 0.16, 0, 0.009, 4.5);

  box(roof, walnut, 12.75, 0.12, 9.92, 0, top + 0.06, 0);
  const pitch = Math.atan2(1.4, 4.96);
  const length = Math.hypot(1.4, 4.96);
  for (const sign of [-1, 1]) {
    const slope = group(0, top + 0.82, sign * 2.48, roof);
    slope.rotation.x = sign * pitch;
    box(slope, 0x3c5156, 12.85, 0.1, length, 0, 0, 0);
    for (let i = -13; i <= 13; i++) box(slope, 0x607479, 0.032, 0.035, length, i * 0.48, 0.065, 0);
  }
  box(roof, 0x263a40, 12.9, 0.115, 0.19, 0, top + 1.55, 0);
  const triangle = new THREE.Shape();
  triangle.moveTo(-4.96, 0);
  triangle.lineTo(4.96, 0);
  triangle.lineTo(0, 1.4);
  triangle.closePath();
  for (const x of [-6.08, 5.92]) {
    const end = new THREE.ExtrudeGeometry(triangle, { depth: 0.16, bevelEnabled: false });
    kit.shape(roof, end, plaster, x, top + 0.12, 0).rotation.y = Math.PI / 2;
  }
}
