import * as THREE from 'three';
import { FLOOR, charcoal, walnut, ivory, brass } from './modelKit.js';
import { FLOOR_Y, CEILING_Y, balcony, OUTER_Z } from './layout.js';
import { furnitureDetails } from './furniture.js';

function terrace(house, kit, parent, glass) {
  const { box, round, oak, cloth } = kit;
  const { plant } = furnitureDetails(kit);
  const { left, right, front } = balcony;
  const width = right - left,
    mid = (left + right) / 2;
  const deck = kit.item('二楼阳台', '从起居厅进入，设玻璃栏板、户外桌椅和绿植。', 0, 0, parent);
  box(deck, ivory, width, 0.185, front - 5.25, mid, -0.106, (front + 5.25) / 2);
  for (let i = 0; i < 12; i++) box(deck, oak, width, 0.016, 0.146, mid, -0.007, 5.325 + i * 0.15);
  box(deck, charcoal, width, 0.055, 0.054, mid, -0.14, front);
  for (let i = 0; i <= 5; i++) {
    const x = left + 0.04 + ((width - 0.08) * i) / 5;
    box(deck, charcoal, 0.043, 1.1, 0.043, x, 0.55, front - 0.04);
    if (i < 5)
      box(
        deck,
        glass,
        (width - 0.08) / 5 - 0.02,
        1,
        0.024,
        x + (width - 0.08) / 10,
        0.54,
        front - 0.04,
      );
  }
  box(deck, charcoal, width - 0.04, 0.048, 0.058, mid, 1.102, front - 0.04);
  for (const x of [left + 0.04, right - 0.04]) {
    const d = front - 0.04 - (OUTER_Z + 0.08);
    const center = front - 0.04 - d / 2;
    box(deck, charcoal, 0.049, 0.048, d, x, 1.102, center);
    box(deck, glass, 0.024, 1, d, x, 0.54, center);
    box(deck, charcoal, 0.042, 1.1, 0.042, x, 0.55, center - d / 2);
  }
  for (const [x, z, s] of [
    [-3.32, 5.63, 1.15],
    [-3.28, 6.51, 0.77],
    [2.05, 5.6, 1.16],
    [2.1, 6.51, 0.86],
  ]) {
    const pot = kit.item('二楼阳台花盆', '耐晒盆栽，注意排水与固定。', x, z, deck);
    plant(pot, 0, 0, 0, s);
    house.walk.addUpperObstacle(pot);
  }
  for (const [x, angle] of [
    [-2.31, 0.7],
    [1.2, -0.76],
  ]) {
    const chair = kit.item('阳台休闲椅', '木质扶手椅与可拆坐垫。', x, 5.92, deck);
    chair.rotation.y = angle;
    for (const side of [-1, 1]) {
      for (const z of [-0.29, 0.29]) box(chair, walnut, 0.052, 0.62, 0.055, side * 0.34, 0.31, z);
      box(chair, oak, 0.075, 0.05, 0.73, side * 0.34, 0.641, 0);
    }
    box(chair, oak, 0.69, 0.064, 0.68, 0, 0.363, 0);
    box(chair, cloth(0xf4ddba), 0.615, 0.12, 0.62, 0, 0.445, 0.017, 0.055);
    box(chair, cloth(0xa45938), 0.65, 0.52, 0.132, 0, 0.715, -0.294, 0.06).rotation.x = -0.16;
    house.walk.addUpperObstacle(chair);
  }
  const table = kit.item('阳台圆桌', '小型户外茶桌，门口留出通道。', -1.44, 6.4, deck);
  round(table, charcoal, 0.25, 0.037, 0, 0.026, 0);
  round(table, charcoal, 0.04, 0.54, 0, 0.292, 0);
  round(table, oak, 0.373, 0.057, 0, 0.57, 0);
  for (const x of [-0.12, 0.12]) round(table, ivory, 0.055, 0.103, x, 0.65, 0);
  house.walk.addUpperObstacle(table);
}

