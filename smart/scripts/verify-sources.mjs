// One-shot live provider smoke check. No listing data, secrets or raw API data persisted.
// Run only for an authorised non-production evaluation; no automatic retries.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { elevation, era5Daily, airQuality, CLIMATE_DAILY } from '../js/providers/openmeteo.js';
import { overpass, osrmTable, geocode } from '../js/providers/osm.js';
import { pathToFileURL } from 'node:url';

const POINT = { lat: 23.588, lng: 58.3829 }; // fixed public Muscat test point, not a customer's location
const END = { lat: 23.590, lng: 58.390 };
const finite = Number.isFinite;
const hasNumbers = (a) => Array.isArray(a) && a.some(finite);
const checks = [
  ['open_meteo_elevation_copdem90', async (fetchImpl) => {
    const r = await elevation([POINT], { fetchImpl });
    assert.equal(r.values.length, 1);
    assert(r.values.every(finite), 'no usable elevation');
    return { observations: r.values.length, retrievedAt: r.retrievedAt };
  }],
  ['open_meteo_era5', async (fetchImpl) => {
    const r = await era5Daily(POINT.lat, POINT.lng, '2025-01-01', '2025-01-03', { fetchImpl });
    const d = r.data.daily;
    assert.equal(d.time.length, 3, 'incomplete daily sample');
    for (const key of CLIMATE_DAILY) assert(hasNumbers(d[key]), 'missing ' + key);
    return { observations: d.time.length, retrievedAt: r.retrievedAt };
  }],
  ['open_meteo_cams_global', async (fetchImpl) => {
    const r = await airQuality(POINT.lat, POINT.lng, { fetchImpl });
    const h = r.data.hourly;
    assert(h.time.length > 0);
    for (const key of ['pm2_5','pm10','nitrogen_dioxide','dust']) assert(hasNumbers(h[key]), 'missing ' + key);
    return { observations: h.time.length, retrievedAt: r.retrievedAt };
  }],
  ['osm_overpass', async (fetchImpl) => {
    const r = await overpass(POINT.lat, POINT.lng, { poi: 400, water: 400, coast: 400, industrial: 400, road: 600 }, { fetchImpl });
    assert(r.data.elements.length > 0, 'empty test area; no data verified');
    assert(!r.data.remark, 'provider issued a partial-result warning');
    return { observations: r.data.elements.length, retrievedAt: r.retrievedAt, sourceTimestamp: r.osmBase };
  }],
  ['osrm_demo', async (fetchImpl) => {
    const r = await osrmTable(POINT, [END], { fetchImpl });
    assert(r.distances.length === 1 && r.distances.every(finite) && r.durations.every(finite), 'no usable route');
    return { observations: r.distances.length, retrievedAt: r.retrievedAt };
  }],
  ['nominatim', async (fetchImpl) => {
    const r = await geocode('Muscat, Oman', { fetchImpl });
    assert(r.some(p => finite(p.lat) && finite(p.lng) && p.name), 'no usable geocoding result');
    return { observations: r.length, retrievedAt: new Date().toISOString() };
  }]
];
const ua = 'RAI-Smart-Property/0.1 (https://github.com/horizons2016/villa-finder)';
const liveFetch = (url, options) => fetch(url, {
  ...options, redirect: 'error',
  headers: { ...options?.headers, 'User-Agent': ua, Accept: 'application/json' }
});
export async function runChecks({ fetchImpl = liveFetch } = {}) {
  return Promise.all(checks.map(async ([id, check]) => {
    const startedAt = new Date().toISOString();
    try {
      const result = await check(fetchImpl);
      return { id, state: 'retrieved_and_shape_validated', startedAt, ...result };
    } catch (e) {
      return { id, state: 'not_verified', startedAt, checkedAt: new Date().toISOString(),
        error: String(e.message || e).slice(0, 300) };
    }
  }));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv.includes('--live')) {
    console.error('Explicit --live required: check provider terms and use only authorised technical evaluation.');
    process.exitCode = 2;
  } else {
    const results = await runChecks();
    const report = { schema: 'rai-source-smoke-v1', evidenceType: 'server_side_smoke_only',
      completedAt: new Date().toISOString(), evaluationOnly: true, results,
      retrieved: results.filter(r => r.state === 'retrieved_and_shape_validated').length,
      total: results.length, commercialClearance: false,
      note: 'No automatic registry promotion: browser CORS, full assessment, and usage rights remain separate.' };
    const file = process.env.RAI_SOURCE_REPORT || 'source-health.json';
    await writeFile(file, JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report, null, 2));
    if (report.retrieved !== report.total) process.exitCode = 1;
  }
}
