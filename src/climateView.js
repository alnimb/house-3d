import { WindView } from './windView.js';
import * as THREE from 'three';
import { Climate, rooms, metrics, field } from './climate.js';
import { FLOOR } from './modelKit.js';

const palette = ['#2169ed', '#28c7eb', '#ffdf58', '#ff8935', '#e53137'];
const stops = palette.map((color) => new THREE.Color(color));
function colorAt(color, value, scale) {
  const t = THREE.MathUtils.clamp((value - scale.min) / (scale.max - scale.min), 0, 1) * 4;
  const i = Math.min(3, Math.floor(t));
  return color.lerpColors(stops[i], stops[i + 1], t - i);
}

export class ClimateView {
  constructor(scene, state) {
    this.scene = scene;
    this.state = state;
    this.model = new Climate();
    this.wind = new WindView(scene);
    this.fanRunning = false;
    this.metric = 'temperature';
    this.layer = new THREE.Group();
    this.layer.visible = false;
    scene.scene.add(this.layer);
    this.labels = document.createElement('div');
    this.labels.className = 'climate-labels';
    this.labels.hidden = true;
    scene.container.appendChild(this.labels);
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      toneMapped: false,
    });
    this.surfaces = rooms.map(([name, l, r, b, f]) => {
      const geo = new THREE.PlaneGeometry(r - l - 0.06, f - b - 0.06, 18, 14);
      geo.setAttribute(
        'color',
        new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3),
      );
      const mesh = new THREE.Mesh(geo, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((l + r) / 2, FLOOR + 0.04, (b + f) / 2);
      this.layer.add(mesh);
      const tag = document.createElement('span');
      tag.className = 'climate-tag';
      this.labels.appendChild(tag);
      return { name, mesh, tag };
    });
    this.elapsed = 0;
    scene.controls.addEventListener('change', () => this.position());
    new ResizeObserver(() => this.position()).observe(scene.container);
  }

  position() {
    if (!this.layer.visible) return;
    this.scene.camera.updateMatrixWorld();
    for (const { mesh, tag } of this.surfaces) {
      const point = mesh.position.clone().project(this.scene.camera);
      tag.hidden = Math.abs(point.z) > 1;
      tag.style.left = (1 + point.x) * 50 + '%';
      tag.style.top = (1 - point.y) * 50 + '%';
    }
  }

  update(delta) {
    const { scene, state, model } = this;
    if (state.gasLeak && model.excess) model.reset();
    const wind =
      state.feature === 'comfort' && state.windView && !scene.roof.visible && !state.gasLeak;
    this.wind.update(wind, delta);
    scene.airDots.visible = !wind && scene.windowProgress > 0;
    scene.freshDots.visible = !wind && model.running;
    const show =
      !wind &&
      state.feature === 'comfort' &&
      !scene.roof.visible &&
      !state.gasLeak &&
      !!this.metric;
    if (this.layer.visible !== show) {
      this.layer.visible = show;
      this.labels.hidden = !show;
      this.position();
    }
    this.elapsed += delta;
    const opening = scene.windowProgress;
    if (this.elapsed < 0.1) return;
    if (model.excess) {
      model.advance(this.elapsed, opening);
      this.dirty = true;
    }
    this.elapsed = 0;
    if (this.fanRunning !== model.running) {
      this.fanRunning = model.running;
      this.onFanChange?.();
      scene.fanLed.material.emissive.setHex(model.running ? 0x00ffc4 : 0x000000);
      scene.refreshSelection();
    }
    if (
      state.feature === 'comfort' &&
      (this.dirty || this.opening !== opening || this.hour !== state.hour)
    )
      this.paint();
  }

  paint() {
    const { state, scene, model } = this;
    this.opening = scene.windowProgress;
    this.hour = state.hour;
    this.dirty = false;
    const fan = document.querySelector('#fresh-status');
    if (!fan) return;
    fan.textContent = state.gasLeak
      ? '燃气演练优先'
      : model.running
        ? '自动送风中'
        : model.completed
          ? '已达目标 · 待机'
          : '自动待机';
    const kitchen = model.sample('厨房', state.hour, this.opening);
    document.querySelector('#fresh-reading').textContent =
      '厨房 PM2.5 ' + Math.round(kitchen.pm) + ' μg/m³ · CO₂ ' + Math.round(kitchen.co2) + ' ppm';
    if (!this.metric) return;
    const scale = metrics[this.metric];
    const color = new THREE.Color();
    for (const { name, mesh, tag } of this.surfaces) {
      const value = model.sample(name, state.hour, this.opening)[this.metric];
      const text = value.toFixed(scale.digits);
      const { uv, color: rgb } = mesh.geometry.attributes;
      for (let i = 0; i < uv.count; i++) {
        const sample = field(
          name,
          this.metric,
          value,
          uv.getX(i) * 2 - 1,
          1 - uv.getY(i) * 2,
          this.opening,
        );
        colorAt(color, sample, scale);
        rgb.setXYZ(i, color.r, color.g, color.b);
      }
      rgb.needsUpdate = true;
      tag.textContent = name + '  ' + text + scale.unit;
      const tint = '#' + colorAt(color, value, scale).getHexString();
      tag.style.borderLeftColor = tint;
      const row = document.querySelector('[data-room="' + name + '"]');
      row.querySelector('b').textContent = text;
      const bar = row.querySelector('i');
      bar.style.backgroundColor = tint;
      bar.style.width =
        100 * THREE.MathUtils.clamp((value - scale.min) / (scale.max - scale.min), 0, 1) + '%';
    }
  }

  panel() {
    const scale = metrics[this.metric];
    const { state } = this;
    return `<div class="climate-panel">
      <div class="section-label">房间热力图 <button type="button" data-action="heat-toggle">${scale ? '隐藏图层' : '显示图层'}</button></div>
      <div class="segmented">${Object.entries(metrics)
        .map(
          ([key, m]) =>
            `<button type="button" data-action="heat-${key}" aria-pressed="${key === this.metric}" class="${key === this.metric ? 'active' : ''}">${m.label}</button>`,
        )
        .join('')}</div>
      ${
        scale
          ? `<div class="climate-scale">${scale.min}<span style="background:linear-gradient(90deg,${palette.join(',')})"></span>${scale.max} ${scale.unit}</div>
      ${rooms.map(([name]) => `<div class="room-reading" data-room="${name}">${name}<span><i></i></span><b></b></div>`).join('')}`
          : ''
      }
      <div class="section-label">过滤新风机 <strong id="fresh-status"></strong></div>
      <div id="fresh-reading"></div>
      <button type="button" class="action-button" data-action="cook" ${state.gasLeak ? 'disabled' : ''}>${state.gasLeak ? '请先解除燃气报警' : '模拟烹饪 · 观察自动新风'}</button>
      <p class="info-note">房间中心为模拟读数。烹饪后，薄荷绿粒子表示过滤送风，蓝色粒子表示开窗通风。数值与时间均为教学示意。</p>
    </div>`;
  }
}
