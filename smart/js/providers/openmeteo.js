// Open-Meteo providers (free tier = NON-COMMERCIAL use only; CC BY 4.0 data; attribution required).
//  - Elevation API: Copernicus DEM GLO-90 (surface model, ~90 m). Max 100 coordinates per call.
//  - Historical Weather API: ERA5 reanalysis (0.25°, ~25 km).
//  - Air Quality API: CAMS global (~0.4°, ~45 km). Regional, modelled — not house-level.
import { fetchJSON, DAY } from './http.js';

const r5 = (x) => Math.round(x * 1e5) / 1e5;

export async function elevation(points, { fetchImpl } = {}) {
  if (points.length > 100) throw new Error('max 100 points per elevation call');
  const lat = points.map((p) => r5(p.lat)).join(',');
  const lng = points.map((p) => r5(p.lng)).join(',');
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lng}`;
  const res = await fetchJSON('open-meteo-elevation', url, { ttlMs: 365 * DAY, fetchImpl });
  const elev = res.data?.elevation;
  if (!Array.isArray(elev) || elev.length !== points.length) throw new Error('open-meteo-elevation: unexpected response shape');
  return { ...res, values: elev, source: 'open_meteo_elevation_copdem90' };
}

export const CLIMATE_DAILY = [
  'temperature_2m_max',
  'temperature_2m_mean',
  'precipitation_sum',
  'wind_speed_10m_max',
  'wind_direction_10m_dominant',
  'shortwave_radiation_sum',
  'relative_humidity_2m_mean',
];

export async function era5Daily(lat, lng, startDate, endDate, { fetchImpl } = {}) {
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${r5(lat)}&longitude=${r5(lng)}` +
    `&start_date=${startDate}&end_date=${endDate}&daily=${CLIMATE_DAILY.join(',')}&models=era5&timezone=Asia%2FMuscat`;
  // round the cache key to ~1 km — ERA5 grid is ~25 km so finer keys only waste quota
  const cacheKey = `era5:${lat.toFixed(2)}:${lng.toFixed(2)}:${startDate}:${endDate}`;
  const res = await fetchJSON('open-meteo-era5', url, { ttlMs: 30 * DAY, cacheKey, timeoutMs: 45000, fetchImpl });
  if (!res.data?.daily?.time) throw new Error('open-meteo-era5: no daily data');
  return { ...res, source: 'open_meteo_era5' };
}

export async function airQuality(lat, lng, { fetchImpl } = {}) {
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${r5(lat)}&longitude=${r5(lng)}` +
    `&hourly=pm2_5,pm10,nitrogen_dioxide,dust&past_days=92&forecast_days=1&domains=cams_global`;
  const cacheKey = `aq:${lat.toFixed(2)}:${lng.toFixed(2)}:${new Date().toISOString().slice(0, 10)}`;
  const res = await fetchJSON('open-meteo-air-quality', url, { ttlMs: DAY, cacheKey, fetchImpl });
  if (!res.data?.hourly?.time) throw new Error('open-meteo-air-quality: no hourly data');
  return { ...res, source: 'open_meteo_cams_global' };
}
