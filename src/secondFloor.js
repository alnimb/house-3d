import { upperDevices } from './upperDevices.js';
import * as THREE from 'three';
import { FLOOR, charcoal, walnut, ivory } from './modelKit.js';
import { stair, FLOOR_Y, SLAB, OUTER_X, OUTER_Z, WALL, CEILING_Y, balcony } from './layout.js';
import { furnishUpper } from './upperFurniture.js';
import { buildExterior } from './exterior.js';

function buildFlight(parent, kit) {
  const { item, box, oak, glass, plaster, floorboards } = kit;
  const { foot, top, count, z, half, tread, rise } = stair;
  const slab = item('二楼结构楼板', '楼板在客厅前墙旁留出贯通楼梯的开口。', 0, 0, parent);
  for (const [a, b, c, d] of [
    [-7, 7, -5.25, z - half],
    [-7, 7, z + half, 5.25],
    [-7, top, z - half, z + half],
    [foot, 7, z - half, z + half],
  ]) {
    const x = (a + b) / 2,
      center = (c + d) / 2;
    box(slab, plaster, b - a, SLAB - 0.025, d - c, x, -(SLAB + 0.025) / 2, center);
    box(slab, floorboards, b - a, 0.025, d - c, x, -0.0125, center);
  }
  const flight = item(
    '二楼楼梯',
    '从入户左手边沿扶手上楼，走到窗边平台后右转进入起居厅。',
    0,
    z,
    parent,
  );
  const bottom = FLOOR - FLOOR_Y;
  const run = foot - top;
  for (let i = 0; i < count; i++) {
    const x = foot - (i + 0.5) * tread;
    const h = (i + 1) * rise;
    box(flight, walnut, tread, h - 0.036, 2 * half, x, bottom + (h - 0.036) / 2, 0);
    box(flight, oak, tread, 0.036, 2 * half, x, bottom + h - 0.018, 0);
    box(
      flight,
      0xe4bf87,
      0.016,
      0.004,
      2 * half - 0.06,
      x + tread / 2 - 0.025,
      bottom + h + 0.002,
      0,
    );
    if (i % 3 === 0)
      for (const side of [-1, 1])
        box(flight, charcoal, 0.034, 0.9, 0.034, x, bottom + h + 0.45, side * (half - 0.04));
  }
  for (const side of [-1, 1]) {
    const mid = (top + foot) / 2;
    const rail = box(
      flight,
      walnut,
      Math.hypot(run, -bottom),
      0.06,
      0.065,
      mid,
      0.9 + (bottom + rise) / 2,
      side * (half - 0.04),
    );
    rail.rotation.z = -Math.atan2(rise, tread);
    // Guard the full slab edge, with the top landing open.
    for (let i = 0; i <= 4; i++)
      box(flight, charcoal, 0.035, 1.06, 0.035, top + (run * i) / 4, 0.53, side * (half + 0.015));
    box(flight, glass, run, 0.96, 0.018, mid, 0.52, side * (half + 0.015));
    box(flight, oak, run, 0.055, 0.065, mid, 1.06, side * (half + 0.015));
  }
  box(flight, glass, 0.02, 0.96, 2 * half, foot + 0.02, 0.52, 0);
  box(flight, oak, 0.065, 0.055, 2 * half + 0.06, foot + 0.02, 1.06, 0);
}

