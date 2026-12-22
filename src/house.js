import { addDoor } from './doors.js';
import { rooms } from './climate.js';
import { FLOOR, walnut, charcoal, ivory } from './modelKit.js';

export const GROUND_HEIGHT = 2.7;

export function buildHouse(house, kit) {
  const { group, item, box, oak, plaster, glass } = kit;
  const shell = item(
    '住宅主体',
    '两层住宅，一楼净高 2.7 米，二楼净高 3.2 米。入口通往客餐厅，两侧分别连接卧室和厨卫空间。',
    0,
    0,
  );
  const top = GROUND_HEIGHT;
  const upperWalls = (house.upperWalls = item(
    '一楼墙体与门廊',
    '外墙、门廊和室内隔墙的上半部。',
    0,
    0,
  ));
  box(shell, 0xb5a48d, 12.16, FLOOR - 0.08, 9.16, 0, -(FLOOR + 0.02) / 2, 0);
  // Adjacent floor slabs meet at the partition centre lines.
  for (const [name, left, right, back, front, kind] of rooms) {
    const w = right - left,
      d = front - back;
    const floor = item(name, name + '的地面与家具布置。', (left + right) / 2, (back + front) / 2);
    box(
      floor,
      kind === 'floor'
        ? kit.floorboards
        : house.mat(0xffffff, { map: house.surface(kind, w / 1.5, d / 1.5), roughness: 0.44 }),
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
    wall(upperWalls, a, b, h, top - h, z);
  }
  function windowUnit(x, z, w, sill, head, name, outward = 0) {
    const h = head - sill;
    const frame = group(x, sill, z, shell);
    for (const sign of [-1, 1]) {
      box(frame, charcoal, 0.055, h, 0.115, (sign * (w - 0.055)) / 2, h / 2, 0);
      box(frame, charcoal, w - 0.11, 0.055, 0.115, 0, sign < 0 ? 0.0275 : h - 0.0275, 0);
    }
    box(frame, ivory, w + 0.1, 0.055, 0.26, 0, -0.0275, 0);
    // Pivot at the exterior edge so the hinge side clears the jamb throughout the swing.
    const depth = 0.045;
    const hingeZ = (outward * depth) / 2;
    const hinge = group(-w / 2 + 0.06, 0.06, hingeZ, frame);
    const sash = group(0, 0, -hingeZ, hinge);
    const span = w - 0.12;
    for (const t of [0, 0.5, 1])
      box(sash, charcoal, 0.032, h - 0.12, depth, 0.016 + t * (span - 0.032), (h - 0.12) / 2, 0);
    for (const y of [0.016, h - 0.136]) box(sash, charcoal, span, 0.032, depth, span / 2, y, 0);
    box(sash, glass, span - 0.05, h - 0.18, 0.015, span / 2, (h - 0.12) / 2, 0);
    house.tag(frame, name, outward ? '外开窗，参与住宅自然通风。' : '固定采光窗。', () =>
      outward ? house.windowStatus : '',
    );
    return hinge;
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
  house.kitchenWindow = windowUnit(3.8, -4.5, 1.9, 1.02, 2.3, '厨房窗户', -1);
  cut(-6.08, -0.68, 4.5, 0.6);
  cut(0.68, 3.2, 4.5, 0.6);
  cut(4.9, 6.08, 4.5, 0.6);
  // Match the bathroom opening to its smaller privacy window.
  const bathLeft = 4.08 - 1.05 / 2,
    bathRight = 4.08 + 1.05 / 2;
  cut(3.2, bathLeft, 4.5, 0.6);
  cut(bathRight, 4.9, 4.5, 0.6);
  wall(shell, bathLeft, bathRight, 0, 0.6, 4.5);
  wall(upperWalls, bathLeft, bathRight, 0.6, 1.02, 4.5);
  wall(upperWalls, bathLeft, bathRight, 2.18, top - 2.18, 4.5);
  const highWindow = windowUnit(4.08, 4.5, 1.05, 1.62, 2.18, '卫生间小窗');
  upperWalls.add(highWindow.parent);

  const windowZ = 2.46;
  const width = 2.5;
  house.livingWindow = windowUnit(-6, windowZ, width, 0.6, 2.22, '客厅窗户', 1);
  house.livingWindow.parent.rotation.y = -Math.PI / 2;
  box(shell, plaster, 0.16, 0.6, width, -6, 0.3, windowZ);
  box(upperWalls, plaster, 0.16, top - 2.22, width, -6, (top + 2.22) / 2, windowZ);
  for (const [x, back, front, h] of [
    [-6, -4.42, windowZ - width / 2, 1.45],
    [-6, windowZ + width / 2, 4.42, 1.45],
    [6, -4.42, 4.42, 0.68],
  ]) {
    const z = (back + front) / 2;
    box(shell, plaster, 0.16, h, front - back, x, h / 2, z);
    box(upperWalls, plaster, 0.16, top - h, front - back, x, (top + h) / 2, z);
  }
  for (const x of [-6, 6]) {
    for (const z of [-4.34, 4.34])
      box(upperWalls, walnut, 0.08, top, 0.25, x + Math.sign(x) * 0.12, top / 2, z);
  }
  // Keep the kitchen passage open. Both internal leaves swing clear of furniture.
  for (const [x, back, front, h] of [
    [-1.3, -4.42, -1.15, 1.05],
    [1.8, -4.42, -1.15, 0.95],
    [1.8, 1.18, 4.42, 0.82],
  ]) {
    box(shell, plaster, 0.12, h, front - back, x, h / 2, (back + front) / 2);
    box(upperWalls, plaster, 0.12, top - h, front - back, x, (h + top) / 2, (back + front) / 2);
    const z = front < 0 ? -0.6 : 0.62;
    const frame = x < 0 || z > 0 ? shell : upperWalls;
    const backEdge = front < 0 ? front : 0.06;
    const frontEdge = front < 0 ? -0.06 : back;
    box(upperWalls, plaster, 0.12, 0.54, frontEdge - backEdge, x, 2.43, (backEdge + frontEdge) / 2);
    const left = z - 0.495,
      right = z + 0.495;
    box(frame, walnut, 0.16, 2.16, left - backEdge, x, 1.08, (left + backEdge) / 2);
    box(frame, walnut, 0.16, 2.16, frontEdge - right, x, 1.08, (frontEdge + right) / 2);
    box(frame, walnut, 0.16, 0.024, right - left, x, 2.148, z);
    if (x < 0) addDoor(house, kit, '卧室门', x - 0.023, z + 0.475, Math.PI / 2, 1);
    if (z > 0) addDoor(house, kit, '卫生间门', x - 0.023, z - 0.487, -Math.PI / 2, -1);
  }
  for (const [a, b, h] of [
    [-5.92, -1.24, 0.85],
    [1.74, 5.92, 1.62],
  ]) {
    wall(shell, a, b, 0, h, 0, 0.12);
    wall(upperWalls, a, b, h, top - h, 0, 0.12);
  }
  const entry = group(0, 0, 4.5, upperWalls);
  wall(upperWalls, -0.68, 0.68, 2.3, 0.4, 4.5);
  for (const x of [-0.635, 0.635]) box(shell, charcoal, 0.09, 2.282, 0.22, x, 1.159, 4.5);
  box(shell, charcoal, 1.18, 0.008, 0.22, 0, 2.296, 4.5);
  addDoor(house, kit, '入户门', 0.582, 4.545, Math.PI, -1, true);
  box(entry, charcoal, 2.55, 0.11, 1.23, 0, 2.44, 0.68);
  box(entry, oak, 2.43, 0.035, 1.12, 0, 2.368, 0.68);
  box(shell, 0xb8ac98, 2.4, 0.115, 1.24, 0, -0.1725, 5.2);
  box(shell, 0xddd3be, 2.1, 0.115, 0.82, 0, -0.0575, 4.99);
  box(shell, walnut, 1.36, 0.018, 0.16, 0, 0.009, 4.5);

  // The triptych and the entrance trim disappear with the upper walls in cutaway mode.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 12; i++)
      box(upperWalls, oak, 0.061, 2.67, 0.055, sign * (0.74 + i * 0.086), 1.35, 4.608);
    box(upperWalls, walnut, 4.27, 0.13, 0.036, sign * 3.87, 0.08, 4.6);
  }
  for (const [index, x] of [-4.1, -3.28, -2.46].entries()) {
    const art = group(x, 1.73, 0.085, upperWalls);
    box(art, walnut, 0.71, 0.91, 0.05, 0, 0, 0);
    box(art, ivory, 0.657, 0.86, 0.012, 0, 0, 0.03);
    const tones = [0x73978b, 0xcc754c, 0xc79d5c];
    kit.round(art, tones[index], 0.162, 0.012, -0.06, 0.151, 0.041).rotation.x = Math.PI / 2;
    kit.oval(art, tones[(index + 1) % 3], 0.228, 0.1, 0.01, 0.02, -0.154, 0.04).rotation.z = 0.36;
    kit.oval(art, 0x364e47, 0.171, 0.05, 0.01, -0.072, -0.235, 0.048).rotation.z = -0.2;
  }
  // Stop the baseboards at the openings. The ceiling lining is inside the walls.
  const trim = 0xb69a7e;
  for (const side of [-1, 1]) {
    box(shell, trim, 0.022, 0.095, 8.84, side * 5.909, 0.0475, 0);
    box(shell, trim, 5.21, 0.095, 0.022, side * 3.305, 0.0475, 4.409);
    box(shell, trim, 4.54, 0.095, 0.022, -3.63, 0.0475, side * 0.071);
    box(shell, trim, 4.04, 0.095, 0.022, 3.88, 0.0475, side * 0.071);
  }
  box(shell, trim, 11.8, 0.095, 0.022, 0, 0.0475, -4.409);
}