// A pair of soft, opposing beams shared by the wall sconces. No extra shadow passes.
function washMaterial() {
  const width = 96,
    height = 192;
  const pixels = new Uint8Array(width * height * 4).fill(255);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = Math.abs(((y + 0.5) * 2) / height - 1);
      const u = Math.abs(((x + 0.5) * 2) / width - 1) / (0.16 + 0.84 * v);
      pixels[(y * width + x) * 4 + 3] = 255 * Math.max(0, 1 - u * u) ** 2 * (1 - v) ** 1.6;
    }
  const map = new THREE.DataTexture(pixels, width, height);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({
    map,
    color: 0xffad56,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

export function buildExterior(house, kit, parent, glass) {
  const { box, round, oak, item } = kit;
  const roof = house.roof;
  const h = CEILING_Y - FLOOR_Y;
  const ground = FLOOR - FLOOR_Y;
  const trim = 0xe8e3d5;
  const lamps = (house.trimLamp = house.mat(0xfff1d6, { emissive: 0xffaf54 }));
  const wash = (house.wallWash = washMaterial());
  terrace(house, kit, parent, glass);
  const skin = item('木饰面与石材外墙', '竖向木格栅、错缝石板和水平收边线。', 0, 0, parent);
  const fixtures = item('外墙洗墙灯', '入夜后自动点亮，上下照亮墙面。', 0, 0, parent);
  function sconce(x, y, z, angle) {
    const g = kit.group(x, y, z, fixtures);
    g.rotation.y = angle;
    box(g, charcoal, 0.135, 0.264, 0.11, 0, 0, 0.064);
    for (const sign of [-1, 1]) box(g, lamps, 0.12, 0.022, 0.096, 0, sign * 0.14, 0.064);
    kit.shape(g, new THREE.PlaneGeometry(1.34, 2.58), wash, 0, 0, 0.008);
  }
  function cedar(x, z, w, height, base, angle) {
    const g = kit.group(x, base, z, skin);
    g.rotation.y = angle;
    box(g, 0x594331, w, height, 0.023, 0, height / 2, 0);
    const n = Math.ceil(w / 0.106);
    for (let i = 0; i < n; i++)
      box(g, oak, w / n - 0.017, height, 0.045, ((i + 0.5) * w) / n - w / 2, height / 2, 0.029);
  }
  // Stone panels around the first-floor entrance, leaving the bathroom opening clear.
  function stone(a, b, z, angle) {
    const g = kit.group((a + b) / 2, ground, z, skin);
    g.rotation.y = angle;
    const palette = [0xcac0ae, 0xbdb5a7, 0xd3cabc, 0xc6bdad];
    for (let row = 0; row < 6; row++) {
      let x = 0;
      for (let col = 0; x < b - a - 0.01; col++) {
        const width = Math.min(b - a - x, !col && row % 2 ? 0.56 : 1.14);
        box(
          g,
          palette[(col + 3 * row) % 4],
          width - 0.012,
          0.437,
          0.046,
          x + width / 2 - (b - a) / 2,
          0.225 + row * 0.45,
          0,
        );
        x += width;
      }
    }
  }
  stone(-5.87, -1.77, 4.61, 0);
  stone(1.77, 3.45, 4.61, 0);
  stone(4.7, 5.87, 4.61, 0);
  stone(-2.65, 2.75, -4.61, Math.PI);
  for (const x of [-4.13, -2.37, 2.6, 5.28]) sconce(x, -1.43, 4.641, 0);
  for (const x of [-1.98, 1.98]) sconce(x, -1.43, -4.641, Math.PI);
  cedar(4.03, 5.15, 0.87, h, 0, 0);
  cedar(6.26, 5.15, 0.78, h, 0, 0);
  cedar(-3.6, -5.15, 1.63, h, 0, Math.PI);
  cedar(0.01, -5.15, 1.72, h, 0, Math.PI);
  sconce(4.03, 1.6, 5.211, 0);
  sconce(6.26, 1.6, 5.211, 0);
  sconce(-3.6, 1.61, -5.211, Math.PI);
  sconce(0, 1.61, -5.211, Math.PI);
  for (const sign of [-1, 1]) {
    const angle = (sign * Math.PI) / 2;
    cedar(sign * 6.75, 4.39, 1.22, h, 0, angle);
    cedar(sign * 6.75, -4.46, 0.88, h, 0, angle);
    sconce(sign * 6.811, 1.65, 4.39, angle);
    for (const z of [-3.79, 0.12, 3.87])
      if (sign === 1 || z < 1) cedar(sign * 6.1, z, 0.77, 2.66, -2.9, angle);
    box(skin, charcoal, 14.06, 0.068, 0.045, 0, -0.178, sign * 5.26);
    box(skin, charcoal, 0.045, 0.068, 10.53, sign * 7.01, -0.178, 0);
  }

  // Fascia, wood soffit, set-back luminous reveal and parapet coping.
  box(roof, oak, 14.46, 0.072, 10.96, 0, h + 0.036, 0);
  box(roof, charcoal, 14.48, 0.138, 10.98, 0, h + 0.141, 0);
  box(roof, lamps, 14.49, 0.033, 10.99, 0, h + 0.094, 0);
  box(roof, 0x89918b, 13.98, 0.062, 10.6, 0, h + 0.241, 0);
  for (const sign of [-1, 1]) {
    box(roof, trim, 14.22, 0.29, 0.157, 0, h + 0.352, sign * 5.28);
    box(roof, trim, 0.157, 0.29, 10.41, sign * 7.03, h + 0.352, 0);
    box(roof, ivory, 14.27, 0.044, 0.206, 0, h + 0.519, sign * 5.28);
    box(roof, ivory, 0.206, 0.044, 10.36, sign * 7.03, h + 0.519, 0);
  }
  for (const x of [-4.6, -1.55, 1.55, 4.6]) {
    const panel = item('二楼屋顶光伏板', '带支架的屋顶太阳能组件。', x, -0.75, roof);
    for (const dz of [-1, 1]) {
      const height = 0.26 - Math.tan(0.105) * dz;
      box(panel, charcoal, 1.54, height, 0.075, 0, h + 0.272 + height / 2, dz);
    }
    const cells = kit.group(0, h + 0.57, 0, panel);
    cells.rotation.x = 0.105;
    box(cells, 0x91a6a8, 1.79, 0.077, 2.98, 0, 0, 0);
    for (let i = -1; i <= 1; i++)
      for (let j = -2; j <= 2; j++)
        box(cells, 0x244f69, 0.55, 0.025, 0.55, i * 0.57, 0.044, j * 0.575);
  }

  const pipes = item('屋面排水管', '檐口集水斗接竖向落水管，绕过楼板并引至地面。', 0, 0, parent);
  for (const sign of [-1, 1]) {
    const x = sign * 6.87,
      z = -4.74;
    box(pipes, charcoal, 0.24, 0.22, 0.29, x, h - 0.097, z);
    round(pipes, 0x526360, 0.064, h + 0.08, x, h / 2 - 0.2, z);
    for (const y of [0.23, 1.64, 2.8]) round(pipes, brass, 0.074, 0.042, x, y, z);
    const base = sign * 6.21;
    const dx = x - base;
    const elbow = round(pipes, 0x526360, 0.065, Math.hypot(dx, 0.37), (x + base) / 2, -0.41, z);
    elbow.rotation.z = -Math.atan2(dx, 0.37);
    round(pipes, 0x526360, 0.066, 2.42, base, -1.79, z);
    round(pipes, 0x526360, 0.078, 0.31, base, -2.97, z - 0.1).rotation.x = Math.PI / 2;
  }
}
