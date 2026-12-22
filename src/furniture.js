import { foliage, bedding, toiletries, cookware, cup } from './interiorDetails.js';
import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOOR, walnut, charcoal, brass, ivory } from './modelKit.js';

export function furnitureDetails(kit) {
  const { box, round, oval } = kit;
  function plant(...args) {
    foliage(kit, ...args);
  }
  function cabinet(g, x, z, w, h, d, count, color) {
    box(g, charcoal, w - 0.1, 0.09, d - 0.12, x, 0.045, z);
    box(g, walnut, w, h - 0.09, d - 0.03, x, (h + 0.09) / 2, z - 0.015, 0.018);
    for (let i = 0; i < count; i++) {
      const cx = x + w * ((i + 0.5) / count - 0.5);
      box(
        g,
        color,
        w / count - 0.012,
        h - 0.11,
        0.03,
        cx,
        (h + 0.09) / 2,
        z + d / 2 - 0.015,
        0.009,
      );
      box(g, brass, 0.14, 0.019, 0.03, cx, h - 0.09, z + d / 2 + 0.015);
    }
  }
  return { plant, cabinet };
}

export function furnish(kit) {
  const { item, box, round, oval, oak, ceramic, glass, cloth } = kit;
  const sage = 0x59887c,
    linen = 0xefe3cb,
    rust = 0xc06d48;
  const { plant, cabinet } = furnitureDetails(kit);
  const rug = item('客厅地毯', '织物地毯划分客厅休闲区域。', -3.28, 2.02);
  box(rug, 0x92614a, 3.28, 0.012, 2.35, 0, 0.006, 0);
  box(rug, cloth(linen), 3.21, 0.006, 2.28, 0, 0.015, 0);
  for (const end of [-1, 1]) {
    for (let i = -28; i <= 28; i++)
      box(rug, linen, 0.024, 0.007, 0.092, i * 0.055, 0.006, end * 1.21);
    box(rug, sage, 3.02, 0.002, 0.025, 0, 0.019, end * 1.04);
    box(rug, rust, 3.02, 0.002, 0.009, 0, 0.019, end * 0.996);
  }
  for (const i of [-1, 1]) {
    box(rug, rust, 0.033, 0.003, 2.28, i * 1.5, 0.0195, 0);
    for (let j = -4; j <= 4; j++)
      box(rug, 0xc49b74, 0.11, 0.003, 0.11, i * 1.37, 0.0195, j * 0.24).rotation.y = 0.785;
  }
  const sofa = item('客厅沙发', '三人布艺沙发，配可拆坐垫与靠枕。', -3.28, 0.82);
  for (const x of [-1.28, 1.28])
    for (const z of [-0.34, 0.34]) round(sofa, walnut, 0.047, 0.14, x, 0.07, z);
  box(sofa, 0x365c53, 2.96, 0.18, 1, 0, 0.23, 0, 0.064);
  box(sofa, sage, 2.94, 0.65, 0.2, 0, 0.57, -0.4, 0.075);
  for (const x of [-0.86, 0, 0.86]) {
    box(sofa, cloth(0x74a293), 0.85, 0.19, 0.77, x, 0.405, 0.11, 0.08);
    box(sofa, cloth(0x629385), 0.85, 0.54, 0.23, x, 0.72, -0.185, 0.1).rotation.x = -0.16;
  }
  for (const i of [-1, 1]) {
    box(sofa, sage, 0.2, 0.46, 0.86, i * 1.39, 0.45, 0.065, 0.075);
    box(
      sofa,
      cloth(i === 1 ? rust : 0xf4d6a2),
      0.45,
      0.45,
      0.2,
      i * 1.025,
      0.71,
      0.135,
      0.098,
    ).rotation.set(-0.23, -i * 0.31, i * 0.26);
  }
  // A woven throw follows the seat, rounded lip and front of the sofa.
  const throwGeo = new THREE.PlaneGeometry(0.54, 1.0, 32, 40);
  const pos = throwGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      t = 0.5 - pos.getY(i);
    const depth = 0.012 * Math.cos(x * 55 + t * 1.6) + 0.007 * Math.sin(x * 28);
    const bend = Math.min(Math.PI / 2, Math.max(0, (t - 0.42) / 0.088));
    pos.setXYZ(
      i,
      x,
      0.518 - 0.088 * (1 - Math.cos(bend)) + depth * Math.cos(bend) - Math.max(0, t - 0.558) * 0.72,
      0.015 + Math.min(0.42, t) + 0.088 * Math.sin(bend) + depth * Math.sin(bend),
    );
  }
  throwGeo.computeVertexNormals();
  const throwMaterial = cloth(0xe0a06c).clone();
  throwMaterial.side = THREE.DoubleSide;
  kit.shape(sofa, throwGeo, throwMaterial, 0.52, 0, 0);
  const coffee = item('双层圆茶几', '木质圆桌上摆放书本、咖啡和花瓶。', -3.36, 2.03);
  for (const [x, z, r, h] of [
    [-0.24, 0, 0.53, 0.4],
    [0.5, 0.23, 0.32, 0.31],
  ]) {
    const rugTop = 0.018;
    const baseHeight = h - 0.055 - rugTop;
    round(coffee, walnut, r * 0.48, baseHeight, x, rugTop + baseHeight / 2, z, r * 0.4);
    round(coffee, oak, r, 0.055, x, h - 0.0275, z);
  }
  box(coffee, 0x384e55, 0.26, 0.04, 0.2, -0.34, 0.42, 0).rotation.y = 0.15;
  kit.shadow(coffee, -0.02, 0.4, 0.12, 0.245, 0.24);
  kit.shadow(coffee, -0.34, 0.4, 0, 0.42, 0.34);
  round(coffee, ceramic, 0.062, 0.12, -0.02, 0.46, 0.12);
  round(coffee, 0x59321c, 0.05, 0.002, -0.02, 0.521, 0.12);
  box(coffee, linen, 0.235, 0.026, 0.18, -0.34, 0.455, 0).rotation.y = 0.15;
  box(coffee, rust, 0.25, 0.008, 0.19, -0.34, 0.472, 0).rotation.y = 0.15;
  oval(coffee, 0xc68558, 0.086, 0.09, 0.086, 0.5, 0.398, 0.23);
  round(coffee, 0xc68558, 0.041, 0.085, 0.5, 0.5, 0.23, 0.033);
  for (const i of [-1, 0, 1]) {
    round(coffee, 0x537355, 0.005, 0.23, 0.5 + i * 0.03, 0.641, 0.23).rotation.z = -i * 0.26;
    oval(coffee, i ? 0xefcd89 : ivory, 0.043, 0.056, 0.042, 0.5 + i * 0.06, 0.76, 0.23);
  }
  const tv = item('电视与收纳柜', '电视下方的矮柜用于收纳影音设备。', -3.28, 2.955);
  // The media console backs onto the stair and faces the sofa.
  tv.rotation.y = Math.PI;
  cabinet(tv, 0, 0, 2.48, 0.46, 0.49, 4, oak);
  box(tv, charcoal, 0.54, 0.03, 0.26, 0, 0.475, 0);
  box(tv, charcoal, 0.1, 0.14, 0.09, 0, 0.56, 0);
  box(tv, 0x202827, 1.82, 1.04, 0.072, 0, 1.12, 0, 0.03);
  box(tv, 0x173440, 1.7, 0.9, 0.015, 0, 1.12, 0.044);
  kit.shape(tv, new THREE.PlaneGeometry(1.69, 0.895), kit.tvImage, 0, 1.12, 0.052);
  plant(tv, 1.04, 0.46, 0, 0.51);
  plant(item('室内绿植', '客厅窗边绿植。', -5.44, 2.76), 0, 0, 0, 0.96);

  const bed = item('双人床', '软包靠背与分层床品，两侧留出床头柜和通行空间。', -3.76, -2.76);
  box(bed, walnut, 1.86, 0.28, 2.14, 0, 0.14, 0, 0.06);
  box(bed, linen, 1.8, 0.23, 2.04, 0, 0.395, 0, 0.095);
  box(bed, oak, 2.05, 1, 0.11, 0, 0.5, -1.11, 0.032);
  for (const x of [-0.44, 0.44]) {
    box(bed, 0xb68563, 0.86, 0.61, 0.115, x, 0.67, -1, 0.053);
    box(bed, ivory, 0.76, 0.18, 0.44, x, 0.6, -0.68, 0.09).rotation.x = 0.16;
  }
  bedding(kit, bed, false);
  for (const x of [-0.44, 0.44])
    box(bed, cloth(0x9cb1a2), 0.66, 0.22, 0.24, x, 0.747, -0.425, 0.095).rotation.x = -0.35;
  for (const x of [-1.36, 1.36]) {
    const night = item('床头柜', '木饰面收纳柜与黄铜台灯。', -3.76 + x, -3.56);
    cabinet(night, 0, 0, 0.58, 0.49, 0.54, 1, oak);
    round(night, brass, 0.11, 0.04, 0, 0.51, 0);
    round(night, brass, 0.017, 0.22, 0, 0.64, 0);
    round(night, ivory, 0.17, 0.2, 0, 0.85, 0, 0.115);
  }
  const wardrobe = item('衣柜', '卧室侧面的四门衣柜。', -1.68, -2.16);
  wardrobe.rotation.y = -Math.PI / 2;
  cabinet(wardrobe, 0, 0, 1.95, 2.15, 0.58, 4, oak);
  const table = item('餐桌', '四人餐桌位于厨房旁，留出前方过道。', 0.25, -2.58);
  for (const x of [-0.38, 0.38])
    for (const z of [-0.72, 0.72]) round(table, walnut, 0.038, 0.69, x, 0.345, z, 0.055);
  box(table, oak, 0.98, 0.08, 1.72, 0, 0.73, 0, 0.04);
  for (const x of [-0.29, 0.29])
    for (const z of [-0.42, 0.42]) {
      box(table, cloth(0xcbb598), 0.367, 0.004, 0.49, x, 0.772, z, 0.002);
      for (const dx of [-0.009, 0.009])
        box(table, walnut, 0.009, 0.01, 0.238, x + dx, 0.78, z + 0.191).rotation.y = Math.PI / 2;
      round(table, ceramic, 0.135, 0.022, x, 0.781, z, 0.15);
      round(table, 0xa8bcb1, 0.102, 0.006, x, 0.795, z);
    }
  plant(table, 0, 0.77, 0, 0.46);
  const side = item('餐边柜', '餐具与杯盏收纳。', 0.25, -4.14);
  cabinet(side, 0, 0, 2.38, 0.83, 0.48, 4, sage);
  plant(side, -0.89, 0.83, 0.05, 0.73);
  box(side, walnut, 1.16, 0.85, 0.05, 0, 1.67, -0.255);
  box(side, linen, 1.07, 0.76, 0.02, 0, 1.67, -0.22);
  round(side, rust, 0.185, 0.02, 0.15, 1.78, -0.2).rotation.x = Math.PI / 2;
  oval(side, sage, 0.39, 0.15, 0.018, -0.085, 1.49, -0.192);

  const kitchen = item('厨房操作台', '双眼灶台用于燃气烹饪，左侧阀门控制供气。', 3.86, -4);
  cabinet(kitchen, 0, 0, 3.74, 0.84, 0.74, 6, 0x78958c);
  box(kitchen, ceramic, 3.8, 0.06, 0.8, 0, 0.87, 0, 0.016);
  box(kitchen, charcoal, 1.2, 0.023, 0.56, -0.1, 0.912, 0, 0.01);
  for (const x of [-0.41, 0.21]) {
    round(kitchen, 0x121d23, 0.2, 0.022, x, 0.934, 0);
    round(kitchen, 0x919491, 0.127, 0.021, x, 0.955, 0);
    round(kitchen, 0x222c2d, 0.104, 0.022, x, 0.976, 0);
  }
  cookware(kit, kitchen);
  const fridge = item('冰箱', '双门冷藏和底部抽屉。', 5.43, -0.73);
  fridge.rotation.y = -Math.PI / 2;
  box(fridge, charcoal, 0.96, 1.92, 0.72, 0, 0.96, 0, 0.04);
  for (const i of [-1, 1]) {
    box(fridge, 0xd3deda, 0.465, 1.26, 0.09, 0.239 * i, 1.28, 0.394, 0.028);
    box(fridge, charcoal, 0.025, 0.62, 0.065, i * 0.065, 1.21, 0.46, 0.01);
  }
  box(fridge, 0xb0bfbb, 0.94, 0.6, 0.09, 0, 0.325, 0.394, 0.024);
  const counter = item('厨房水槽', '附带水龙头的转角备餐区。', 5.51, -2.42);
  counter.rotation.y = -Math.PI / 2;
  cabinet(counter, 0, 0, 2.3, 0.84, 0.74, 4, sage);
  box(counter, ceramic, 2.34, 0.06, 0.78, 0, 0.87, 0, 0.016);
  function basin(g, y, compact = false) {
    if (compact) {
      const rim = [
        [0, 0],
        [0.245, 0],
        [0.305, 0.019],
        [0.341, 0.081],
        [0.337, 0.094],
        [0.32, 0.094],
        [0.284, 0.045],
        [0.227, 0.026],
        [0, 0.019],
      ];
      kit.shape(
        g,
        new THREE.LatheGeometry(
          rim.map(([r, h]) => new THREE.Vector2(r, h)),
          36,
        ).scale(1, 1, 0.61),
        ceramic,
        0,
        y,
        0.012,
      );
      round(g, charcoal, 0.024, 0.006, 0, y + 0.021, 0.012);
      toiletries(kit, g, -0.435, y, 0);
    } else {
      box(g, 0x849b9b, 0.71, 0.02, 0.4, 0, y, 0, 0.01);
      box(g, 0x536c70, 0.62, 0.022, 0.32, 0, y + 0.002, 0, 0.01);
    }
    round(g, charcoal, 0.024, 0.3, 0, y + 0.15, -0.238);
    box(g, charcoal, 0.046, 0.046, 0.22, 0, y + 0.28, -0.15, 0.018);
  }
  basin(counter, 0.9);
  // Open storage over the corner worktop, clear of the kitchen window.
  for (const y of [1.52, 1.938]) {
    box(counter, oak, 1.94, 0.041, 0.299, 0, y, -0.226, 0.011);
    for (const x of [-0.82, 0.82]) {
      box(counter, charcoal, 0.03, 0.154, 0.034, x, y - 0.097, -0.346);
      box(counter, charcoal, 0.03, 0.032, 0.245, x, y - 0.037, -0.229);
    }
  }
  for (let i = 0; i < 3; i++) {
    cup(kit, counter, -0.721 + i * 0.225, 1.541, -0.219);
    round(counter, i === 1 ? 0x507b73 : ivory, 0.085, 0.187, 0.18 + i * 0.241, 1.635, -0.217);
    round(counter, walnut, 0.088, 0.019, 0.18 + i * 0.241, 1.738, -0.217);
  }
  for (let i = 0; i < 5; i++)
    round(counter, ceramic, 0.106, 0.026, -0.415, 1.973 + i * 0.026, -0.211, 0.129);
  plant(counter, 0.53, 1.959, -0.182, 0.5);
  // Leave a 0.76 m turning space between the jamb and the counter.
  const vanity = item('洗手台', '台盆、收纳柜与壁镜。', 3.4, 0.425);
  cabinet(vanity, 0, 0, 1.22, 0.79, 0.56, 2, oak);
  box(vanity, ceramic, 1.29, 0.065, 0.6, 0, 0.8225, 0, 0.023);
  basin(vanity, 0.855, true);
  kit.shadow(vanity, 0, 0.855, 0, 1.08, 0.57);
  box(vanity, brass, 1.08, 0.625, 0.036, 0, 1.28, -0.285, 0.016);
  box(vanity, kit.mirror, 1.02, 0.565, 0.02, 0, 1.28, -0.26);
  plant(vanity, 0.54, 0.855, 0, 0.53);
  const wc = item('坐便器', '带水箱的陶瓷坐便器。', 2.74, 3.83);
  box(wc, ceramic, 0.48, 0.79, 0.24, 0, 0.395, 0.34, 0.055);
  oval(wc, ceramic, 0.196, 0.25, 0.254, 0, 0.25, 0);
  oval(wc, ceramic, 0.235, 0.075, 0.33, 0, 0.424, -0.04);
  round(wc, brass, 0.04, 0.01, 0, 0.795, 0.34);

  const tub = item('浴缸', '170 × 78 cm 独立式浴缸，带内胆、排水口与落地龙头。', 4.68, 3.42);
  const profile = [
    [0, 0],
    [0.34, 0],
    [0.42, 0.05],
    [0.51, 0.52],
    [0.49, 0.56],
    [0.43, 0.56],
    [0.4, 0.5],
    [0.32, 0.16],
    [0.27, 0.13],
    [0, 0.13],
  ];
  const tubGeo = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    48,
  );
  kit.shape(tub, tubGeo.scale(1.64, 1, 0.88), ceramic, 0, 0, 0);
  oval(tub, 0x93b9bd, 0.34, 0.018, 0.38, 0, 0.47, 0);
  const rimGeo = new THREE.TorusGeometry(0.43, 0.035, 8, 32);
  rimGeo.rotateX(Math.PI / 2);
  rimGeo.scale(1.72, 1, 0.92);
  kit.shape(tub, rimGeo, ceramic, 0, 0.5, 0);
  round(tub, charcoal, 0.028, 0.78, 0, 0.39, 0.49);
  box(tub, charcoal, 0.055, 0.055, 0.32, 0, 0.78, 0.36, 0.018);
  round(tub, 0x33464a, 0.045, 0.012, 0, 0.5, -0.16);
  const shower = item('淋浴区', '玻璃隔断分隔干湿区域。', 5.08, 0.92);
  box(shower, 0x92aeae, 1.61, 0.04, 1.64, 0, 0.02, 0);
  box(shower, glass, 1.55, 1.97, 0.025, 0, 1.025, 0.8);
  for (const x of [-0.77, 0.77]) box(shower, charcoal, 0.024, 2, 0.034, x, 1.04, 0.8);
  box(shower, charcoal, 1.56, 0.032, 0.04, 0, 2.04, 0.8);
  round(shower, charcoal, 0.022, 1.98, 0, 1.03, -0.74);
  box(shower, charcoal, 0.045, 0.05, 0.43, 0, 2, -0.54);
  round(shower, charcoal, 0.18, 0.052, 0, 1.95, -0.325);
}

export async function loadObjChair(house) {
  try {
    const obj = await new OBJLoader().loadAsync('/models/chair.obj');
    // OBJ groups share the same origin and finish. Keep one selectable mesh per chair.
    const geometry = mergeGeometries(
      obj.children.filter((part) => part.isMesh).map((part) => part.geometry),
    );
    const chair = new THREE.Mesh(geometry, house.mat(walnut, { side: THREE.DoubleSide }));
    chair.castShadow = chair.receiveShadow = true;
    chair.scale.setScalar(0.83);
    for (const side of [-1, 1])
      for (const z of [-3, -2.16]) {
        const seat = chair.clone();
        seat.position.set(0.25 + side * 0.72, FLOOR, z);
        seat.rotation.y = (-side * Math.PI) / 2;
        house.scene.add(seat);
        house.walk.addObstacle(seat);
        house.tag(seat, '餐椅（OBJ 模型）', '从 OBJ 文件导入的独立家具模型。');
      }
  } catch (error) {
    console.warn('OBJ 椅子加载失败：', error);
  }
}
