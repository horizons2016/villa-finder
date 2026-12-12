// Module 2 — Natural Hazard Intelligence (SCREENING ONLY — not an engineering flood-risk assessment).
// Evidence types are kept distinct:
//   official_zone          — officially mapped hazard zone (none integrated yet → reported as a gap)
//   observed_event         — recorded historical events (regional ERA5 extreme-rainfall days)
//   modelled_susceptibility— DEM-derived (local depression, low relative position)
//   proximity_indicator    — distance to OSM-mapped wadis/watercourses or coastline
// Alerts are independent of the suitability score and are never averaged away.
import { nearest } from './osmfeatures.js';

export const HAZARD_VERSION = 'hazard-0.1.0';
export const LEVELS = ['none', 'watch', 'high', 'critical'];

export function evaluateHazards({ terrain, osmIdx, osmOk, climate }) {
  const alerts = [];
  const add = (a) => alerts.push(a);
  let level = 0;
  const bump = (l) => { level = Math.max(level, l); };

  // --- Wadi / watercourse proximity (OSM) ---
  let wadiDist = null;
  if (osmOk) {
    const w = nearest(osmIdx, 'waterway');
    wadiDist = w ? w.dist : null; // null = none mapped within search radius
    const t = terrain?.tpi270;
    const low = terrain ? (t < 0 || terrain.depression) : null;
    if (w && w.dist <= 100) {
      const l = low === false ? 2 : 3;
      bump(l);
      add({ id: 'wadi_proximity', level: l, evidence: 'proximity_indicator', value: Math.round(w.dist), unit: 'm', feature: w.id, waterway: w.tags.waterway, lowPosition: low, source: 'osm_overpass' });
    } else if (w && w.dist <= 300) {
      const l = low ? 2 : 1;
      bump(l);
      add({ id: 'wadi_proximity', level: l, evidence: 'proximity_indicator', value: Math.round(w.dist), unit: 'm', feature: w.id, waterway: w.tags.waterway, lowPosition: low, source: 'osm_overpass' });
    } else if (w && w.dist <= 600) {
      bump(1);
      add({ id: 'wadi_proximity', level: 1, evidence: 'proximity_indicator', value: Math.round(w.dist), unit: 'm', feature: w.id, waterway: w.tags.waterway, lowPosition: low, source: 'osm_overpass' });
    }
    // --- Coastal exposure ---
    const c = nearest(osmIdx, 'coastline');
    if (c && terrain) {
      if (c.dist <= 1000 && terrain.elevation <= 5) { bump(2); add({ id: 'coastal_low', level: 2, evidence: 'proximity_indicator', value: Math.round(c.dist), unit: 'm', elevation: terrain.elevation, source: 'osm_overpass+dem' }); }
      else if (c.dist <= 2000 && terrain.elevation <= 10) { bump(1); add({ id: 'coastal_low', level: 1, evidence: 'proximity_indicator', value: Math.round(c.dist), unit: 'm', elevation: terrain.elevation, source: 'osm_overpass+dem' }); }
    }
  }

  // --- DEM-modelled susceptibility ---
  if (terrain) {
    if (terrain.depression) {
      const l = terrain.relief540 < 3 ? 2 : 1;
      bump(l);
      add({ id: 'local_depression', level: l, evidence: 'modelled_susceptibility', value: round(terrain.tpi270, 2), unit: 'm', relief: round(terrain.relief540, 1), source: 'open_meteo_elevation_copdem90' });
    } else if (terrain.tpi270 < -2) {
      bump(1);
      add({ id: 'low_relative_position', level: 1, evidence: 'modelled_susceptibility', value: round(terrain.tpi270, 2), unit: 'm', source: 'open_meteo_elevation_copdem90' });
    }
  }

  // --- Observed regional extreme rainfall (context; does not by itself raise the level) ---
  if (climate?.extremes) {
    add({ id: 'extreme_rain_regional', level: 0, evidence: 'observed_event', value: climate.extremes.maxDaily, unit: 'mm/day', date: climate.extremes.maxDate, days50: climate.extremes.days50, period: climate.extremes.period, source: 'open_meteo_era5', context: true });
  }

  // --- Evidence gaps (always reported) ---
  add({ id: 'no_official_zone', level: null, evidence: 'official_zone', gap: true });
  if (!osmOk) add({ id: 'osm_unavailable', level: null, evidence: 'proximity_indicator', gap: true });
  if (!terrain) add({ id: 'dem_unavailable', level: null, evidence: 'modelled_susceptibility', gap: true });

  // Overall level is UNKNOWN (null) if the proximity evidence could not be retrieved.
  const overall = osmOk ? level : null;
  const quality = osmOk && terrain ? 0.45 : osmOk ? 0.3 : 0;
  return {
    version: HAZARD_VERSION,
    level: overall,
    levelLabel: overall == null ? 'unknown' : LEVELS[overall],
    wadiDistance: wadiDist,
    alerts,
    quality,
  };
}

export function runHazard(ctx) {
  const h = evaluateHazards(ctx);
  return {
    module: 'hazard',
    status: h.level == null ? 'unavailable' : ctx.terrain ? 'ok' : 'partial',
    result: h,
    indicators: [
      { id: 'hazard_level', value: h.levelLabel, unit: '', kind: 'derived', method: 'Rule-based screening (see methodology)', source: 'derived', retrievedAt: new Date().toISOString(), resolution: 'OSM vector + 90 m DEM' },
      { id: 'wadi_distance', value: h.wadiDistance == null ? null : Math.round(h.wadiDistance), unit: 'm', kind: 'proximity', method: 'Distance to nearest OSM waterway line (wadi/stream/river/drain)', source: 'osm_overpass', retrievedAt: ctx.osmRetrievedAt, resolution: 'vector (completeness varies)' },
    ],
    criteria: { hazard_screen: { value: h.level, quality: h.quality, source: 'derived', retrievedAt: new Date().toISOString() } },
    alerts: h.alerts,
    notes: ['not_engineering', 'osm_wadi_incomplete'],
  };
}

const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
