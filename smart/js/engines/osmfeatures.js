// Shared post-processing of the single Overpass response used by the hazard, environment and accessibility engines.
import { classify, elPoint } from '../providers/osm.js';
import { haversine, pointPolylineDistance } from '../core/geo.js';

/** Group Overpass elements by category and compute distance from (lat,lng) for each. */
export function indexFeatures(lat, lng, elements) {
  const out = {};
  for (const el of elements) {
    const cat = classify(el);
    if (cat === 'other') continue;
    let dist;
    if (el.geometry && el.geometry.length > 1) {
      const line = el.geometry.map((g) => ({ lat: g.lat, lng: g.lon }));
      dist = pointPolylineDistance(lat, lng, line);
    } else {
      const p = elPoint(el);
      if (!p) continue;
      dist = haversine(lat, lng, p.lat, p.lng);
    }
    const p = elPoint(el);
    (out[cat] ||= []).push({
      id: `${el.type}/${el.id}`,
      name: el.tags?.['name:en'] || el.tags?.name || el.tags?.['name:ar'] || '',
      nameAr: el.tags?.['name:ar'] || el.tags?.name || '',
      tags: el.tags || {},
      dist,
      lat: p?.lat,
      lng: p?.lng,
      geometry: el.geometry ? el.geometry.map((g) => [g.lat, g.lon]) : null,
    });
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.dist - b.dist);
  return out;
}

export const nearest = (idx, cat) => (idx[cat] && idx[cat][0]) || null;
export const countWithin = (idx, cat, r) => (idx[cat] || []).filter((f) => f.dist <= r).length;
