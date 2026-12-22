import { rooms } from './climate.js';

// First-floor plan, +X east and +Z south. Wall faces snap to the nearest grid line.
export const N = 48,
  M = 36,
  H = 0.25,
  LOW = 0.1;
const size = N * M;
const xAt = (i) => ((i % N) + 0.5) * H - 6;
const zAt = (i) => (Math.floor(i / N) + 0.5) * H - 4.5;
const zone = Array.from({ length: size }, (_, i) =>
  rooms.findIndex(([, a, b, c, d]) => xAt(i) >= a && xAt(i) < b && zAt(i) >= c && zAt(i) < d),
);
const zeros = () => new Float64Array(size);

export class WindField {
  constructor() {
    this.speed = zeros();
    this.faces = Array.from({ length: 4 }, zeros);
    this.seeds = [];
    this.bases = new Map();
  }
  // Interior faces use a no-through-flow condition. The exterior driving potential
  // is proportional to the component of the incident wind normal to each opening.
  solve({ entry, bed, bath }, west, north) {
    const p = zeros(),
      rhs = zeros(),
      diag = zeros();
    const links = Array.from({ length: 4 }, () => new Int32Array(size).fill(-1));
    const ports = [];
    function join(i, j, side) {
      links[side][i] = j;
      links[side - 1][j] = i;
      diag[i]++;
      diag[j]++;
    }
    function opening(i, side, value, k) {
      diag[i] += k;
      rhs[i] += k * value;
      ports.push({ i, side, value, k });
    }
    for (let i = 0; i < size; i++) {
      const x = xAt(i),
        z = zAt(i),
        east = x + H / 2,
        south = z + H / 2;
      let pass = true;
      if (east === -1.25 && z < 0) pass = bed && z > -1;
      if (east === 1.75) pass = z < 0 ? z > -1 : bath && z < 1;
      if (east < 6 && pass) join(i, i + 1, 1);
      if (south < 4.5 && (south !== 0 || (x > -1.25 && x < 1.75))) join(i, i + N, 3);
      if (i % N === 0 && Math.abs(z - 2.46) < 1.25) opening(i, 0, west, 0.34);
      if (i < N && Math.abs(x - 3.8) < 0.95) opening(i, 2, north, 0.34);
      if (entry && south === 4.5 && Math.abs(x) < 0.59) opening(i, 3, -north, 1);
    }
    const [l, r, b, f] = links;
    // Successive over-relaxation of the discrete Laplace equation. Single-sided
    // ventilation, turbulence and mechanical ventilation are outside this model.
    p.fill(entry ? west / 3 : (west + north) / 2);
    for (let step = 0; step < 900; step++) {
      let err = 0;
      for (let i = 0; i < size; i++) {
        const sum =
          rhs[i] +
          (l[i] < 0 ? 0 : p[l[i]]) +
          (r[i] < 0 ? 0 : p[r[i]]) +
          (b[i] < 0 ? 0 : p[b[i]]) +
          (f[i] < 0 ? 0 : p[f[i]]);
        const diff = sum / diag[i] - p[i];
        p[i] += 1.95 * diff;
        err = Math.max(err, Math.abs(diff));
      }
      if (err < 1e-7) break;
    }
    // One signed velocity per face. Neighbours share identical normal velocities.
    const faces = Array.from({ length: 4 }, zeros);
    const [left, right, back, front] = faces;
    for (let i = 0; i < size; i++) {
      if (r[i] >= 0) right[i] = left[r[i]] = p[i] - p[r[i]];
      if (f[i] >= 0) front[i] = back[f[i]] = p[i] - p[f[i]];
    }
    for (const { i, side, value, k } of ports)
      faces[side][i] = (side % 2 ? 1 : -1) * k * (p[i] - value);
    return faces;
  }
  update(config) {
    const { windows, entry, bed, bath, bearing, speed } = config;
    // The problem is linear. Cache at most eight door configurations and
    // combine unit fields while dragging the wind direction slider.
    const key = Number(entry) + 2 * Number(bed) + 4 * Number(bath);
    if (this.key !== key || this.bearing !== bearing || this.windows !== windows) {
      this.key = key;
      this.bearing = bearing;
      this.windows = windows;
      if (!windows) {
        for (const a of this.faces) a.fill(0);
      } else {
        if (!this.bases.has(key)) {
          const x = this.solve(config, 1, 0);
          // Two openings alone are driven only by their potential difference.
          const z = entry ? this.solve(config, 0, 1) : null;
          this.bases.set(key, { x, z });
        }
        const { x, z } = this.bases.get(key);
        const a = (bearing * Math.PI) / 180,
          west = -Math.sin(a),
          north = Math.cos(a);
        for (let side = 0; side < 4; side++) {
          const out = this.faces[side],
            u = x[side],
            v = z?.[side];
          for (let i = 0; i < size; i++) out[i] = u[i] * west + (v ? v[i] : -u[i]) * north;
        }
      }
    } else if (this.input === speed) return false;
    this.input = speed;
    // Illustrative proportional scaling, not a calibrated airflow measurement.
    this.scale = 3.2 * speed;
    const stats = rooms.map(([name]) => ({ name, total: 0, low: 0, mean: 0 }));
    let low = 0,
      mean = 0;
    this.seeds.length = 0;
    const [l, r, b, f] = this.faces;
    for (let i = 0; i < size; i++) {
      const v = (this.speed[i] = this.scale * 0.5 * Math.hypot(l[i] + r[i], b[i] + f[i]));
      const row = stats[zone[i]];
      row.total++;
      row.mean += v;
      mean += v;
      if (v < LOW) {
        low++;
        row.low++;
      }
      if (v > 0.025) this.seeds.push(i);
    }
    for (const row of stats) {
      row.mean /= row.total;
      row.low /= row.total;
    }
    let peak = 0.01;
    for (let i = 0; i < size; i++)
      peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]), Math.abs(b[i]), Math.abs(f[i]));
    this.substep = (H * 0.4) / (peak * this.scale || 1);
    const flux = [0, 0, 0];
    for (let i = 0; i < M; i++) flux[0] += l[i * N] * this.scale;
    for (let j = 0; j < N; j++) {
      flux[1] += b[j] * this.scale;
      flux[2] -= f[size - N + j] * this.scale;
    }
    this.stats = { rooms: stats, mean: mean / size, low: low / size, flux };
    return true;
  }
  // Interpolate only between opposite faces of the current cell. At a solid
  // wall its normal component decays to zero, even near a high-speed doorway.
  sample(x, z, out) {
    const u = (x + 6) / H,
      v = (z + 4.5) / H;
    if (u < 0 || u >= N || v < 0 || v >= M) return false;
    const a = Math.floor(u),
      b = Math.floor(v),
      i = b * N + a;
    const [l, r, n, s] = this.faces;
    out.x = (l[i] + (r[i] - l[i]) * (u - a)) * this.scale;
    out.z = (n[i] + (s[i] - n[i]) * (v - b)) * this.scale;
    return true;
  }
  advance(point, dt, velocity) {
    // Bound the displacement by a fraction of a cell and re-sample at crossings.
    while (dt > 1e-8) {
      if (!this.sample(point.x, point.z, velocity)) return false;
      const step = Math.min(dt, this.substep);
      point.x += velocity.x * step;
      point.z += velocity.z * step;
      dt -= step;
    }
    return this.sample(point.x, point.z, velocity);
  }
}
