// OpenStreetMap-based providers (data © OpenStreetMap contributors, ODbL 1.0).
//  - Overpass API (overpass-api.de, FOSSGIS): fair use < 10,000 queries/day & < 1 GB/day; ONE combined query per assessment.
//  - OSRM demo server (router.project-osrm.org): demo only, no SLA, not for heavy/commercial production use.
//  - Nominatim: max 1 request/second, no autocomplete, attribution required.
import { fetchJSON, DAY } from './http.js';

/** Build ONE Overpass QL query for every OSM layer the engines need. */
export function buildOverpassQuery(lat, lng, r = {}) {
  const R = { poi: 3000, water: 1500, coast: 3000, industrial: 3000, road: 4000, ...r };
  const a = (rad) => `(around:${Math.round(rad)},${lat.toFixed(6)},${lng.toFixed(6)})`;
  return `[out:json][timeout:60];
(
  nwr["amenity"~"^(school|kindergarten|college|university)$"]${a(R.poi)};
  nwr["amenity"~"^(hospital|clinic|doctors)$"]${a(R.poi)};
  nwr["healthcare"~"^(hospital|clinic|centre)$"]${a(R.poi)};
  nwr["amenity"="place_of_worship"]["religion"="muslim"]${a(R.poi)};
  nwr["shop"~"^(supermarket|mall|department_store)$"]${a(R.poi)};
  nwr["leisure"~"^(park|garden|playground)$"]${a(R.poi)};
  node["highway"="bus_stop"]${a(R.poi)};
  node["public_transport"="platform"]${a(R.poi)};
)->.pois;
.pois out body center;
way["waterway"~"^(wadi|river|stream|drain|canal|ditch)$"]${a(R.water)}->.water;
.water out body geom;
way["natural"="coastline"]${a(R.coast)}->.coast;
.coast out body geom;
nwr["landuse"="industrial"]${a(R.industrial)}->.ind;
.ind out body center;
way["highway"~"^(motorway|trunk|primary)$"]${a(R.road)}->.roads;
.roads out body geom;`;
}

export async function overpass(lat, lng, radii, { fetchImpl } = {}) {
  const q = buildOverpassQuery(lat, lng, radii);
  const cacheKey = `overpass:${lat.toFixed(4)}:${lng.toFixed(4)}:${JSON.stringify(radii || {})}`;
  const res = await fetchJSON('overpass', 'https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: 'data=' + encodeURIComponent(q),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    ttlMs: 7 * DAY,
    cacheKey,
    timeoutMs: 70000,
    fetchImpl,
  });
  if (!Array.isArray(res.data?.elements)) {
    const keys = res.data && typeof res.data === 'object' ? Object.keys(res.data).slice(0, 12).join(',') : 'none';
    throw new Error(`overpass: unexpected response; fields=${keys}`);
  }
  if (res.data.remark) throw new Error('overpass: partial result reported by provider');
  return { ...res, query: q, source: 'osm_overpass', osmBase: res.data.osm3s?.timestamp_osm_base || null };
}

/** Classify an OSM element into the categories used by the engines. */
export function classify(el) {
  const t = el.tags || {};
  if (el.type === 'way' && t.natural === 'coastline') return 'coastline';
  if (t.waterway) return 'waterway';
  if (t.landuse === 'industrial') return 'industrial';
  if (t.highway && /^(motorway|trunk|primary)$/.test(t.highway)) return 'major_road';
  if (/^(school|kindergarten|college|university)$/.test(t.amenity)) return 'school';
  if (/^(hospital|clinic|doctors)$/.test(t.amenity) || /^(hospital|clinic|centre)$/.test(t.healthcare)) return 'health';
  if (t.amenity === 'place_of_worship') return 'mosque';
  if (/^(supermarket|mall|department_store)$/.test(t.shop)) return 'retail';
  if (/^(park|garden|playground)$/.test(t.leisure)) return 'park';
  if (t.highway === 'bus_stop' || t.public_transport === 'platform') return 'transit';
  return 'other';
}

/** Representative point of an Overpass element (node lat/lon or way/relation center). */
export function elPoint(el) {
  if (el.lat != null) return { lat: el.lat, lng: el.lon };
  if (el.center) return { lat: el.center.lat, lng: el.center.lon };
  if (el.geometry?.length) return { lat: el.geometry[0].lat, lng: el.geometry[0].lon };
  return null;
}

/** OSRM table: driving distance/duration from origin to each destination (free-flow, no live traffic). */
export async function osrmTable(origin, dests, { fetchImpl } = {}) {
  if (!dests.length) return { distances: [], durations: [] };
  const coords = [origin, ...dests].map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
  const dIdx = dests.map((_, i) => i + 1).join(';');
  const url = `https://router.project-osrm.org/table/v1/driving/${coords}?sources=0&destinations=${dIdx}&annotations=distance,duration`;
  const res = await fetchJSON('osrm-demo', url, { ttlMs: 7 * DAY, fetchImpl });
  if (res.data?.code !== 'Ok') throw new Error(`osrm: ${res.data?.code || 'error'}`);
  return { ...res, distances: res.data.distances[0], durations: res.data.durations[0], source: 'osrm_demo' };
}

/** Nominatim forward search, restricted to Oman by default. Call only on explicit user action. */
export async function geocode(text, { country = 'om', fetchImpl } = {}) {
  const q = String(text).slice(0, 200);
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=${country}&q=${encodeURIComponent(q)}`;
  const res = await fetchJSON('nominatim', url, { ttlMs: 30 * DAY, fetchImpl });
  return (res.data || []).map((r) => ({ name: r.display_name, lat: +r.lat, lng: +r.lon }));
}
