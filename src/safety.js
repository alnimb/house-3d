import * as THREE from 'three';
import { FLOOR } from './modelKit.js';

export const levels = { normal: '正常', warning: '预警', fault: '故障' };

const maintenance = {
  家庭储能电池: '保持周围通风，定期由专业人员检查温度、接线与电池健康状态。',
  过滤新风机: '检查送风口和滤网，按设备说明清洁或更换滤芯。',
  卫生间排风扇: '清洁面罩和叶片，检查止回阀，保持排风管道通畅。',
  燃气报警器: '按说明书定期自检，检查进气孔与报警指示灯。',
  燃气阀门: '由专业人员检查阀体密封性，测试自动切断功能。',
  厨房操作台: '由专业人员检查灶具接口与软管的气密性。',
  入户门: '清理门口杂物，检查门锁和铰链，保持出口畅通。',
  二楼楼梯: '保持踏步干燥、通道无杂物，检查扶手和洞口栏板。',
  二楼阳台: '检查玻璃及栏杆固定件，保持排水口畅通。',
  屋面排水管: '及时清除落叶，检查管卡与接头是否松动或漏水。',
  二楼卫生间排风扇: '清洁进风格栅，检查风道和指示灯。',
  住宅主体: '巡查墙体裂缝、渗水和饰面松动情况。',
  屋顶与外立面: '检查防水层、屋面固定件和排水口。',
  屋顶光伏板: '安排专业清洁，检查支架和接线。',
  光伏逆变器: '检查散热口、运行指示灯和故障记录。',
  智能窗帘: '清理导轨，测试电机行程和限位。',
  冰箱: '保持散热间隙，检查电源线与门封。',
  客厅地毯: '铺平边角，检查防滑垫，避免绊倒。',
  室内绿植: '检查花盆稳定性，及时清理托盘积水。',
  淋浴区: '检查玻璃隔断固定件和地面防滑情况。',
};

function upkeep(name) {
  if (/移门|推拉门|隐私门/.test(name)) return '清理滑轨，定期检查滚轮和防夹功能。';
  if (name === '雨水过滤储罐') return '清理滤芯、溢流口与沉积物，回用水仅供绿化。';
  if (name === '主卧温湿度传感器') return '保持风口畅通，定期校准温湿度读数。';
  if (maintenance[name]) return maintenance[name];
  if (name.endsWith('门')) return '检查铰链与门把手，清理门扇转动范围。';
  if (name.includes('窗')) return '检查玻璃、窗框固定件和密封条。';
  if (name.includes('灯')) return '检查灯座和线路，测试调光功能。';
  if (/水槽|洗手台|坐便器|浴缸/.test(name)) return '检查管道接头是否渗漏，保持排水通畅。';
  if (/^(厨房|客厅|餐厅|卧室|卫生间)$/.test(name)) return '检查地面防滑情况，保持通道畅通。';
  return '检查连接件和支撑是否稳固，避免松动或倾倒。';
}

export function inspectComponent(name, leak, blocked = false) {
  if (name === '居民 Brian') return null;
  let level = 'normal';
  if (blocked || (leak && ['厨房', '燃气报警器'].includes(name))) level = 'warning';
  if (leak && name === '厨房操作台') level = 'fault';
  return {
    level,
    maintenance:
      level === 'fault' ? '灶具接口泄漏，待专业检修并确认安全后再恢复供气。' : upkeep(name),
  };
}

// The open aisle runs along x=0, through the 1.18 m entrance and down two steps.
export const EXIT_Z = 6.35;

export function createEvacuationRoute() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#007957';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ddfff2';
  ctx.fillStyle = '#ddfff2';
  ctx.lineWidth = 6;
  for (const edge of [3, 125]) ctx.fillRect(edge - 3, 0, 6, 128);
  ctx.beginPath();
  ctx.moveTo(25, 45);
  ctx.lineTo(64, 79);
  ctx.lineTo(103, 45);
  ctx.lineWidth = 15;
  ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.y = 11;
  const vertices = [],
    uv = [],
    indices = [];
  for (const [z, drop] of [
    [-0.8, 0],
    [5.4, 0],
    [5.42, 0.115],
    [5.82, 0.115],
    [5.84, 0.23],
    [6.45, 0.23],
  ]) {
    const i = vertices.length / 3;
    for (const x of [-0.24, 0.24]) {
      vertices.push(x, FLOOR + 0.035 - drop, z);
      uv.push(x < 0 ? 0 : 1, (6.45 - z) / 7.25);
    }
    if (i) indices.push(i - 2, i, i - 1, i - 1, i, i + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const route = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  route.visible = false;
  return route;
}
