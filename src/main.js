import './style.css';
import { HouseScene } from './scene.js';

const state = {
  feature: 'overview',
  hour: 10,
  weather: 'sunny',
  gasLeak: false,
  windowOpen: false,
  smartMode: 'home',
  roofVisible: false,
};

const featureLabels = {
  overview: '住宅全景',
  safety: '安全 · 燃气泄漏联动',
  comfort: '舒适 · 采光与通风',
  green: '绿色 · 光伏能源流',
  smart: '智慧 · 家庭场景模式',
};

const doorStatus = document.querySelector('#door-status');
let doorTimer;
const scene = new HouseScene(document.querySelector('#scene'), {
  onResidentChange: updateResidentPanel,
  onSelect: ({ name, description, status, isDoor }) => {
    clearTimeout(doorTimer);
    doorStatus.hidden = !isDoor;
    if (isDoor) {
      doorStatus.textContent = `${name} · ${status}`;
      doorTimer = setTimeout(() => {
        doorStatus.hidden = true;
      }, 1800);
    }
    document.querySelector('#selected-name').textContent = status ? `${name} · ${status}` : name;
    document.querySelector('#selected-description').textContent = description;
  },
  onFps: (fps, stats) => {
    const display = document.querySelector('#fps');
    display.textContent = `${fps} fps · 平均 ${stats.average.toFixed(1)}`;
    display.title = [
      `统计时长 ${stats.elapsed.toFixed(1)} 秒，最低秒帧率 ${stats.minimum.toFixed(1)} fps`,
      `耗时超过 50 ms 的帧数 ${stats.slow}`,
      `主画面绘制 ${stats.calls} 次，三角形 ${stats.triangles} 个`,
      `渲染像素比 ${stats.ratio}，点击重新统计`,
    ].join('\n');
  },
  onWindowsSettled: () => {
    scene.refreshSelection();
    const label = document.querySelector('#window-status');
    if (label) label.textContent = scene.windowStatus;
    const path = document.querySelector('#air-path');
    if (path) path.textContent = scene.airflowOpen ? '可见' : '隐藏';
  },
});

function solarPower() {
  const sunlight = Math.max(0, Math.sin((Math.PI * (state.hour - 6)) / 12));
  return 4.8 * sunlight * (state.weather === 'sunny' ? 1 : 0.35);
}
function solarStats() {
  const generation = solarPower();
  const use = 2.2;
  return {
    generation,
    use,
    grid: Math.max(0, use - generation),
    surplus: Math.max(0, generation - use),
  };
}
function applyState() {
  scene.setSunHour(state.hour);
  scene.setGasLeak(state.gasLeak);
  scene.setAirflow(state.windowOpen || state.gasLeak);
  scene.setSolarPower(solarPower());
  scene.setSmartMode(state.smartMode);
  scene.setRoofVisible(state.roofVisible);
  scene.refreshSelection();
  updateRoofButton();
}

function updateRoofButton() {
  const roof = document.querySelector('#roof-toggle');
  roof.disabled = scene.walk.active;
  roof.textContent = scene.walk.active ? '屋顶已显示' : state.roofVisible ? '隐藏屋顶' : '显示屋顶';
  roof.setAttribute('aria-pressed', String(scene.roof.visible));
}

function updateHints() {
  const walking = scene.walk.active;
  document.querySelector('#stage-label').textContent = walking
    ? '第一人称漫游'
    : featureLabels[state.feature];
  document.querySelector('#scene-hint').textContent = walking
    ? 'WASD 移动 · 拖动转头 · 单击开关门 · Esc 退出'
    : state.feature === 'overview'
      ? '拖动场景以观察住宅布局'
      : `当前演示：${featureLabels[state.feature]}`;
}

