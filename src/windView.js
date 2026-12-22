import * as THREE from 'three';
import { FLOOR } from './modelKit.js';
import { WindField, N, M, H, LOW } from './wind.js';
import { options } from './panels.js';

const directions = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
const colors = [0xef9952, 0xf5c47b, 0x49cfbf, 0x138bbc, 0x214da0].map((n) => new THREE.Color(n));
const percent = (n) => (n * 100).toFixed(1) + '%';

function tracerColor(tracers, dead) {
  tracers.material.color.setHex(dead ? 0x085384 : 0xf2ffff);
}
function arrows() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.062);
  shape.lineTo(0.04, -0.062);
  shape.lineTo(-0.08, -0.24);
  shape.lineTo(0.5, 0);
  shape.lineTo(-0.08, 0.24);
  shape.lineTo(0.04, 0.062);
  shape.lineTo(-0.5, 0.062);
  const geo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.MeshBasicMaterial({
      color: 0xf2ffff,
      transparent: true,
      opacity: 0.98,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
    200,
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 32;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

export class WindView {
  constructor(scene) {
    this.scene = scene;
    this.field = new WindField();
    this.layer = new THREE.Group();
    this.layer.visible = false;
    scene.scene.add(this.layer);
    const map = (this.map = new THREE.DataTexture(
      new Uint8Array(N * M * 4),
      N,
      M,
      THREE.RGBAFormat,
    ));
    map.colorSpace = THREE.SRGBColorSpace;
    const surface = new THREE.Mesh(
      new THREE.PlaneGeometry(N * H, M * H),
      new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    surface.rotation.x = -Math.PI / 2;
    surface.position.y = FLOOR + 0.09;
    surface.renderOrder = 30;
    this.tracers = arrows();
    this.layer.add(surface, this.tracers);
    this.particles = Array.from({ length: 200 }, () => ({ age: 0, x: 0, z: 0 }));
    this.transform = new THREE.Object3D();
    this.velocity = {};
    this.labels = document.createElement('div');
    this.labels.className = 'climate-labels';
    this.labels.hidden = true;
    scene.container.appendChild(this.labels);
    this.tags = [
      [-4.0, -2.25],
      [0.25, -2.5],
      [-2.25, 2.55],
      [3.85, -2.5],
      [3.95, 2.28],
    ].map(([x, z]) => {
      const tag = document.createElement('span');
      tag.className = 'climate-tag wind-tag';
      this.labels.appendChild(tag);
      return { tag, point: new THREE.Vector3(x, FLOOR + 0.32, z) };
    });
    this.doors = scene.doors.filter((d) => !d.upper);
    this.reset();
    scene.controls.addEventListener('change', () => this.position());
    new ResizeObserver(() => this.position()).observe(scene.container);
  }
  reset() {
    this.bearing = 270;
    this.speed = 4;
    this.dead = false;
    this.showArrows = true;
    this.baseline = null;
    this.dirty = true;
    for (const p of this.particles) p.age = 0;
  }
  position() {
    if (!this.layer.visible) return;
    this.scene.camera.updateMatrixWorld();
    for (const { point, tag } of this.tags) {
      const p = point.clone().project(this.scene.camera);
      tag.hidden = Math.abs(p.z) > 1;
      tag.style.left = (1 + p.x) * 50 + '%';
      tag.style.top = (1 - p.y) * 50 + '%';
    }
  }
  get direction() {
    return directions[Math.round(this.bearing / 45) % 8] + '风';
  }
  panel() {
    return `<h1 class="panel-title">一楼自然通风</h1>
 <div class="wind-readout"><div>室内平均风速<b id="wind-mean">—</b></div><div>低风速面积占比<b id="wind-low">—</b></div></div>
 <label class="range-row" for="wind-bearing">室外来风方向<strong id="bearing-value"></strong></label>
 <input id="wind-bearing" type="range" min="0" max="360" step="5" value="${this.bearing}">
 <label class="range-row" for="wind-speed">室外风速<strong id="speed-value"></strong></label>
 <input id="wind-speed" type="range" min="0" max="8" step=".5" value="${this.speed}">
 <div class="section-label">通风开口 · 绿色表示已开启</div>
 ${options([['toggle-window', this.scene.airflowOpen ? '关闭双窗' : '打开双窗', this.scene.airflowOpen], ...this.doors.map((d, i) => ['wind-door-' + i, d.hinge.userData.info.name, d.open])])}
 <div id="wind-status" class="wind-note"></div>
 ${options([
   ['wind-heat', '风速分布', !this.dead],
   ['wind-dead', '通风死角', this.dead],
   ['wind-particles', '流动箭头', this.showArrows],
 ])}
 <div class="climate-scale wind-scale">${this.dead ? '橙色区域低于 0.10 m/s' : '橙色低于 0.10<span></span>蓝色 ≥ 0.50 m/s'}</div>

 <button type="button" class="action-button secondary" data-action="wind-save">记录当前方案作对照</button>
 <div id="wind-difference" class="wind-note" aria-live="polite"></div>
 <div id="wind-rooms"></div>
 <p class="info-note">二维稳态风场示意。风向指风吹来的方向，箭头表示空气流向。按门窗与隔墙计算，不含机械送风、家具和热浮力。低风速区是潜在通风死角。</p>`;
  }
  action(action) {
    if (action.startsWith('wind-door-')) {
      const door = this.doors[Number(action.at(-1))];
      door.open = !door.open;
      door.blocked = false;
    } else if (action === 'wind-particles') this.showArrows = !this.showArrows;
    else if (action === 'wind-dead' || action === 'wind-heat') this.dead = action === 'wind-dead';
    else if (action === 'wind-save' && this.field.stats)
      this.baseline = { low: this.field.stats.low, desc: this.description() };
    this.dirty = true;
  }
  description() {
    const open = this.doors.filter((d) => d.open).map((d) => d.hinge.userData.info.name);
    return [
      this.bearing + '°',
      this.speed + ' m/s',
      this.scene.airflowOpen ? '开窗' : '关窗',
      ...open,
    ].join(' · ');
  }
  update(active, delta) {
    if (active !== this.layer.visible) {
      this.layer.visible = active;
      this.labels.hidden = !active;
      this.dirty = true;
      this.position();
    }
    if (!active) return;
    const scene = this.scene;
    const threshold = (d) => d.progress >= 0.8;
    const open = (name) => threshold(this.doors.find((d) => d.hinge.userData.info.name === name));
    const config = {
      bearing: this.bearing,
      speed: this.speed * scene.windowProgress,
      windows: scene.windowProgress > 0,
      entry: threshold(scene.entryDoor),
      bed: open('卧室门'),
      bath: open('卫生间门'),
    };
    const changed = this.field.update(config);
    const moving =
      scene.windowProgress !== Number(scene.airflowOpen) ||
      this.doors.some((d) => d.progress !== Number(d.open));
    const label =
      Number(moving) +
      2 * Number(this.doors.some((d) => d.blocked)) +
      4 * Number(scene.airflowOpen) +
      this.doors.reduce((mask, d, i) => mask + (d.open ? 8 << i : 0), 0);
    if (changed || this.dirty || this.label !== label) {
      this.label = label;
      this.dirty = false;
      this.paint(moving);
    }
    this.animate(Math.min(0.08, delta));
  }
  paint(moving) {
    const { stats, speed } = this.field;
    const color = new THREE.Color();
    const data = this.map.image.data;
    this.map.magFilter = this.map.minFilter = this.dead ? THREE.NearestFilter : THREE.LinearFilter;
    for (let i = 0; i < speed.length; i++) {
      const v = speed[i];
      if (v < LOW) color.lerpColors(colors[0], colors[1], v / LOW);
      else if (v < 0.25) color.lerpColors(colors[2], colors[3], (v - LOW) / 0.15);
      else color.lerpColors(colors[3], colors[4], Math.min(1, (v - 0.25) / 0.25));
      const j = ((M - 1 - Math.floor(i / N)) * N + (i % N)) * 4;
      const rgb = color.getHex();
      data[j] = rgb >> 16;
      data[j + 1] = (rgb >> 8) & 255;
      data[j + 2] = rgb & 255;
      data[j + 3] = this.dead ? (v < LOW ? 185 : 0) : v < LOW ? 137 : 196;
    }
    this.map.needsUpdate = true;
    for (const [i, row] of stats.rooms.entries()) {
      const { tag } = this.tags[i];
      tag.textContent =
        row.name + '  ' + (this.dead ? percent(row.low) : row.mean.toFixed(2) + ' m/s');
      tag.style.borderLeftColor = row.mean < LOW ? '#ffc47a' : '#59e8dc';
    }
    const el = (id) => document.getElementById(id);
    if (!el('wind-mean')) return;
    el('wind-mean').textContent = stats.mean.toFixed(2) + ' m/s';
    el('wind-low').textContent = percent(stats.low);
    el('bearing-value').textContent = this.direction + ' · ' + this.bearing + '°';
    el('speed-value').textContent = this.speed.toFixed(1) + ' m/s';
    const button = (action) => document.querySelector('[data-action="' + action + '"]');
    button('wind-save').disabled = moving;
    this.doors.forEach((d, i) => {
      const b = button('wind-door-' + i);
      b.classList.toggle('active', d.open);
      b.setAttribute('aria-pressed', String(d.open));
    });
    const status = this.doors.some((d) => d.blocked)
      ? '门扇受阻，请移开'
      : moving
        ? '正在调整门窗…'
        : !this.scene.airflowOpen
          ? '窗户已关，未形成穿堂风'
          : !this.speed
            ? '室外无风'
            : stats.mean < 0.001
              ? '开口压差很小，可改变风向或打开入户门'
              : ['客厅西窗', '厨房北窗', '入户门']
                  .map((name, i) =>
                    Math.abs(stats.flux[i]) < 0.0001
                      ? ''
                      : name + (stats.flux[i] > 0 ? '进风' : '排风'),
                  )
                  .filter(Boolean)
                  .join(' · ');
    el('wind-status').textContent = status;
    tracerColor(this.tracers, this.dead);
    el('wind-rooms').innerHTML = stats.rooms
      .map(
        (row) =>
          `<div class="room-reading">${row.name}<span><i style="width:${100 * row.low}%;background:#da873d"></i></span><b>${percent(row.low)}</b></div>`,
      )
      .join('');
    el('wind-rooms').insertAdjacentHTML(
      'afterbegin',
      '<div class="wind-note">各房间低风速面积占比</div>',
    );
    if (this.baseline) {
      const diff = (stats.low - this.baseline.low) * 100;
      el('wind-difference').textContent =
        '对照方案 ' +
        this.baseline.desc +
        '（' +
        percent(this.baseline.low) +
        '）。当前低风速占比' +
        (Math.abs(diff) < 0.05
          ? '不变'
          : (diff < 0 ? '减少' : '增加') + Math.abs(diff).toFixed(1) + ' 个百分点') +
        '。';
    } else el('wind-difference').textContent = '可先关窗记录，再开窗比较低风速面积。';
  }
  animate(dt) {
    const { field, tracers, transform, velocity } = this;
    const seeds = field.seeds;
    tracers.visible = this.showArrows && seeds.length > 0;
    if (!tracers.visible) {
      tracers.count = 0;
      return;
    }
    let count = 0;
    const limit = Math.min(200, Math.ceil(seeds.length * 0.24));
    for (let i = 0; i < limit; i++) {
      const p = this.particles[i];
      p.age -= dt;
      if (
        p.age <= 0 ||
        !field.advance(p, dt, velocity) ||
        Math.hypot(velocity.x, velocity.z) < 0.016
      ) {
        const k = seeds[Math.floor(Math.random() * seeds.length)];
        p.x = ((k % N) + Math.random()) * H - 6;
        p.z = (Math.floor(k / N) + Math.random()) * H - 4.5;
        p.age = 1.8 + Math.random() * 5;
        field.sample(p.x, p.z, velocity);
      }
      const v = Math.hypot(velocity.x, velocity.z);
      if (v < 0.016) continue;
      transform.position.set(p.x, FLOOR + 0.14, p.z);
      transform.scale.set(0.14 + Math.min(0.24, v * 0.5), 1, 0.23);
      transform.rotation.y = -Math.atan2(velocity.z, velocity.x);
      transform.updateMatrix();
      tracers.setMatrixAt(count++, transform.matrix);
    }
    tracers.count = count;
    tracers.instanceMatrix.needsUpdate = true;
  }
}
