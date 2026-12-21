import { price, carbon, capacity } from './energy.js';

const series = [
  ['generation', '光伏', '#ffbf4a'],
  ['use', '用电', '#71e5bf'],
  ['grid', '购电', '#8cc6ff'],
];
const x = (h) => 26 + h * 18;
const y = (p) => 94 - p * 16;

export function drawChart(day, hour) {
  const row = day.hours[hour];
  return `<div class="energy-chart-head">全天功率 · kW ${series.map(([key, label, color]) => `<span style="color:${color}">● ${label} ${row[key].toFixed(2)}</span>`).join('')}</div>
 <svg viewBox="0 0 458 116" role="img" aria-label="全天光伏、用电和购电曲线">
 ${[0, 2, 4].map((v) => `<path d="M26 ${y(v)} H440" stroke="#ffffff35"/><text x="8" y="${y(v) + 3}">${v}</text>`).join('')}
 ${[0, 6, 12, 18, 23].map((h) => `<text x="${x(h)}" y="110" text-anchor="middle">${h}:00</text>`).join('')}
 <path d="M${x(hour)} 7 V94" stroke="#fff" stroke-dasharray="3 3"/>
 ${series.map(([key, , color]) => `<polyline points="${day.hours.map((r) => x(r.hour) + ',' + y(r[key])).join(' ')}" fill="none" stroke="${color}" stroke-width="2.4"/><circle cx="${x(hour)}" cy="${y(row[key])}" r="4" fill="${color}" stroke="#173730"/>`).join('')}
 </svg>`;
}

export function energyReadings(day, hour) {
  const { totals, hours } = day;
  const r = hours[hour];
  const saved = totals[0] - totals[2];
  return `<div class="battery-readout">
 <div>储能电池 · ${r.mode} ${r.charge + r.discharge > 0.001 ? (r.charge + r.discharge).toFixed(2) + ' kW' : ''}<b>${r.percent}%</b></div>
 <div class="battery-track"><i style="width:${r.percent}%"></i></div>
 <div>时段末 ${r.stored.toFixed(2)} / ${capacity} kWh <b>余电 ${r.surplus.toFixed(2)} kW</b></div>
 </div>
 <div class="energy-numbers">${series.map(([key, label]) => `<span>${label} kW<b>${r[key].toFixed(2)}</b></span>`).join('')}</div>
 <div class="section-label">全天购电对比 · kWh</div>
 ${['普通住宅', '仅光伏', '光伏＋储能'].map((label, i) => `<div class="energy-bar">${label}<span><i style="width:${(100 * totals[i]) / totals[0]}%"></i></span><b>${totals[i].toFixed(2)}</b></div>`).join('')}
 <div class="energy-benefits">光伏＋储能相比普通住宅<br>省电费 <b>¥${(saved * price).toFixed(2)}</b> · 减排 <b>${(saved * carbon).toFixed(2)} kg CO₂</b></div>
 <div class="section-label">本时段设备用电 · W</div>
 <div class="load-list">${Object.entries(r.loads)
   .map(([name, value]) => `<span>${name}<b>${Math.round(value * 1000)}</b></span>`)
   .join('')}</div>`;
}

export function energyPanel(state, day) {
  return `<h1 class="panel-title">光伏与家庭储能</h1>
 <div class="range-row"><span>模拟时间 · 每格 1 小时</span><strong id="hour-value">${state.hour}:00</strong></div>
 <input id="hour-slider" type="range" min="0" max="23" step="1" value="${state.hour}" aria-label="模拟时间"/>
 <div class="segmented">${['sunny', 'cloudy'].map((w, i) => `<button type="button" data-action="weather-${w}" class="${state.weather === w ? 'active' : ''}">${i ? '多云' : '晴天'}</button>`).join('')}
 <button type="button" data-action="energy-ac" aria-pressed="${state.ac}" class="${state.ac ? 'active' : ''}">空调${state.ac ? '自动' : '关'}</button></div>
 <div id="energy-readings">${energyReadings(day, state.hour)}</div>
 <p class="info-note">黄色为光伏，绿色为充放电，蓝色为电网补电。按当前模式和新风状态推算全天。模拟电价 ${price} 元/kWh，减排系数 ${carbon} kg CO₂/kWh。余电不计收益。</p>`;
}