document.querySelector('#fps').addEventListener('click', (event) => {
  scene.resetStats();
  event.currentTarget.textContent = '统计中…';
  event.currentTarget.title = '';
});
const walkButton = document.querySelector('#walk-toggle');
const compass = document.querySelector('.compass');
function orientCompass() {
  const yaw = scene.walk.active ? scene.walk.look.y : scene.controls.getAzimuthalAngle();
  compass.style.transform = `rotate(${yaw}rad)`;
}
scene.controls.addEventListener('change', orientCompass);
document.querySelector('#scene').addEventListener('pointermove', () => {
  if (scene.walk.active) orientCompass();
});
orientCompass();
const navControls = document.querySelector('#nav-controls');
const orbitTip = navControls.textContent;
function setWalking(active) {
  if (active === scene.walk.active) return;
  scene.setWalking(active);
  orientCompass();
  document.querySelector('#scene').classList.toggle('walking', active);
  walkButton.textContent = active ? '退出漫游' : '第一人称漫游';
  walkButton.setAttribute('aria-pressed', String(active));
  navControls.textContent = active
    ? '单击门扇开关门。W / S 前进后退，A / D 左右平移。按住鼠标左键拖动转头，Esc 退出。'
    : orbitTip;
  updateHints();
  updateRoofButton();
}

