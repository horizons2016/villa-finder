// Module 4 — Climate & Solar Intelligence (ERA5 reanalysis via Open-Meteo, ~25 km grid → regional, not site-level).
import { stats } from '../core/geo.js';

export const CLIMATE_VERSION = 'climate-0.1.0';

/** Pure summary of an ERA5 daily response. */
export function summarizeClimate(daily, { climateYears = 10 } = {}) {
  const t = daily.time;
  if (!t?.length) throw new Error('climate: empty series');
  const lastYear = +t[t.length - 1].slice(0, 4);
  const firstClimYear = lastYear - climateYears + 1;
  const idx = t.map((d, i) => i);
  const yr = (i) => +t[i].slice(0, 4);
  const mon = (i) => +t[i].slice(5, 7);
  const clim = idx.filter((i) => yr(i) >= firstClimYear);
  const vals = (key, filter) => filter.map((i) => daily[key]?.[i]).filter(Number.isFinite);
  const summer = clim.filter((i) => [6, 7, 8].includes(mon(i)));
  const winter = clim.filter((i) => [12, 1, 2].includes(mon(i)));
  // annual rainfall per complete year
  const years = [...new Set(idx.map(yr))];
  const annual = years.map((y) => {
    const d = idx.filter((i) => yr(i) === y);
    return { y, n: d.length, sum: vals('precipitation_sum', d).reduce((s, v) => s + v, 0) };
  }).filter((a) => a.n >= 360);
  const climAnnual = annual.filter((a) => a.y >= firstClimYear).map((a) => a.sum);
  // extremes over full record
  let maxDaily = -1;
  let maxDate = null;
  const big = [];
  idx.forEach((i) => {
    const p = daily.precipitation_sum?.[i];
    if (!Number.isFinite(p)) return;
    if (p > maxDaily) { maxDaily = p; maxDate = t[i]; }
    if (p >= 50) big.push({ date: t[i], mm: round(p, 1) });
  });
  // dominant wind direction: vector mean of daily dominant directions weighted by max speed
  let u = 0, v = 0;
  clim.forEach((i) => {
    const d = daily.wind_direction_10m_dominant?.[i];
    const s = daily.wind_speed_10m_max?.[i];
    if (Number.isFinite(d) && Number.isFinite(s)) { u += s * Math.sin((d * Math.PI) / 180); v += s * Math.cos((d * Math.PI) / 180); }
  });
  const windFrom = u || v ? (Math.atan2(u, v) * 180 / Math.PI + 360) % 360 : null;
  const sw = vals('shortwave_radiation_sum', clim); // MJ/m²/day
  const rh = vals('relative_humidity_2m_mean', clim);
  return {
    version: CLIMATE_VERSION,
    period: `${firstClimYear}–${lastYear}`,
    fullPeriod: `${t[0]}–${t[t.length - 1]}`,
    summerTmax: round(stats.mean(vals('temperature_2m_max', summer)), 1),
    winterTmax: round(stats.mean(vals('temperature_2m_max', winter)), 1),
    annualTmean: round(stats.mean(vals('temperature_2m_mean', clim)), 1),
    hotDays45: round(vals('temperature_2m_max', clim).filter((x) => x >= 45).length / climateYears, 1),
    annualRain: climAnnual.length ? round(stats.mean(climAnnual), 1) : null,
    rainYearsMin: climAnnual.length ? round(stats.min(climAnnual), 0) : null,
    rainYearsMax: climAnnual.length ? round(stats.max(climAnnual), 0) : null,
    windMaxMean: round(stats.mean(vals('wind_speed_10m_max', clim)), 1),
    windFrom: windFrom == null ? null : Math.round(windFrom),
    humidity: rh.length ? round(stats.mean(rh), 0) : null,
    solarKwh: sw.length ? round(stats.mean(sw) / 3.6, 2) : null,
    extremes: { maxDaily: round(maxDaily, 1), maxDate, days50: big.length, top: big.sort((a, b) => b.mm - a.mm).slice(0, 5), period: `${t[0].slice(0, 4)}–${t[t.length - 1].slice(0, 4)}` },
  };
}

/** Rough terrain-shading indicator: steep pole-facing (north) slopes lose winter sun at ~23°N. */
export function terrainShade(terrain) {
  if (!terrain || terrain.aspectDeg == null) return 'low';
  const northish = terrain.aspectDeg >= 300 || terrain.aspectDeg <= 60;
  if (northish && terrain.slopeDeg >= 15) return 'high';
  if (northish && terrain.slopeDeg >= 8) return 'moderate';
  return 'low';
}

export async function runClimate(lat, lng, { era5Provider, terrain }) {
  const end = new Date();
  const lastFullYear = end.getUTCFullYear() - 1;
  const res = await era5Provider(lat, lng, '1991-01-01', `${lastFullYear}-12-31`);
  const c = summarizeClimate(res.data.daily);
  const meta = { source: res.source, retrievedAt: res.retrievedAt, resolution: 'ERA5 0.25° (~25 km) — regional' };
  const ind = (id, value, unit, method) => ({ id, value, unit, kind: 'modelled', method, ...meta });
  return {
    module: 'climate',
    status: 'ok',
    result: c,
    indicators: [
      ind('summer_tmax', c.summerTmax, '°C', `Mean daily max Jun–Aug, ${c.period}`),
      ind('winter_tmax', c.winterTmax, '°C', `Mean daily max Dec–Feb, ${c.period}`),
      ind('hot_days45', c.hotDays45, 'days/yr', `Days with Tmax ≥ 45 °C, ${c.period}`),
      ind('annual_rain', c.annualRain, 'mm/yr', `Mean annual total, ${c.period} (range ${c.rainYearsMin}–${c.rainYearsMax})`),
      ind('max_daily_rain', c.extremes.maxDaily, 'mm', `Wettest day ${c.extremes.period} (${c.extremes.maxDate})`),
      ind('days50', c.extremes.days50, 'days', `Days ≥ 50 mm, ${c.extremes.period}`),
      ind('humidity', c.humidity, '%', 'Mean daily relative humidity'),
      ind('wind', c.windFrom == null ? null : `${c.windMaxMean} km/h from ${c.windFrom}°`, '', 'Mean daily max wind; speed-weighted dominant direction'),
      ind('solar', c.solarKwh, 'kWh/m²/day', 'Mean daily shortwave radiation (horizontal)'),
      { id: 'terrain_shade', value: terrainShade(terrain), unit: '', kind: 'proxy', method: 'Aspect/slope rule; building shading NOT assessed', source: 'derived', retrievedAt: meta.retrievedAt, resolution: '90 m DEM' },
    ],
    criteria: {
      heat: { value: c.summerTmax, quality: 0.5, ...meta },
      solar: { value: c.solarKwh, quality: 0.5, ...meta },
    },
    alerts: [],
    notes: ['era5_regional', 'no_building_shading'],
  };
}

const round = (x, d) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);
