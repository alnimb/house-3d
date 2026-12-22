import './style.css';
import { HouseScene } from './scene.js';
import { simulateDay } from './energy.js';
import { drawChart, energyPanel, energyReadings } from './energyView.js';
import { ClimateView } from './climateView.js';
import { levels, inspectComponent, EXIT_Z } from './safety.js';

const state = {
  ac: true,
  feature: 'overview',
  hour: 10,
  weather: 'sunny',
  gasLeak: false,
  windowOpen: false,
  smartMode: 'home',
  roofVisible: true,
};

const featureLabels = {
  overview: '住宅全景',
  safety: '安全 · 燃气泄漏联动',
  comfort: '舒适 · 环境分析',
  green: '绿色 · 光伏能源流',
  smart: '智慧 · 家庭场景模式',
};

const doorStatus = document.querySelector('#door-status');
let doorTimer;
const scene = new HouseScene(document.querySelector('#scene'), {
  onResidentChange: updateResidentPanel,
  onSelect: ({ name, description, status, isDoor, safety, reveal }) => {
    clearTimeout(doorTimer);
    doorStatus.hidden = !isDoor;
    if (isDoor) {
      doorStatus.textContent = `${name} · ${status}`;
      doorTimer = setTimeout(() => {
        doorStatus.hidden = true;
      }, 1800);
    }
    document.querySelector('#selected-name').textContent = status ? `${name} · ${status}` : name;
    document.querySelector('#selected-description').textContent = safety
      ? '功能 · ' + description
      : description;
    document.querySelector('#component-details').hidden = !safety;
    if (safety) {
      const badge = document.querySelector('#selected-level');
      badge.className = 'level ' + safety.level;
      badge.textContent = levels[safety.level];
      document.querySelector('#selected-maintenance').textContent =
        '维护建议 · ' + safety.maintenance;
    }
    if (reveal) document.querySelector('.selection-card').scrollIntoView({ block: 'nearest' });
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
  onExitChange: updateResponse,
  onWindowsSettled: () => {
    updateResponse();
    scene.refreshSelection();
    const label = document.querySelector('#window-status');
    if (label) label.textContent = scene.windowStatus;
    const path = document.querySelector('#air-path');
    if (path) path.textContent = scene.airflowOpen ? '可见' : '隐藏';
  },
});

const climate = new ClimateView(scene, state);
scene.climateView = climate;
const leakPin = document.querySelector('#leak-pin');
const exitPin = document.querySelector('#exit-pin');
const projected = scene.camera.position.clone();
function positionPins() {
  const visible = state.gasLeak && !scene.roof.visible && state.feature === 'safety';
  // OrbitControls emits change before the next render updates the camera matrices.
  if (visible) scene.camera.updateMatrixWorld();
  function pin(element, show, x, y, z) {
    element.hidden = !show;
    if (!show) return;
    projected.set(x, y, z).project(scene.camera);
    element.hidden = Math.abs(projected.z) > 1;
    element.style.left = (1 + projected.x) * 50 + '%';
    element.style.top = (1 - projected.y) * 50 + '%';
  }
  pin(leakPin, visible, 3.45, 1.7, -3.98);
  pin(exitPin, visible && scene.route.visible, 0, 0.08, EXIT_Z);
}
scene.controls.addEventListener('change', positionPins);
new ResizeObserver(positionPins).observe(scene.container);

function updateResponse() {
  positionPins();
  const output = document.querySelector('#response-status');
  if (!output) return;
  const exit = scene.entryDoor;
  output.textContent = [
    scene.windowProgress === 1 ? '窗户已开启' : '正在开窗',
    exit.blocked ? '门扇受阻，请退开' : scene.route.visible ? '出口已打开' : '入户门开启中',
  ].join(' · ');
  document.querySelector('#route-status').textContent = scene.route.visible
    ? '沿绿色箭头从客餐厅经入户门撤至室外'
    : '等待出口打开后显示疏散路线';
}

const chart = document.querySelector('#energy-chart');
let day;
function updateEnergy() {
  day = simulateDay({ ...state, fan: climate.model.running });
  scene.setEnergy(day.hours[state.hour]);
  chart.hidden = state.feature !== 'green' || scene.walk.active;
  if (!chart.hidden) chart.innerHTML = drawChart(day, state.hour);
  const readings = document.querySelector('#energy-readings');
  if (readings) readings.innerHTML = energyReadings(day, state.hour);
  if (scene.selectedInfo === scene.battery.userData.info) scene.refreshSelection();
}
climate.onFanChange = updateEnergy;
function applyState() {
  scene.setSunHour(state.hour, state.weather);
  scene.setGasLeak(state.gasLeak);
  scene.setAirflow(state.windowOpen || state.gasLeak);
  updateEnergy();
  scene.setSmartMode(state.smartMode);
  scene.setRoofVisible(state.roofVisible);
  scene.refreshSelection();
  updateRoofButton();
  positionPins();
}

function updateRoofButton() {
  const roof = document.querySelector('#roof-toggle');
  roof.disabled = scene.walk.active;
  roof.textContent = scene.walk.active ? '屋顶已显示' : state.roofVisible ? '隐藏屋顶' : '显示屋顶';
  roof.setAttribute('aria-pressed', String(scene.roof.visible));
}

scene.walk.onLevelChange = updateHints;
function updateHints() {
  const walking = scene.walk.active;
  document.querySelector('#stage-label').textContent = walking
    ? '第一人称 · ' + { ground: '一楼', stairs: '楼梯', upper: '二楼' }[scene.walk.level]
    : featureLabels[state.feature];
  document.querySelector('#scene-hint').textContent = walking
    ? {
        ground: '单击开门 · 进门左转上楼 · WASD 移动',
        stairs: '沿扶手走到平台 · 拖动转头',
        upper: '沿原楼梯下楼 · 起居厅通往阳台',
      }[scene.walk.level]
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
  updateEnergy();
  positionPins();
  orientCompass();
  document.querySelector('#scene').classList.toggle('walking', active);
  walkButton.textContent = active ? '退出漫游' : '第一人称漫游';
  walkButton.setAttribute('aria-pressed', String(active));
  navControls.textContent = active
    ? '单击开门，进门左转沿楼梯上楼，原路可下楼。W / S 前进后退，A / D 左右平移。按住鼠标左键拖动转头，Esc 退出。'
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
function safetyPanel() {
  const leak = state.gasLeak;
  function device(name, label, value) {
    const { level } = inspectComponent(name, leak);
    return `<button type="button" class="device-row" data-action="inspect" data-component="${name}">
      <strong>${label}</strong><span>${value}</span><span class="level ${level}">${levels[level]}</span>
    </button>`;
  }
  return `
    <h1 class="panel-title">燃气泄漏联动</h1>
    <div class="level-key">${Object.entries(levels)
      .map(([key, label]) => `<span class="level ${key}">${label}</span>`)
      .join('')}</div>
    <button class="action-button ${leak ? 'secondary' : 'danger'}" data-action="toggle-gas" type="button">${leak ? '解除报警并恢复' : '触发燃气泄漏'}</button>
    ${
      leak
        ? `<div class="segmented safety-views">
      <button type="button" data-action="view-kitchen">定位报警点</button>
      <button type="button" data-action="view-route">查看疏散路线</button>
    </div>`
        : ''
    }
    <div class="section-label">厨房构件 · 点击查看维护建议</div>
    ${device('厨房操作台', '灶具接口', leak ? '泄漏' : '密封')}
    ${device('燃气报警器', '燃气报警器', leak ? '报警中' : '监测中')}
    ${device('燃气阀门', '燃气阀门', leak ? '已切断' : '已开启')}
    ${
      leak
        ? `<div class="section-label">处置过程 · 模拟演练</div>
      <ol class="response" aria-live="polite">
        <li>厨房灶具接口泄漏，报警器发出预警</li>
        <li>燃气阀门自动关闭，切断供气</li>
        <li id="response-status"></li>
        <li id="route-status"></li>
        <li>居民 Brian · <strong id="evacuation-status"></strong></li>
      </ol>`
        : '<p class="info-note">点击三维构件可查看详情。触发演练后，红圈标出泄漏点，绿色箭头指向室外。</p>'
    }`;
}

function panelHtml() {
  if (state.feature === 'overview')
    return `
    <h1 class="panel-title">一栋会回应的家</h1>
    <p class="panel-lead">以住宅空间为载体，展示安全、舒适、绿色、智慧四类居住体验。选择左侧功能，独立触发每个演示。</p>
    <div class="section-label">光影预览 · ${state.weather === 'sunny' ? '晴天' : '多云'}</div>
    <div class="segmented">${[
      [7, '晨光'],
      [12, '正午'],
      [17, '夕照'],
      [21, '夜景'],
    ]
      .map(
        ([h, label]) =>
          `<button type="button" data-action="light-${h}" title="${h}:00" aria-pressed="${state.hour === h}" class="${state.hour === h ? 'active' : ''}">${label}</button>`,
      )
      .join('')}</div>
    <div class="section-label">居民 Brian · <span id="resident-status" role="status"></span></div>
    <button class="action-button secondary" type="button" data-action="resident" disabled>加载人物中</button>
    <div class="section-label">场景概览</div>
    <div class="metric-grid">${metric('建筑楼层', '2', '层住宅')}${metric('占地面积', '147', 'm²')}${metric('交互演示', '4', '类功能')}${metric('当前时间', `${state.hour}:00`)}</div>
    <div class="section-label">二层空间</div>
    <ul class="status-list">${status('一楼', '客厅 · 餐厅 · 厨房 · 卫生间')}${status('二楼', '主卧 · 书房 · 起居厅 · 卫生间')}${status('户外', '阳台 · 庭院 · 光伏屋顶')}</ul>
    <div class="segmented">
      <button type="button" data-action="focus-first-floor">查看一楼视角</button>
      <button type="button" data-action="focus-second-floor">查看二楼视角</button>
    </div>
    <div class="section-label">推荐演示顺序</div>
    <ul class="status-list">${status('01 安全', '报警与自动关阀')}${status('02 舒适', '日照与气流')}${status('03 绿色', '光伏与电能流')}${status('04 智慧', '场景联动')}</ul>
    <p class="info-note">三维场景为课程示意模型。数值采用可重复的简化模拟，用于解释交互关系。</p>`;
  if (state.feature === 'safety') return safetyPanel();
  if (state.feature === 'comfort')
    return `
    <h1 class="panel-title">采光与室内环境</h1>
    <div class="range-row"><span>模拟时间</span><strong id="hour-value">${state.hour}:00</strong></div>
    <input id="hour-slider" type="range" min="0" max="23" step="1" value="${state.hour}" aria-label="模拟时间" />
    <button class="action-button secondary" data-action="toggle-window" type="button" ${state.gasLeak ? 'disabled' : ''}>${state.gasLeak ? '燃气报警中，自动通风' : state.windowOpen ? '关闭窗户与气流' : '打开窗户，查看气流'}</button>
    <ul class="status-list">
      <li><span>窗户</span><strong id="window-status">${scene.windowStatus}</strong></li>
      <li><span>开窗气流</span><strong id="air-path">${scene.airflowOpen || scene.windowProgress > 0 ? '可见' : '隐藏'}</strong></li>
    </ul>
    ${climate.panel()}`;
  if (state.feature === 'green') return energyPanel(state, day);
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
  const evacuation = document.querySelector('#evacuation-status');
  if (evacuation) {
    evacuation.textContent =
      resident?.status ??
      (scene.residentUnavailable ? '模型加载失败，无法演示撤离' : '等待人物加载');
    evacuation.classList.toggle('arrived', !!resident && !resident.moving);
  }
  exitPin.textContent = resident?.evacuation && !resident.moving ? 'Brian 已撤离' : '室外出口';
  const button = document.querySelector('[data-action="resident"]');
  if (button) {
    button.disabled = !resident || state.gasLeak;
    button.textContent =
      resident?.action ?? (scene.residentUnavailable ? '请检查 brian.glb' : '加载人物中');
    document.querySelector('#resident-status').textContent =
      resident?.status ?? (scene.residentUnavailable ? '加载失败' : '加载中');
  }
  if (resident && scene.selectedInfo === resident.model.userData.info) scene.refreshSelection();
}

function renderPanel() {
  document.querySelector('#panel-content').innerHTML = panelHtml();
  if (state.feature === 'comfort') climate.paint();
  updateResponse();
  updateResidentPanel();
}
function setFeature(feature) {
  state.feature = feature;
  updateEnergy();
  state.roofVisible = feature === 'overview';
  scene.setRoofVisible(state.roofVisible);
  updateRoofButton();
  document.querySelector('.detail-panel').scrollTop = 0;
  document
    .querySelectorAll('.nav-item')
    .forEach((button) => button.classList.toggle('active', button.dataset.feature === feature));
  updateHints();
  scene.focus(feature === 'safety' && state.gasLeak ? 'evacuation' : feature);
  positionPins();
  renderPanel();
}
function reset() {
  climate.metric = 'temperature';
  climate.model.reset();
  setWalking(false);
  scene.setGasLeak(false);
  scene.resident?.reset();
  for (const door of scene.doors) door.reset();
  scene.renderer.shadowMap.needsUpdate = true;
  doorStatus.hidden = true;
  scene.selectedInfo = null;
  Object.assign(state, {
    ac: true,
    hour: 10,
    weather: 'sunny',
    gasLeak: false,
    windowOpen: false,
    smartMode: 'home',
    roofVisible: true,
  });
  applyState();
  setFeature('overview');
  document.querySelector('#component-details').hidden = true;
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
  if (action.startsWith('light-')) {
    state.hour = Number(action.slice(6));
    applyState();
    renderPanel();
    return;
  }
  if (action === 'resident') {
    scene.resident?.toggle();
    updateResidentPanel();
    return;
  }
  if (action === 'focus-first-floor' || action === 'focus-second-floor') {
    setWalking(false);
    state.roofVisible = false;
    scene.setRoofVisible(false);
    scene.focus(action === 'focus-first-floor' ? 'first' : 'second');
    updateRoofButton();
    return;
  }
  if (action === 'inspect') {
    const name = event.target.closest('[data-component]').dataset.component;
    scene.selectedInfo = scene.selectables.find(
      (obj) => obj.userData.info.name === name,
    ).userData.info;
    scene.refreshSelection(true);
    return;
  }
  if (action === 'toggle-gas' || action === 'view-route' || action === 'view-kitchen') {
    if (action === 'toggle-gas') state.gasLeak = !state.gasLeak;
    setWalking(false);
    state.roofVisible = false;
    applyState();
    scene.focus(state.gasLeak && action !== 'view-kitchen' ? 'evacuation' : 'safety');
    renderPanel();
    document.querySelector('.detail-panel').scrollTop = 0;
    return;
  }
  if (action.startsWith('heat-') || action === 'cook') {
    if (action === 'cook') {
      if (state.gasLeak) return;
      climate.model.cooking(scene.windowProgress);
      climate.metric = 'pm';
    } else if (action === 'heat-toggle') {
      if (climate.metric) {
        climate.previousMetric = climate.metric;
        climate.metric = null;
      } else climate.metric = climate.previousMetric ?? 'temperature';
    } else climate.metric = action.slice(5);
    if (climate.metric) {
      setWalking(false);
      state.roofVisible = false;
      scene.setRoofVisible(false);
      updateRoofButton();
      scene.focus('comfort');
    }
    renderPanel();
    return;
  }
  if (action === 'toggle-window') state.windowOpen = !state.windowOpen;
  else if (action === 'energy-ac') state.ac = !state.ac;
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
  setFeature('overview');
});
document.querySelector('#reset-all').addEventListener('click', reset);

applyState();
renderPanel();