function metric(label, value, unit = '') {
  return `<div class="metric"><span>${label}</span><strong>${value}</strong><small>${unit}</small></div>`;
}
function status(label, value, tone = '') {
  return `<li><span>${label}</span><strong class="${tone}">${value}</strong></li>`;
}
function panelHtml() {
  if (state.feature === 'overview')
    return `
    <h1 class="panel-title">一栋会回应的家</h1>
    <p class="panel-lead">以住宅空间为载体，展示安全、舒适、绿色、智慧四类居住体验。选择左侧功能，独立触发每个演示。</p>
    <div class="section-label">居民 Brian · <span id="resident-status" role="status"></span></div>
    <button class="action-button secondary" type="button" data-action="resident" disabled>加载人物中</button>
    <div class="section-label">场景概览</div>
    <div class="metric-grid">${metric('室内空间', '5', '个主要区域')}${metric('交互演示', '4', '类功能')}${metric('当前时间', `${state.hour}:00`)}${metric('太阳能', solarPower().toFixed(1), 'kW')}</div>
    <div class="section-label">推荐演示顺序</div>
    <ul class="status-list">${status('01 安全', '报警与自动关阀')}${status('02 舒适', '日照与气流')}${status('03 绿色', '光伏与电能流')}${status('04 智慧', '场景联动')}</ul>
    <p class="info-note">三维场景为课程示意模型。数值采用可重复的简化模拟，用于解释交互关系。</p>`;
  if (state.feature === 'safety')
    return `
    <h1 class="panel-title">燃气泄漏联动</h1>
    <p class="panel-lead">模拟厨房燃气泄漏。报警器定位风险，燃气阀关闭，通风路径随即显示。</p>
    <div class="metric-grid">${metric('报警器', state.gasLeak ? '报警' : '正常')}${metric('燃气阀', state.gasLeak ? '关闭' : '开启')}</div>
    <div class="section-label">情景操作</div>
    <button class="action-button ${state.gasLeak ? 'secondary' : 'danger'}" data-action="toggle-gas" type="button">${state.gasLeak ? '解除报警并恢复' : '触发燃气泄漏'}</button>
    <div class="section-label">联动状态</div>
    <ul class="status-list">${status('厨房风险位置', state.gasLeak ? '已高亮' : '无异常', state.gasLeak ? 'warning' : 'good')}${status('声光报警', state.gasLeak ? '已触发' : '待机', state.gasLeak ? 'warning' : '')}${status('燃气阀门', state.gasLeak ? '自动关闭' : '正常开启', state.gasLeak ? 'warning' : '')}${status('自然通风', state.gasLeak ? '自动开启' : state.windowOpen ? '手动开启' : '关闭', state.gasLeak ? 'good' : '')}</ul>
    <p class="info-note">点击厨房的报警器或阀门，可以查看设备状态。此演示为教学模拟。</p>`;
  if (state.feature === 'comfort')
    return `
    <h1 class="panel-title">采光与自然通风</h1>
    <p class="panel-lead">通过时间和窗户状态，观察住宅内的阳光方向、阴影与空气流动。</p>
    <div class="range-row"><span>模拟时间</span><strong id="hour-value">${state.hour}:00</strong></div>
    <input id="hour-slider" type="range" min="6" max="18" step="1" value="${state.hour}" aria-label="模拟时间" />
    <div class="section-label">窗户控制</div>
    <button class="action-button secondary" data-action="toggle-window" type="button" ${state.gasLeak ? 'disabled' : ''}>${state.gasLeak ? '燃气报警中，自动通风' : state.windowOpen ? '关闭窗户与气流' : '打开窗户，查看气流'}</button>
    <div class="section-label">环境状态</div>
    <ul class="status-list">${status('当前时间', `${state.hour}:00`)}${status('自然采光', state.hour >= 8 && state.hour <= 16 ? '较充足' : '较弱')}
      <li><span>窗户</span><strong id="window-status">${scene.windowStatus}</strong></li>
      <li><span>通风路径</span><strong id="air-path">${scene.airflowOpen || scene.windowProgress > 0 ? '可见' : '隐藏'}</strong></li>
    </ul>
    <p class="info-note">光照按时间改变方向和强度；气流为路径示意，并非流体力学仿真。</p>`;
  if (state.feature === 'green') {
    const { generation, use, grid, surplus } = solarStats();
    return `
    <h1 class="panel-title">光伏与家庭用电</h1>
    <p class="panel-lead">室外光伏板的发电随日照变化。黄色光点表示电能流向住宅。</p>
    <div class="metric-grid">${metric('当前发电', generation.toFixed(1), 'kW')}${metric('家庭用电', use.toFixed(1), 'kW')}${metric('电网补充', grid.toFixed(1), 'kW')}${metric('剩余发电', surplus.toFixed(1), 'kW')}</div>
    <div class="range-row"><span>模拟时间</span><strong id="hour-value">${state.hour}:00</strong></div>
    <input id="hour-slider" type="range" min="6" max="18" step="1" value="${state.hour}" aria-label="模拟时间" />
    <div class="section-label">天气条件</div>
    <div class="segmented"><button data-action="weather-sunny" class="${state.weather === 'sunny' ? 'active' : ''}" type="button">晴天</button><button data-action="weather-cloudy" class="${state.weather === 'cloudy' ? 'active' : ''}" type="button">多云</button></div>
    <p class="info-note">简化模型：峰值功率 4.8 kW，多云时按晴天的 35% 计算；家庭用电固定 2.2 kW。数据仅用于展示变化关系。</p>`;
  }
  const modeName = { home: '回家', away: '离家', movie: '观影' }[state.smartMode];
  return `
    <h1 class="panel-title">家庭场景模式</h1>
    <p class="panel-lead">一次操作联动多台设备。切换生活场景，观察照明和窗帘的即时变化。</p>
    <div class="section-label">选择模式</div>
    <div class="segmented"><button data-action="mode-home" class="${state.smartMode === 'home' ? 'active' : ''}" type="button">回家</button><button data-action="mode-away" class="${state.smartMode === 'away' ? 'active' : ''}" type="button">离家</button><button data-action="mode-movie" class="${state.smartMode === 'movie' ? 'active' : ''}" type="button">观影</button></div>
    <div class="section-label">设备实时状态</div>
    <ul class="status-list">${status('当前模式', modeName)}${status('客厅照明', state.smartMode === 'away' ? '关闭' : state.smartMode === 'movie' ? '柔和' : '明亮')}${status('卧室照明', state.smartMode === 'away' ? '关闭' : state.smartMode === 'movie' ? '微亮' : '开启')}${status('智能窗帘', state.smartMode === 'home' ? '打开' : '关闭')}${status('厨房照明', state.smartMode === 'home' ? '开启' : '关闭')}</ul>
    <p class="info-note">点击客厅灯或窗帘，可查看对应设备的当前状态。</p>`;
}

