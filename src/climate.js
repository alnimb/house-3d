// Shared by the floor meshes, the sample points and the environmental overlay.
export const rooms = [
  ['卧室', -6, -1.3, -4.5, 0, 'floor'],
  ['餐厅', -1.3, 1.8, -4.5, 0, 'floor'],
  ['客厅', -6, 1.8, 0, 4.5, 'floor'],
  ['厨房', 1.8, 6, -4.5, 0, 'tile'],
  ['卫生间', 1.8, 6, 0, 4.5, 'tile'],
];

export const metrics = {
  temperature: { label: '温度', unit: '°C', min: 21, max: 33, digits: 1 },
  humidity: { label: '湿度', unit: '%', min: 35, max: 85, digits: 0 },
  pm: { label: 'PM2.5', unit: 'μg/m³', min: 0, max: 100, digits: 0 },
  co2: { label: 'CO₂', unit: 'ppm', min: 400, max: 1600, digits: 0 },
};

// Room-centre baselines and relative exposure to the cross-breeze.
// This is an accelerated teaching model with clean outdoor air.
const baseline = {
  卧室: [22, 57, 11, 720, 0.25],
  餐厅: [23, 60, 20, 810, 0.7],
  客厅: [22.5, 52, 14, 680, 1],
  厨房: [26, 66, 32, 850, 1],
  卫生间: [21.5, 81, 9, 580, 0.2],
};

export class Climate {
  constructor() {
    this.reset();
  }
  reset() {
    this.excess = 0;
    this.running = false;
    this.completed = false;
  }
  cooking(opening = 0) {
    this.excess = 1;
    this.completed = false;
    this.regulate(opening);
  }
  sample(name, hour, opening) {
    const [temp, rh, pm, co2, exposure] = baseline[name];
    const sun = Math.max(0, Math.sin(((hour - 6) * Math.PI) / 12));
    const breeze = opening * exposure;
    const plume = this.excess * { 厨房: 1, 餐厅: 0.65, 客厅: 0.38, 卧室: 0.1, 卫生间: 0.08 }[name];
    return {
      temperature: temp + sun * 4.2 - 2 * breeze + 2 * plume,
      humidity: rh - 6 * sun - 8 * breeze + 6 * plume,
      pm: pm - 12 * breeze + 65 * plume,
      co2: co2 - 210 * breeze + 680 * plume,
    };
  }
  advance(seconds, opening) {
    if (!this.excess) return;
    this.excess *= Math.exp(-seconds * ((this.running ? 0.24 : 0.06) + opening * 0.19));
    if (this.excess < 0.005) this.excess = 0;
    this.regulate(opening);
  }
  regulate(opening) {
    // Separate start and stop thresholds keep the fan from cycling near the limit.
    const { pm, co2 } = this.sample('厨房', 12, opening);
    if (pm >= 55 || co2 >= 1100) {
      this.running = true;
      this.completed = false;
    } else if (this.running && pm <= 40 && co2 <= 900) {
      this.running = false;
      this.completed = true;
    }
  }
}

// Interpolate a local field about each centre. Positive v faces the entrance.
// Isolating rooms keeps a kitchen hotspot from bleeding through the bathroom wall.
export function field(name, metric, value, u, v, opening) {
  const strength = { temperature: 1.65, humidity: 7, pm: 6, co2: 95 }[metric];
  let gradient = 0.4 * u - 0.45 * v;
  if (name === '厨房') gradient = -0.85 * v - 0.25 * u + opening * 0.7 * v;
  if (name === '卫生间') gradient = 0.55 * u + 0.35 * v;
  if (name === '客厅') gradient = 0.75 * u + 0.25 * v + opening * 0.25 * u;
  return Math.max(0, value + strength * gradient);
}
