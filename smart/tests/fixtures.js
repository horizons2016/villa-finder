// ⚠ SYNTHETIC TEST FIXTURES — for automated tests only. Never used in a production assessment.
// They imitate the SHAPE of provider responses so the pipeline can be tested offline.
import { toLocalXY, destination } from '../js/core/geo.js';

export const SYNTHETIC = true;

// Representative public/hypothetical test locations (not specific private properties)
export const LOCATIONS = {
  seeb: { lat: 23.67, lng: 58.18, label: 'As Seeb (hypothetical point)' },
  amerat: { lat: 23.52, lng: 58.495, label: 'Al Amerat (hypothetical point)' },
  sohar: { lat: 24.347, lng: 56.73, label: 'Sohar (hypothetical point)' },
};

/** Elevation provider from an analytic surface f(x,y) in local metres around an origin. */
export function syntheticElevation(origin, f) {
  return async (points) => ({
    values: points.map((p) => {
      const { x, y } = toLocalXY(origin.lat, origin.lng, p.lat, p.lng);
      return f(x, y);
    }),
    retrievedAt: '2026-12-12T00:00:00.000Z',
    fromCache: false,
    source: 'SYNTHETIC_elevation',
  });
}

/** Overpass-shaped response with chosen features at chosen bearings/distances. */
export function syntheticOverpass(origin, spec) {
  let id = 1;
  const elements = [];
  for (const s of spec) {
    const p = destination(origin.lat, origin.lng, s.bearing ?? 0, s.dist);
    if (s.line) {
      const q = destination(p.lat, p.lng, (s.bearing ?? 0) + 90, 300);
      const r = destination(p.lat, p.lng, (s.bearing ?? 0) - 90, 300);
      elements.push({ type: 'way', id: id++, tags: s.tags, geometry: [{ lat: q.lat, lon: q.lng }, { lat: r.lat, lon: r.lng }] });
    } else {
      elements.push({ type: 'node', id: id++, lat: p.lat, lon: p.lng, tags: s.tags });
    }
  }
  return async () => ({ data: { elements, osm3s: { timestamp_osm_base: 'SYNTHETIC' } }, retrievedAt: '2026-12-12T00:00:00.000Z', source: 'osm_overpass', osmBase: 'SYNTHETIC' });
}

export const TYPICAL_SERVICES = [
  { tags: { amenity: 'school', name: 'School A' }, dist: 700, bearing: 10 },
  { tags: { amenity: 'clinic', name: 'Clinic A' }, dist: 1800, bearing: 100 },
  { tags: { amenity: 'place_of_worship', religion: 'muslim', name: 'Mosque A' }, dist: 300, bearing: 200 },
  { tags: { shop: 'supermarket', name: 'Market A' }, dist: 1200, bearing: 300 },
  { tags: { leisure: 'park' }, dist: 900, bearing: 45 },
  { tags: { highway: 'bus_stop' }, dist: 650, bearing: 135 },
  { tags: { highway: 'primary', name: 'Main Rd' }, dist: 600, bearing: 270, line: true },
];

/** ERA5-shaped daily series (deterministic) from startYear..endYear. */
export function syntheticEra5({ startYear = 1991, endYear = 2025, summerMax = 42, wetDay = { date: '2007-06-06', mm: 120 } } = {}) {
  return async () => {
    const time = [], tmax = [], tmean = [], pr = [], wmax = [], wdir = [], sw = [], rh = [];
    for (let d = Date.UTC(startYear, 0, 1); d <= Date.UTC(endYear, 11, 31); d += 86400000) {
      const iso = new Date(d).toISOString().slice(0, 10);
      const doy = (d - Date.UTC(new Date(d).getUTCFullYear(), 0, 1)) / 86400000;
      const season = -Math.cos((2 * Math.PI * (doy - 15)) / 365); // -1 Jan … +1 Jul
      time.push(iso);
      tmax.push(round(32 + (summerMax - 32) * (season + 1) / 2 + 0.0, 2));
      tmean.push(round(26 + 8 * season, 2));
      pr.push(iso === wetDay.date ? wetDay.mm : doy % 40 === 0 ? 5 : 0);
      wmax.push(20);
      wdir.push(30);
      sw.push(21.6); // 6 kWh/m²/day
      rh.push(55);
    }
    return { data: { daily: { time, temperature_2m_max: tmax, temperature_2m_mean: tmean, precipitation_sum: pr, wind_speed_10m_max: wmax, wind_direction_10m_dominant: wdir, shortwave_radiation_sum: sw, relative_humidity_2m_mean: rh } }, retrievedAt: '2026-12-12T00:00:00.000Z', source: 'open_meteo_era5' };
  };
}

export function syntheticAQ(pm25 = 30) {
  return async () => ({ data: { hourly: { time: ['2026-09-10T00:00', '2026-12-11T23:00'], pm2_5: [pm25, pm25], pm10: [80, 80], nitrogen_dioxide: [10, 10], dust: [40, 40] } }, retrievedAt: '2026-12-12T00:00:00.000Z', source: 'open_meteo_cams_global' });
}

export const failing = (name) => async () => { throw new Error(`${name}: simulated outage`); };

const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