function updateResidentPanel() {
  const resident = scene.resident;
  const button = document.querySelector('[data-action="resident"]');
  if (button) {
    button.disabled = !resident;
    button.textContent =
      resident?.action ?? (scene.residentUnavailable ? '请检查 brian.glb' : '加载人物中');
    document.querySelector('#resident-status').textContent =
      resident?.status ?? (scene.residentUnavailable ? '加载失败' : '加载中');
  }
  if (resident && scene.selectedInfo === resident.model.userData.info) scene.refreshSelection();
}

function renderPanel() {
  document.querySelector('#panel-content').innerHTML = panelHtml();
  updateResidentPanel();
}
function setFeature(feature) {
  state.feature = feature;
  if (feature !== 'overview' && state.roofVisible) {
    state.roofVisible = false;
    applyState();
  }
  document.querySelector('.detail-panel').scrollTop = 0;
  document
    .querySelectorAll('.nav-item')
    .forEach((button) => button.classList.toggle('active', button.dataset.feature === feature));
  updateHints();
  scene.focus(feature);
  renderPanel();
}
function reset() {
  setWalking(false);
  scene.resident?.reset();
  for (const door of scene.doors) door.reset();
  scene.renderer.shadowMap.needsUpdate = true;
  doorStatus.hidden = true;
  scene.selectedInfo = null;
  Object.assign(state, {
    hour: 10,
    weather: 'sunny',
    gasLeak: false,
    windowOpen: false,
    smartMode: 'home',
    roofVisible: false,
  });
  applyState();
  setFeature('overview');
  document.querySelector('#selected-name').textContent = '点击房屋中的物体';
  document.querySelector('#selected-description').textContent =
    '点击家具、设备或房间，可查看其作用与状态。';
}

document.querySelector('#feature-nav').addEventListener('click', (event) => {
  const button = event.target.closest('[data-feature]');
  if (button) setFeature(button.dataset.feature);
});
document.querySelector('#panel-content').addEventListener('click', (event) => {
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  if (action === 'resident') {
    scene.resident?.toggle();
    updateResidentPanel();
    return;
  }
  if (action === 'toggle-gas') state.gasLeak = !state.gasLeak;
  else if (action === 'toggle-window') state.windowOpen = !state.windowOpen;
  else if (action === 'weather-sunny') state.weather = 'sunny';
  else if (action === 'weather-cloudy') state.weather = 'cloudy';
  else if (action.startsWith('mode-')) state.smartMode = action.slice(5);
  applyState();
  renderPanel();
});
document.querySelector('#panel-content').addEventListener('input', (event) => {
  if (event.target.id !== 'hour-slider') return;
  state.hour = Number(event.target.value);
  applyState();
  document.querySelector('#hour-value').textContent = `${state.hour}:00`;
  const metrics = document.querySelectorAll('.metric strong');
  if (state.feature === 'green') {
    const { generation, use, grid, surplus } = solarStats();
    [generation, use, grid, surplus].forEach((value, index) => {
      metrics[index].textContent = value.toFixed(1);
    });
  }
  document.querySelectorAll('.status-list strong').forEach((item) => {
    if (item.parentElement.firstElementChild?.textContent === '当前时间')
      item.textContent = `${state.hour}:00`;
    if (item.parentElement.firstElementChild?.textContent === '自然采光')
      item.textContent = state.hour >= 8 && state.hour <= 16 ? '较充足' : '较弱';
  });
});
document.querySelector('#roof-toggle').addEventListener('click', () => {
  state.roofVisible = !state.roofVisible;
  applyState();
});
walkButton.addEventListener('click', () => setWalking(!scene.walk.active));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setWalking(false);
});
document.querySelector('#view-all').addEventListener('click', () => {
  setWalking(false);
  scene.focus('overview');
});
document.querySelector('#reset-all').addEventListener('click', reset);

applyState();
renderPanel();
