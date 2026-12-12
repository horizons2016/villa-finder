// Module 5 — Mobility & Accessibility Intelligence.
// Straight-line distances (OSM) are always computed; road distance & free-flow drive time come from the OSRM
// demo server when available. NO live or historical traffic is used (TomTom etc. not integrated).
import { nearest, countWithin } from './osmfeatures.js';

export const ACCESS_VERSION = 'access-0.1.0';
export const CATEGORIES = ['school', 'health', 'mosque', 'retail', 'park', 'transit', 'major_road'];

export async function runAccessibility(lat, lng, { osmIdx, osmOk, osmRetrievedAt, routeProvider, destinations = [], poiRadius = 3000 }) {
  if (!osmOk) {
    return { module: 'accessibility', status: 'unavailable', indicators: [], criteria: {}, alerts: [], notes: ['osm_unavailable'], features: [] };
  }
  const meta = { source: 'osm_overpass', retrievedAt: osmRetrievedAt, resolution: 'vector (OSM completeness varies)' };
  const nearestByCat = {};
  for (const c of CATEGORIES) nearestByCat[c] = nearest(osmIdx, c);

  // Road distances for nearest POI of each category + user destinations (one OSRM table call)
  const targets = [];
  for (const c of CATEGORIES) {
    const n = nearestByCat[c];
    if (n && n.lat != null && c !== 'major_road') targets.push({ key: c, lat: n.lat, lng: n.lng });
  }
  destinations.forEach((d, i) => targets.push({ key: `dest_${i}`, lat: d.lat, lng: d.lng, label: d.label }));
  let route = null;
  let routeError = null;
  if (routeProvider && targets.length) {
    try {
      route = await routeProvider({ lat, lng }, targets);
    } catch (e) {
      routeError = e.message;
    }
  }
  const roadFor = (key) => {
    if (!route) return null;
    const i = targets.findIndex((t) => t.key === key);
    if (i < 0) return null;
    const d = route.distances[i];
    const s = route.durations[i];
    return d == null ? null : { m: Math.round(d), min: Math.round(s / 60) };
  };

  const indicators = [];
  const criteria = {};
  for (const c of CATEGORIES) {
    const n = nearestByCat[c];
    const radius = c === 'major_road' ? 4000 : poiRadius;
    const road = roadFor(c);
    indicators.push({
      id: `near_${c}`,
      value: n ? Math.round(n.dist) : `> ${radius}`,
      unit: 'm (straight line)',
      kind: 'proximity',
      method: 'Haversine to nearest OSM feature',
      name: n ? n.name || n.nameAr : '',
      road: road ? `${road.m} m · ${road.min} min (free-flow)` : null,
      count: c === 'major_road' ? undefined : countWithin(osmIdx, c, 1000),
      ...meta,
    });
    // Censor: nothing within radius → radius+1 (worse than radius), NOT missing.
    criteria[c] = { value: n ? n.dist : radius + 1, quality: c === 'mosque' ? 0.35 : 0.5, ...meta };
  }
  destinations.forEach((d, i) => {
    const road = roadFor(`dest_${i}`);
    indicators.push({ id: `dest_${i}`, label: d.label, value: road ? road.m : null, unit: 'm (road)', kind: 'routed', method: 'OSRM demo, free-flow driving', road: road ? `${road.min} min (free-flow)` : null, source: 'osrm_demo', retrievedAt: route?.retrievedAt, resolution: 'OSM road graph' });
  });
  const features = CATEGORIES.flatMap((c) => (osmIdx[c] || []).slice(0, 15).filter((f) => f.lat != null).map((f) => ({ cat: c, ...f })));
  return {
    module: 'accessibility',
    status: route || !routeProvider ? 'ok' : 'partial',
    indicators,
    criteria,
    alerts: [],
    notes: ['straight_line_vs_road', 'no_traffic', 'mosque_undercount', ...(routeError ? ['osrm_failed'] : [])],
    routeError,
    features,
  };
}
