export const capacity = 10;
export const price = 0.6;
export const carbon = 0.55;
const efficiency = 0.95;

export function solarPower(hour, weather) {
  if (hour <= 6 || hour >= 18) return 0;
  return 4.8 * Math.sin((Math.PI * (hour - 6)) / 12) * (weather === 'sunny' ? 1 : 0.35);
}

export function simulateDay({ weather, smartMode, ac, fan }) {
  let stored = 0;
  const totals = [0, 0, 0];
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const occupied = smartMode !== 'away';
    const evening = hour >= 18 && hour <= 22;
    const loads = {
      基础用电: 0.32,
      空调: ac && occupied && hour >= 10 && hour <= 22 ? (hour < 18 ? 1.4 : 1.05) : 0,
      照明: occupied ? (smartMode === 'movie' ? 0.04 : evening || hour < 7 ? 0.18 : 0.06) : 0,
      电视: smartMode === 'movie' || (occupied && evening) ? 0.15 : 0,
      新风: fan ? 0.09 : 0,
      厨电: occupied && [7, 12, 18].includes(hour) ? 1.2 : 0,
    };
    const use = Object.values(loads).reduce((a, b) => a + b, 0);
    const generation = solarPower(hour, weather);
    const direct = Math.min(use, generation);
    // One-hour bins: AC-side average kW is numerically equal to energy in kWh.
    const charge = Math.min(generation - direct, 3, (capacity - stored) / efficiency);
    const discharge = Math.min(use - direct, 3, stored * efficiency);
    stored = Math.min(capacity, Math.max(0, stored + charge * efficiency - discharge / efficiency));
    const grid = use - direct - discharge;
    const surplus = generation - direct - charge;
    totals[0] += use;
    totals[1] += use - direct;
    totals[2] += grid;
    const percent = Math.round((100 * stored) / capacity);
    const mode =
      charge > 1e-6 ? '充电' : discharge > 1e-6 ? '放电' : percent === 100 ? '已充满' : '待机';
    return {
      hour,
      loads,
      use,
      generation,
      direct,
      charge,
      discharge,
      stored,
      percent,
      mode,
      grid,
      surplus,
    };
  });
  return { hours, totals };
}
