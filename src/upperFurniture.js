import * as THREE from 'three';
import { charcoal, brass, ivory, walnut } from './modelKit.js';
import { furnitureDetails } from './furniture.js';

export function furnishUpper(house, kit, parent) {
  const { box, round, oval, cloth, oak, ceramic, glass } = kit;
  const { plant, cabinet } = furnitureDetails(kit);
  const sage = 0x537871,
    rust = 0xc3734c,
    linen = 0xe8ddc7;
  const solid = [];
  function piece(name, desc, x, z, angle = 0) {
    const g = kit.item('二楼' + name, desc, x, z, parent);
    g.rotation.y = angle;
    solid.push(g);
    return g;
  }
  function rug(x, z, w, d, color) {
    box(parent, cloth(color), w, 0.014, d, x, 0.008, z);
    for (const sign of [-1, 1]) {
      box(parent, ivory, w - 0.16, 0.003, 0.025, x, 0.017, z + sign * (d / 2 - 0.08));
      box(parent, ivory, 0.025, 0.003, d - 0.16, x + sign * (w / 2 - 0.08), 0.017, z);
    }
  }
  function lamp(g, x, y, z) {
    round(g, brass, 0.104, 0.028, x, y + 0.014, z);
    round(g, brass, 0.014, 0.32, x, y + 0.16, z);
    round(g, house.upperLamp, 0.17, 0.21, x, y + 0.38, z, 0.11);
  }

  // Bedroom. The upholstered headboard fits between the two rear windows.
  const bed = piece('主卧床', '软包双人床，配双层靠枕和织物床尾巾。', -3.6, -3.61);
  rug(-3.6, -3.12, 3.68, 3.31, 0xae8567);
  box(bed, walnut, 2, 0.31, 2.23, 0, 0.17, 0, 0.055);
  box(bed, ivory, 1.96, 0.24, 2.18, 0, 0.445, 0, 0.08);
  box(bed, oak, 2.34, 1.34, 0.115, 0, 0.69, -1.2, 0.036);
  for (let i = -2; i <= 2; i++)
    box(bed, cloth(sage), 0.434, 1.02, 0.11, i * 0.441, 0.83, -1.1, 0.05);
  box(bed, cloth(linen), 2.04, 0.19, 1.59, 0, 0.609, 0.35, 0.085);
  box(bed, cloth(sage), 2.06, 0.052, 0.57, 0, 0.72, 0.73, 0.025);
  for (const sign of [-1, 1]) {
    box(bed, ivory, 0.83, 0.23, 0.53, sign * 0.47, 0.7, -0.76, 0.1).rotation.x = 0.18;
    box(bed, cloth(0xb9cabc), 0.67, 0.34, 0.19, sign * 0.41, 0.82, -0.45, 0.085).rotation.x = -0.33;
    box(bed, ivory, 2.04, 0.003, 0.017, 0, 0.748, 0.73 + sign * 0.208);
    const night = piece(
      '床头柜与台灯',
      '黄铜底座阅读灯和木质收纳抽屉。',
      -3.6 + 1.51 * sign,
      -4.46,
    );
    cabinet(night, 0, 0, 0.65, 0.56, 0.58, 1, oak);
    lamp(night, 0, 0.56, 0);
  }
  const closet = piece('主卧衣柜', '靠隔墙设置的六门衣柜。', 0.27, -2.94, -Math.PI / 2);
  cabinet(closet, 0, 0, 3.36, 2.34, 0.62, 6, oak);
  const vanity = piece('主卧梳妆台', '抽屉、圆镜及小盆栽。', -4.72, -0.34, Math.PI);
  cabinet(vanity, 0, 0, 2.38, 0.76, 0.56, 4, 0xcbb89c);
  round(vanity, brass, 0.48, 0.045, 0, 1.47, -0.27).rotation.x = Math.PI / 2;
  round(vanity, 0xaed0d6, 0.444, 0.024, 0, 1.47, -0.243).rotation.x = Math.PI / 2;
  plant(vanity, 0.84, 0.76, 0, 0.51);
  const bench = piece('床尾凳', '换衣时可坐下的软垫长凳。', -3.6, -1.96);
  box(bench, cloth(rust), 1.48, 0.17, 0.44, 0, 0.394, 0, 0.07);
  for (const x of [-0.57, 0.57]) box(bench, walnut, 0.075, 0.31, 0.34, x, 0.155, 0);

  // Study. Keep the centre aisle between the bookcase and the desk clear.
  const desk = piece('书房书桌', '靠窗书桌，配显示器、键盘、阅读灯和文件柜。', 4.11, -4.07);
  box(desk, oak, 2.64, 0.074, 0.91, 0, 0.75, 0, 0.027);
  cabinet(desk, -0.94, 0, 0.61, 0.71, 0.79, 1, 0x7b9992);
  for (const z of [-0.34, 0.34]) box(desk, charcoal, 0.056, 0.72, 0.056, 1.16, 0.36, z);
  box(desk, charcoal, 0.42, 0.02, 0.23, 0, 0.798, -0.195);
  box(desk, charcoal, 0.065, 0.22, 0.055, 0, 0.903, -0.2);
  box(desk, charcoal, 1.04, 0.61, 0.052, 0, 1.282, -0.2, 0.02);
  box(desk, 0x538599, 0.982, 0.55, 0.015, 0, 1.282, -0.166);
  box(desk, charcoal, 0.56, 0.024, 0.18, 0, 0.8, 0.21, 0.01);
  for (let i = 0; i < 4; i++) box(desk, 0x9ba8a9, 0.5, 0.004, 0.015, 0, 0.814, 0.15 + i * 0.036);
  oval(desk, charcoal, 0.042, 0.026, 0.07, 0.43, 0.8, 0.22);
  lamp(desk, -0.99, 0.787, -0.18);
  plant(desk, 1, 0.787, -0.16, 0.54);
  const chair = piece('书房转椅', '带靠背和扶手的工作椅。', 4.11, -2.97);
  round(chair, charcoal, 0.31, 0.047, 0, 0.045, 0);
  round(chair, charcoal, 0.044, 0.37, 0, 0.231, 0);
  box(chair, cloth(sage), 0.63, 0.14, 0.58, 0, 0.46, 0, 0.065);
  box(chair, cloth(sage), 0.61, 0.64, 0.13, 0, 0.79, 0.26, 0.064).rotation.x = 0.13;
  for (const x of [-0.3, 0.3]) box(chair, walnut, 0.052, 0.22, 0.39, x, 0.59, 0.035, 0.02);
  const shelves = piece('书房书柜', '分格书架与下部储物柜。', 1.07, -2.67, Math.PI / 2);
  cabinet(shelves, 0, 0, 3.16, 0.57, 0.46, 4, sage);
  box(shelves, walnut, 3.16, 1.83, 0.036, 0, 1.485, -0.21);
  for (let j = -2; j <= 2; j++) box(shelves, oak, 0.05, 1.86, 0.45, j * 0.78, 1.49, 0);
  const spines = [rust, ivory, 0x405b67, 0xc29956, 0x6c9084, 0x99513a];
  for (let row = 0; row <= 4; row++) {
    const y = 0.59 + 0.45 * row;
    box(shelves, oak, 3.17, 0.042, 0.47, 0, y, 0);
    if (row === 4) break;
    for (let col = 0; col < 4; col++)
      for (let i = 0; i < 4 + ((row + col) % 4); i++) {
        const h = 0.235 + 0.036 * ((i + row * 3 + col) % 5);
        box(
          shelves,
          spines[(i + col * 2 + row) % 6],
          0.084,
          h,
          0.28,
          -1.47 + 0.78 * col + i * 0.09,
          y + 0.021 + h / 2,
          0.041,
        );
      }
  }
  rug(4.06, -2.98, 2.98, 2.47, 0x829f99);
  const reading = piece('阅读角', '窗边的休闲椅与落地绿植。', 5.83, -0.83, -0.62);
  box(reading, cloth(rust), 0.97, 0.4, 0.87, 0, 0.23, 0, 0.13);
  box(reading, cloth(rust), 0.95, 0.57, 0.22, 0, 0.62, 0.34, 0.1);
  plant(piece('书房绿植', '窗边盆栽。', 6, -3.97), 0, 0, 0, 1.12);

  // Family room. Leave the landing and a straight path to the balcony free.
  const sofa = piece('家庭起居沙发', '三人沙发及织物靠枕，面向起居厅。', -3.56, 0.79);
  rug(-3.54, 1.73, 3.85, 2.34, 0xc09971);
  box(sofa, 0x386362, 3.1, 0.29, 0.97, 0, 0.21, 0, 0.062);
  box(sofa, sage, 3.1, 0.68, 0.22, 0, 0.56, -0.377, 0.085);
  for (const x of [-0.91, 0, 0.91]) {
    box(sofa, cloth(0x85aca2), 0.89, 0.175, 0.74, x, 0.427, 0.106, 0.067);
    box(sofa, cloth(0x669088), 0.89, 0.53, 0.23, x, 0.73, -0.205, 0.082);
  }
  for (const i of [-1, 1]) {
    box(sofa, sage, 0.19, 0.5, 0.92, 1.45 * i, 0.48, 0, 0.066);
    box(
      sofa,
      cloth(i < 0 ? rust : ivory),
      0.45,
      0.45,
      0.21,
      i * 1.04,
      0.73,
      0.075,
      0.09,
    ).rotation.z = i * 0.29;
  }
  const table = piece('起居厅茶几', '圆形木茶几和茶具。', -3.48, 1.91);
  round(table, walnut, 0.32, 0.37, 0, 0.205, 0, 0.21);
  round(table, oak, 0.46, 0.064, 0, 0.415, 0);
  plant(table, 0.22, 0.447, 0, 0.44);
  for (const z of [-0.16, 0.16]) round(table, ceramic, 0.068, 0.11, -0.23, 0.502, z);
  const consoleTable = piece('起居厅边柜', '阳台旁的木质储物柜和台灯。', 3.49, 3.62, -Math.PI / 2);
  cabinet(consoleTable, 0, 0, 1.64, 0.76, 0.52, 3, oak);
  lamp(consoleTable, 0.46, 0.76, 0);
  plant(consoleTable, -0.48, 0.76, 0, 0.57);
  plant(piece('起居厅绿植', '沙发旁的落地盆栽。', -5.86, 0.92), 0, 0, 0, 1.28);

  // Bathroom: clear entrance on the west side, open shower entry on the left.
  const tile = house.mat(0xe5efed, { map: house.surface('tile', 2.2, 4), roughness: 0.53 });
  box(parent, tile, 2.56, 0.016, 4.78, 5.285, 0.009, 2.58);
  const sink = piece('卫生间洗手台', '台面高约 85 厘米，带收纳柜、龙头及壁镜。', 5.19, 0.53);
  cabinet(sink, 0, 0, 1.68, 0.785, 0.61, 3, oak);
  box(sink, ceramic, 1.74, 0.066, 0.65, 0, 0.818, 0, 0.025);
  const bowl = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.28, 0],
      [0.34, 0.025],
      [0.386, 0.109],
      [0.382, 0.12],
      [0.354, 0.12],
      [0.305, 0.055],
      [0.24, 0.031],
      [0, 0.026],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  );
  kit.shape(sink, bowl.scale(1, 1, 0.56), ceramic, 0, 0.851, 0.028);
  round(sink, charcoal, 0.028, 0.007, 0, 0.88, 0.028);
  round(sink, brass, 0.023, 0.31, 0, 1, -0.214);
  box(sink, brass, 0.046, 0.04, 0.2, 0, 1.146, -0.125);
  box(sink, brass, 1.34, 0.93, 0.042, 0, 1.675, -0.317);
  box(sink, 0xadcbd4, 1.285, 0.88, 0.026, 0, 1.675, -0.286);
  box(sink, house.upperLamp, 1.22, 0.037, 0.064, 0, 2.18, -0.275);
  plant(sink, 0.63, 0.85, 0, 0.48);
  const wc = piece('卫生间坐便器', '陶瓷坐便器与节水水箱。', 6.06, 2.1, Math.PI / 2);
  box(wc, ceramic, 0.51, 0.82, 0.22, 0, 0.426, 0.375, 0.05);
  oval(wc, ceramic, 0.21, 0.245, 0.27, 0, 0.251, 0);
  oval(wc, ceramic, 0.252, 0.085, 0.346, 0, 0.44, -0.053);
  round(wc, brass, 0.038, 0.014, 0, 0.842, 0.375);
  const shower = kit.item('二楼淋浴区', '玻璃挡水屏与顶喷，左侧可进入。', 5.28, 4.09, parent);
  box(shower, 0x80a09e, 2.51, 0.034, 1.68, 0, 0.034, 0);
  const screen = box(shower, glass, 1.53, 2.02, 0.03, 0.495, 1.06, -0.82);
  house.walk.addUpperObstacle(screen);
  for (const x of [-0.27, 1.25]) box(shower, charcoal, 0.03, 2.06, 0.041, x, 1.07, -0.82);
  box(shower, charcoal, 1.55, 0.034, 0.046, 0.49, 2.09, -0.82);
  round(shower, brass, 0.022, 2.1, 1.22, 1.11, 0);
  box(shower, brass, 0.47, 0.042, 0.045, 1.01, 2.13, 0);
  round(shower, charcoal, 0.18, 0.045, 0.79, 2.09, 0);
  round(shower, charcoal, 0.079, 0.008, 0.69, 0.054, 0.2);
  const fan = kit.item('二楼卫生间排风扇', '联动通风时指示灯变绿。', 6.53, 2.1, parent);
  fan.userData.info.status = () => (house.airflowOpen ? '运行中' : '待机');
  box(fan, ceramic, 0.073, 0.47, 0.47, 0, 2.54, 0, 0.032);
  for (let i = -3; i <= 3; i++) box(fan, charcoal, 0.019, 0.019, 0.34, -0.038, 2.56 + i * 0.043, 0);
  house.upstairsFanLed = house.mat(0xfafafa, { emissive: 0x000000 });
  box(fan, house.upstairsFanLed, 0.013, 0.034, 0.04, -0.041, 2.35, 0.14);
  for (const g of solid) house.walk.addUpperObstacle(g);

  // Ceiling fixtures disappear when the roof is lifted.
  for (const [x, z] of [
    [-3.49, -2.25],
    [3.85, -2.45],
    [0.4, 2.56],
    [5.18, 1.78],
  ]) {
    round(house.roof, brass, 0.38, 0.065, x, 3.16, z);
    round(house.roof, house.upperLamp, 0.34, 0.05, x, 3.111, z);
  }
}
