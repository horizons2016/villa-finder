// Assessment orchestrator: runs every engine with independent failure handling and assembles a fully
// traceable assessment record. Providers are injected so the whole pipeline can be tested with fixtures.
import { validateCoord } from './core/geo.js';
import { scoreLocation, sensitivity, PROFILES, ENGINE_VERSION } from './core/scoring.js';
import { runTerrain, TERRAIN_VERSION } from './engines/terrain.js';
import { runHazard, HAZARD_VERSION } from './engines/hazard.js';
import { runClimate, CLIMATE_VERSION } from './engines/climate.js';
import { runEnvironment, ENV_VERSION } from './engines/environment.js';
import { runAccessibility, ACCESS_VERSION } from './engines/accessibility.js';
import { runMarket, MARKET_VERSION } from './engines/market.js';
import { indexFeatures } from './engines/osmfeatures.js';
import { PLANNED_MODULES } from './engines/planned.js';

export const APP_VERSION = 'rai-smart-property-0.1.0';
export const VERSIONS = { app: APP_VERSION, scoring: ENGINE_VERSION, terrain: TERRAIN_VERSION, hazard: HAZARD_VERSION, climate: CLIMATE_VERSION, environment: ENV_VERSION, accessibility: ACCESS_VERSION, market: MARKET_VERSION };

/**
 * @param input {lat,lng,purpose,type,price,land,build,yearBuilt,poiRadius,destinations[],weights?}
 * @param providers {elevation, era5, airQuality, overpass, route, listings:{rows,meta}}
 * @param onProgress optional callback(moduleId, status)
 */
export async function assess(input, providers, onProgress = () => {}) {
  const v = validateCoord(input.lat, input.lng);
  if (!v.ok) throw new Error(`invalid coordinate: ${v.error}`);
  const { lat, lng } = v;
  const errors = {};
  const settle = async (id, fn) => {
    onProgress(id, 'running');
    try {
      const r = await fn();
      onProgress(id, 'done');
      return r;
    } catch (e) {
      errors[id] = e.message || String(e);
      onProgress(id, 'failed');
      return null;
    }
  };

  // Independent retrievals in parallel
  const [terrainMod, osm, aq] = await Promise.all([
    settle('terrain', () => runTerrain(lat, lng, { elevationProvider: providers.elevation })),
    settle('osm', () => providers.overpass(lat, lng, { poi: input.poiRadius || 3000 })),
    settle('air', () => providers.airQuality(lat, lng)),
  ]);
  const osmOk = !!osm;
  const osmIdx = osmOk ? indexFeatures(lat, lng, osm.data.elements) : {};
  const terrain = terrainMod?.result || null;

  const [climateMod, accessMod] = await Promise.all([
    settle('climate', () => runClimate(lat, lng, { era5Provider: providers.era5, terrain })),
    settle('accessibility', () => runAccessibility(lat, lng, { osmIdx, osmOk, osmRetrievedAt: osm?.retrievedAt, routeProvider: providers.route, destinations: input.destinations || [], poiRadius: input.poiRadius || 3000 })),
  ]);
  const hazardMod = runHazard({ terrain, osmIdx, osmOk, climate: climateMod?.result, osmRetrievedAt: osm?.retrievedAt });
  const envMod = runEnvironment({ osmIdx, osmOk, osmRetrievedAt: osm?.retrievedAt, aq });
  const marketMod = input.skipMarket ? null : runMarket(lat, lng, { rows: providers.listings?.rows, rowsMeta: providers.listings?.meta, type: input.type || 'v', userPrice: +input.price || 0, userLand: +input.land || 0 });

  const modules = {
    terrain: terrainMod || failed('terrain', errors.terrain),
    hazard: hazardMod,
    environment: envMod,
    climate: climateMod || failed('climate', errors.climate),
    accessibility: accessMod || failed('accessibility', errors.accessibility || errors.osm),
    market: marketMod || failed('market', 'skipped'),
  };
  const criteriaInputs = Object.assign({}, ...Object.values(modules).map((m) => m.criteria || {}));
  const weights = input.weights || PROFILES[input.purpose] || PROFILES.family;
  const score = scoreLocation(criteriaInputs, weights);
  const sens = sensitivity(criteriaInputs, weights);
  const alerts = hazardMod.alerts.slice().sort((a, b) => (b.level ?? -1) - (a.level ?? -1));

  const sources = {};
  for (const m of Object.values(modules)) for (const i of m.indicators || []) if (i.source && i.retrievedAt) sources[i.source] = i.retrievedAt;
  return {
    schema: 'rsp-assessment-1',
    id: `A${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    versions: VERSIONS,
    input: { ...input, lat, lng, inOman: v.inOman },
    modules,
    planned: PLANNED_MODULES,
    osm: osmOk ? { base: osm.osmBase, retrievedAt: osm.retrievedAt, fromCache: osm.fromCache, elements: osm.data.elements.length } : null,
    osmLayers: osmOk ? { waterway: (osmIdx.waterway || []).slice(0, 40).map((f) => ({ id: f.id, dist: Math.round(f.dist), g: f.geometry })), major_road: (osmIdx.major_road || []).slice(0, 20).map((f) => ({ id: f.id, name: f.name, g: f.geometry })) } : null,
    criteriaInputs,
    weights,
    score,
    sensitivity: sens,
    hazard: { level: hazardMod.result.level, label: hazardMod.result.levelLabel, alerts },
    freshness: sources,
    errors,
  };
}

function failed(module, error) {
  return { module, status: 'unavailable', indicators: [], criteria: {}, alerts: [], notes: [], error: error || 'not retrieved' };
}