function buildWalls(house, kit, parent, glass) {
  const { item, box, plaster } = kit;
  const height = CEILING_Y - FLOOR_Y;
  const walls = item('二楼外墙', '二层净高 3.2 米，四面开窗。', 0, 0, parent);
  function facade(x, z, angle, halfWidth, openings) {
    const face = kit.group(x, 0, z, walls);
    face.rotation.y = angle;
    function wall(a, b, low, high) {
      if (b > a && high > low)
        box(face, plaster, b - a, high - low, WALL, (a + b) / 2, (low + high) / 2, 0);
    }
    let edge = -halfWidth;
    const head = height - 0.36;
    for (const [center, width, name, sill = 0.38] of openings) {
      const left = center - width / 2,
        right = center + width / 2;
      wall(edge, left, 0, height);
      wall(left, right, 0, sill);
      wall(left, right, head, height);
      edge = right;
      const h = head - sill;
      const frame = item(
        name,
        sill ? '二楼固定采光窗。' : '通过玻璃推拉门，从起居厅进入阳台。',
        center,
        0,
        face,
      );
      frame.position.y = sill;
      for (const sign of [-1, 1]) {
        box(frame, charcoal, 0.055, h, 0.105, (sign * (width - 0.055)) / 2, h / 2, 0);
        box(frame, charcoal, width - 0.11, 0.045, 0.105, 0, sign < 0 ? 0.0225 : h - 0.0225, 0);
      }
      if (sill) {
        if (width > 1.65) box(frame, charcoal, 0.043, h - 0.1, 0.08, 0, h / 2, 0);
        box(frame, charcoal, width - 0.1, 0.04, 0.08, 0, h - 0.5, 0);
        box(frame, glass, width - 0.11, h - 0.09, 0.018, 0, h / 2, 0);
        box(frame, ivory, width + 0.08, 0.05, 0.23, 0, -0.025, 0.024);
      }
    }
    wall(edge, halfWidth, 0, height);
  }
  facade(0, OUTER_Z, 0, OUTER_X + WALL / 2, [
    [-4.72, 2.88, '二楼楼梯间窗户'],
    [-2.25, 1.66, '二楼起居厅西窗'],
    [balcony.door, balcony.width, '二楼阳台入口', 0],
    [2.05, 2.86, '二楼起居厅东窗'],
    [5.1, 1.44, '二楼卫生间小窗', 1.62],
  ]);
  // Local X points west on the rear elevation.
  facade(0, -OUTER_Z, Math.PI, OUTER_X + WALL / 2, [
    [-4.06, 3.25, '二楼书房后窗', 0.93],
    [-1.56, 1.05, '二楼书房高窗', 1.55],
    [1.72, 1.54, '二楼主卧东窗', 1.12],
    [5.46, 1.55, '二楼主卧西窗', 1.12],
  ]);
  facade(-OUTER_X, 0, -Math.PI / 2, OUTER_Z - WALL / 2, [
    [-2.35, 2.28, '二楼主卧侧窗'],
    [2.3, 2.62, '二楼起居厅侧窗'],
  ]);
  facade(OUTER_X, 0, Math.PI / 2, OUTER_Z - WALL / 2, [[2.65, 2.35, '二楼书房侧窗', 0.9]]);
  const partitions = item('二楼隔墙', '主卧、书房与卫生间各有独立入口。', 0, 0, parent);
  box(house.roof, plaster, 13.14, 0.018, 9.94, 0, height - 0.009, 0);
  const cap = kit.group(0, 0, 0, house.roof);
  function partition(x, z, w, d) {
    box(cap, plaster, w, height - 2.4, d, x, (height + 2.4) / 2, z);
    const part = box(partitions, plaster, w, 2.4, d, x, 1.2, z);
    house.walk.addUpperObstacle(part);
    box(partitions, 0xbb9771, w + 0.02, 0.09, d + 0.02, x, 0.045, z);
  }
  partition(0.7, -2.45, WALL, 5.04);
  for (const [a, b] of [
    [-6.57, -0.72],
    [0.52, 2.04],
    [3.32, 6.57],
  ])
    partition((a + b) / 2, 0.1, b - a, WALL);
  for (const [a, b] of [
    [0.18, 1.4],
    [2.56, 4.97],
  ])
    partition(3.92, (a + b) / 2, WALL, b - a);
  for (const [x, w] of [
    [-0.1, 1.24],
    [2.68, 1.28],
  ])
    box(cap, plaster, w, height - 2.4, WALL, x, (height + 2.4) / 2, 0.1);
  box(cap, plaster, WALL, height - 2.4, 1.16, 3.92, (height + 2.4) / 2, 1.98);
  for (const x of [-0.1, 2.68]) box(partitions, kit.oak, 1.26, 0.16, 0.18, x, 2.32, 0.1);
  box(partitions, kit.oak, 0.18, 0.16, 1.16, 3.92, 2.32, 1.98);
}

export function buildSecondFloor(house, kit) {
  const parent = kit.group(0, FLOOR_Y, 0, house.scene);
  parent.name = 'second-floor';
  house.roof = kit.item('屋顶与外立面', '浅色女儿墙、挑檐、排水系统与屋顶光伏板。', 0, 0, parent);
  house.roof.name = 'second-floor-roof';
  const glazing = house.mat(0xa8d4dd, {
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    roughness: 0.14,
  });
  // Retain clear views through the centre of the pane, with a cool sky sheen at glancing angles.
  glazing.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float edge=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
      float sky=clamp(dot(normalize(vViewPosition),normal),0.,1.);
      outgoingLight+=vec3(.08,.15,.22)*(.65+edge)*(.18+ambientLightColor.b+sky*.36);
      diffuseColor.a+=edge*.45;
      #include <opaque_fragment>`,
    );
  };
  house.upperGlass = glazing;
  house.upperLamp = house.mat(0xffecd3, { emissive: 0xffba65 });
  buildFlight(parent, kit);
  buildWalls(house, kit, parent, glazing);
  furnishUpper(house, kit, parent);
  buildExterior(house, kit, parent, glazing);
  upperDevices(house, kit, parent);
  kit.finish(parent);
  house.secondFloorLight = new THREE.PointLight(0xffce91, 0, 7.8, 2);
  house.secondFloorLight.position.set(-0.6, CEILING_Y - 0.52, 1.88);
  house.scene.add(house.secondFloorLight);
  return parent;
}
