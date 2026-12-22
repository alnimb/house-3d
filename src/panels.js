import { cuts } from './analysis.js';
export function options(rows) {
  return (
    '<div class="segmented">' +
    rows
      .map(
        ([action, label, active, disabled]) =>
          '<button type="button" data-action="' +
          action +
          '" class="' +
          (active ? 'active' : '') +
          '" ' +
          (disabled ? 'disabled' : '') +
          '>' +
          label +
          '</button>',
      )
      .join('') +
    '</div>'
  );
}
export function analysisPanel(scene, state) {
  const r = scene.resident,
    off = !r || state.gasLeak;
  const { axis, offset, level, trail } = state;
  return (
    '<h1 class="panel-title">空间分析</h1>' +
    options([
      ['activity', '活动热力图', !state.section],
      ['section', '建筑剖切', state.section],
    ]) +
    (state.section
      ? '<div class="section-label">剖切方向</div>' +
        options(
          Object.keys(cuts).map((k, i) => [
            'cut-' + k,
            ['X 左右', 'Y 高低', 'Z 前后'][i],
            axis === k,
          ]),
        ) +
        (axis
          ? '<div class="range-row"><span>剖面位置</span><strong id="cut-value">' +
            offset.toFixed(2) +
            ' m</strong></div><input type="range" id="cut-slider" aria-label="剖面位置" step="0.05" min="' +
            cuts[axis][0] +
            '" max="' +
            cuts[axis][1] +
            '" value="' +
            offset +
            '">'
          : '') +
        '<button type="button" class="action-button secondary" data-action="cut-off">还原完整建筑</button><p class="info-note">拖动滑块移动剖面，保留坐标较小的一侧。按住鼠标左键旋转，查看楼板、楼梯与室内布局。</p>'
      : '<div class="section-label">居民 Brian · <span id="resident-status"></span></div>' +
        options([
          ['daily', r?.auto ? '结束日常' : '日常行走', r?.auto, off],
          ['resident', r?.action ?? '加载中', false, off],
        ]) +
        options(
          ['客厅', '厨房', '主卧', '书房'].map((name) => [
            'go-' + name,
            name,
            r?.goal === name,
            off,
          ]),
        ) +
        '<div class="section-label">模拟速度</div>' +
        options([1, 2, 4].map((n) => ['rate-' + n, n + ' 倍', r?.rate === n, off])) +
        '<div class="section-label">活动图层</div>' +
        options([
          ['floor-0', '一楼', !level],
          ['floor-1', '二楼', level],
          ['follow', '跟随人物', state.follow],
        ]) +
        '<div class="heat-key">低频<span></span>高频</div><ul id="activity-data" class="status-list"></ul>' +
        options([
          ['trail', trail ? '隐藏轨迹' : '显示轨迹', trail],
          ['clear', '清空记录'],
        ]) +
        '<p class="info-note">颜色按本层各网格的停留秒数和进入次数计算，白线标出最近轨迹。楼梯和报警疏散不计入日常统计。</p>')
  );
}
export function upperPanel(scene, state) {
  const lit = scene.upperPower ?? scene.smartMode !== 'away';
  return (
    '<div class="section-label">二楼独立控制</div>' +
    options([
      ['upper-view', '查看二楼', scene.feature === 'second'],
      ['upper-light', lit ? '关二楼灯' : '开二楼灯', lit],
      ['upper-curtain', scene.upperClosed ? '打开窗帘' : '合上窗帘', scene.upperClosed],
    ]) +
    '<ul class="status-list"><li><span>主卧温湿度</span><strong id="sensor"></strong></li></ul>' +
    '<div class="section-label">点击控制二楼房门</div>' +
    scene.doors
      .filter((d) => d.upper)
      .map(
        (d, i) =>
          '<button class="door-control" type="button" data-action="door-' +
          i +
          '">' +
          d.hinge.userData.info.name +
          '<strong id="upper-' +
          i +
          '">' +
          d.status +
          '</strong></button>',
      )
      .join('') +
    '<p class="info-note">温湿度为模拟值。切换家庭模式会重新设置二楼灯光和主卧窗帘。</p>'
  );
}
export function waterPanel(scene) {
  const m = scene.rain.model;
  return (
    '<h1 class="panel-title">雨水收集与回用</h1>' +
    options([
      ['rain-toggle', m.raining ? '停止降雨' : '模拟降雨', m.raining],
      ['water-use', m.irrigating ? '停止灌溉' : '庭院灌溉', m.irrigating, !m.stored && !m.raining],
    ]) +
    '<div class="section-label">过滤储罐 · 500 L</div><progress id="tank" max="500" aria-label="储水量"></progress><ul class="status-list" id="water-data"></ul>' +
    '<button type="button" class="action-button secondary" data-action="water-reset">重置雨水系统</button>' +
    '<p class="info-note">每秒模拟 1 分钟。按 100 m² 有效屋面、18 mm/h 降雨和 80% 收集效率估算，每分钟可收集 24 L。灌溉每分钟消耗 15 L，水空自动停止。离开此页暂停水循环。</p>'
  );
}
export function refreshData(scene, state) {
  const el = (id) => document.getElementById(id);
  const row = (name, value) => '<li><span>' + name + '</span><strong>' + value + '</strong></li>';
  if (el('activity-data')) {
    const data = scene.activity.model.layers[state.level];
    el('activity-data').innerHTML =
      row('本层累计', data.seconds.toFixed(1) + ' 秒') +
      [...data.zones.values()]
        .sort((a, b) => b.seconds - a.seconds)
        .map((z) => row(z.name, z.visits + ' 次 · ' + z.seconds.toFixed(1) + ' 秒'))
        .join('');
  }
  if (el('sensor')) {
    el('sensor').textContent = scene.upperReading();
    scene.doors.filter((d) => d.upper).forEach((d, i) => (el('upper-' + i).textContent = d.status));
  }
  if (el('water-data')) {
    const m = scene.rain.model;
    el('tank').value = m.stored;
    el('water-data').innerHTML = [
      ['当前储水', m.stored],
      ['过滤后累计', m.collected],
      ['绿化回用', m.used],
      ['溢流排放', m.overflow],
    ]
      .map(([n, v]) => row(n, v.toFixed(1) + ' L'))
      .join('');
    const b = document.querySelector('[data-action=water-use]');
    b.disabled = !m.stored && !m.raining;
    b.textContent = m.irrigating ? '停止灌溉' : '庭院灌溉';
    b.classList.toggle('active', m.irrigating);
  }
  if (['主卧温湿度传感器', '雨水过滤储罐'].includes(scene.selectedInfo?.name))
    scene.refreshSelection();
}
