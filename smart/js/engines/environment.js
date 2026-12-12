// Module 3 — Environmental Intelligence.
// Direct measurements: none available at site level. Regional modelled air quality (CAMS ~45 km) and
// OSM-based PROXIES (industrial land, major roads, green space). Noise is a proxy only.
import { nearest, countWithin } from './osmfeatures.js';
import { stats } from '../core/geo.js';

export const ENV_VERSION = 'environment-0.1.0';

export function summarizeAQ(hourly) {
  const v = (k) => (hourly[k] || []).filter(Number.isFinite);
  const t = hourly.time || [];
  return {
    pm25: round(stats.mean(v('pm2_5')), 1),
    pm10: round(stats.mean(v('pm10')), 1),
    no2: round(stats.mean(v('nitrogen_dioxide')), 1),
    dust: round(stats.mean(v('dust')), 1),
    window: t.length ? `${t[0].slice(0, 10)}–${t[t.length - 1].slice(0, 10)}` : null,
    hours: v('pm2_5').length,
  };
}

export function noiseProxy(roadDist) {
  if (roadDist == null) return null;
  if (roadDist < 100) return 'high';
  if (roadDist < 300) return 'moderate';
  return 'low';
}

export function runEnvironment({ osmIdx, osmOk, osmRetrievedAt, aq }) {
  const indicators = [];
  const criteria = {};
  const notes = ['aq_regional', 'noise_proxy'];
  if (osmOk) {
    const ind = nearest(osmIdx, 'industrial');
    const road = nearest(osmIdx, 'major_road');
    const meta = { source: 'osm_overpass', retrievedAt: osmRetrievedAt, resolution: 'vector (OSM completeness varies)' };
    // absence within the 3 km search radius → treat as ">3000 m" (a censored value), not as missing
    const indDist = ind ? ind.dist : 3001;
    indicators.push({ id: 'industrial_distance', value: ind ? Math.round(ind.dist) : '> 3000', unit: 'm', kind: 'proxy', method: 'Distance to nearest OSM landuse=industrial (centroid)', ...meta });
    indicators.push({ id: 'major_road_distance', value: road ? Math.round(road.dist) : '> 4000', unit: 'm', kind: 'proxy', method: 'Distance to nearest motorway/trunk/primary road', ...meta });
    indicators.push({ id: 'noise_proxy', value: noiseProxy(road ? road.dist : null) ?? 'low', unit: '', kind: 'proxy', method: 'Major-road distance bands (<100 high, <300 moderate) — not a noise measurement', ...meta });
    indicators.push({ id: 'green_spaces', value: countWithin(osmIdx, 'park', 1000), unit: 'within 1 km', kind: 'proxy', method: 'OSM parks/gardens/playgrounds count', ...meta });
    criteria.industrial = { value: indDist, quality: 0.45, ...meta };
  }
  if (aq) {
    const s = summarizeAQ(aq.data.hourly);
    const meta = { source: aq.source, retrievedAt: aq.retrievedAt, resolution: 'CAMS global ~0.4° (~45 km) — regional, modelled' };
    indicators.push({ id: 'pm25', value: s.pm25, unit: 'µg/m³', kind: 'modelled', method: `Mean of hourly values ${s.window}`, ...meta });
    indicators.push({ id: 'pm10', value: s.pm10, unit: 'µg/m³', kind: 'modelled', method: `Mean of hourly values ${s.window}`, ...meta });
    indicators.push({ id: 'dust', value: s.dust, unit: 'µg/m³', kind: 'modelled', method: `Mean of hourly values ${s.window}`, ...meta });
    indicators.push({ id: 'no2', value: s.no2, unit: 'µg/m³', kind: 'modelled', method: `Mean of hourly values ${s.window}`, ...meta });
    // 92-day mean is a seasonal, not annual, figure → low quality weight
    criteria.pm25 = { value: s.pm25, quality: 0.3, ...meta };
    notes.push('aq_seasonal_window');
  }
  return {
    module: 'environment',
    status: osmOk && aq ? 'ok' : osmOk || aq ? 'partial' : 'unavailable',
    indicators,
    criteria,
    alerts: [],
    notes,
  };
}

const round = (x, d) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);
