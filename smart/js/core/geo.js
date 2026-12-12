// RAI Smart Property — geodesy & terrain math (pure functions, no I/O).
// All coordinates are WGS84 (EPSG:4326) decimal degrees; distances in metres.

export const EARTH_R = 6371008.8; // mean Earth radius (IUGG), metres
const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;

/** Validate a WGS84 coordinate. Returns {ok, lat, lng, error, inOman}. */
export function validateCoord(lat, lng) {
  const la = typeof lat === 'string' ? parseFloat(lat.trim()) : lat;
  const ln = typeof lng === 'string' ? parseFloat(lng.trim()) : lng;
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return { ok: false, error: 'not_a_number' };
  if (la < -90 || la > 90) return { ok: false, error: 'lat_out_of_range' };
  if (ln < -180 || ln > 180) return { ok: false, error: 'lng_out_of_range' };
  return { ok: true, lat: la, lng: ln, inOman: inOmanBBox(la, ln) };
}

/** Coarse Oman bounding box (includes Musandam). Used only to warn, not to block. */
export function inOmanBBox(lat, lng) {
  return lat >= 16.4 && lat <= 26.6 && lng >= 51.8 && lng <= 60.0;
}

/** Parse "23.6, 58.1" or "23.6 58.1" or a Google-Maps-style "@23.6,58.1" fragment. */
export function parseLatLng(text) {
  if (typeof text !== 'string') return { ok: false, error: 'empty' };
  const m = text.match(/(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)/);
  if (!m) return { ok: false, error: 'unparsed' };
  return validateCoord(m[1], m[2]);
}

/** Great-circle distance (haversine), metres. */
export function haversine(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Destination point from start, bearing (deg from north) and distance (m). */
export function destination(lat, lng, bearingDeg, distM) {
  const d = distM / EARTH_R;
  const b = toRad(bearingDeg);
  const p1 = toRad(lat);
  const l1 = toRad(lng);
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return { lat: toDeg(p2), lng: ((toDeg(l2) + 540) % 360) - 180 };
}

/** Local equirectangular projection around an origin: returns metres east (x), north (y). */
export function toLocalXY(lat0, lng0, lat, lng) {
  const x = toRad(lng - lng0) * EARTH_R * Math.cos(toRad(lat0));
  const y = toRad(lat - lat0) * EARTH_R;
  return { x, y };
}

/** Shortest distance (m) from point P to segment AB, using a local planar approximation (valid < ~50 km). */
export function pointSegmentDistance(lat, lng, a, b) {
  const A = toLocalXY(lat, lng, a.lat, a.lng);
  const B = toLocalXY(lat, lng, b.lat, b.lng);
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : -(A.x * dx + A.y * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = A.x + t * dx;
  const py = A.y + t * dy;
  return Math.hypot(px, py);
}

/** Minimum distance (m) from point to a polyline given as [{lat,lng},...]. */
export function pointPolylineDistance(lat, lng, line) {
  if (!line || line.length === 0) return Infinity;
  if (line.length === 1) return haversine(lat, lng, line[0].lat, line[0].lng);
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const d = pointSegmentDistance(lat, lng, line[i - 1], line[i]);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Build a square sampling grid centred on (lat,lng): n x n points (n odd), spacing in metres.
 * Returned row-major from north-west to south-east, so grid[r][c] has r=0 northmost.
 */
export function squareGrid(lat, lng, n, spacingM) {
  if (n % 2 !== 1) throw new Error('grid size must be odd');
  const h = (n - 1) / 2;
  const dLat = toDeg(spacingM / EARTH_R);
  const dLng = toDeg(spacingM / (EARTH_R * Math.cos(toRad(lat))));
  const pts = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      pts.push({ r, c, lat: lat + (h - r) * dLat, lng: lng + (c - h) * dLng });
    }
  }
  return pts;
}

/** Ring of k points at a fixed radius around (lat,lng). */
export function ring(lat, lng, radiusM, k) {
  const out = [];
  for (let i = 0; i < k; i++) out.push(destination(lat, lng, (360 * i) / k, radiusM));
  return out;
}

/**
 * Slope & aspect at the centre of a 3x3 elevation window using Horn's (1981) method.
 * z: [[z00,z01,z02],[z10,z11,z12],[z20,z21,z22]] with row 0 = north. cell: spacing in metres.
 * Returns {slopeDeg, slopePct, aspectDeg} where aspect is the downslope direction, degrees clockwise from north
 * (null when flat).
 */
export function hornSlopeAspect(z, cell) {
  const [[a, b, c], [d, , f], [g, h, i]] = z;
  const dzdx = (c + 2 * f + i - (a + 2 * d + g)) / (8 * cell); // + towards east
  const dzdy = (a + 2 * b + c - (g + 2 * h + i)) / (8 * cell); // + towards north
  const grad = Math.hypot(dzdx, dzdy);
  const slopeDeg = toDeg(Math.atan(grad));
  let aspectDeg = null;
  if (grad > 1e-6) {
    // downslope vector = -(dzdx, dzdy); convert to compass bearing
    aspectDeg = (toDeg(Math.atan2(-dzdx, -dzdy)) + 360) % 360;
  }
  return { slopeDeg, slopePct: grad * 100, aspectDeg };
}

export function compassLabel(deg) {
  if (deg == null) return 'flat';
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(deg / 45) % 8];
}

export const stats = {
  mean: (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN),
  min: (a) => Math.min(...a),
  max: (a) => Math.max(...a),
  quantile(a, q) {
    if (!a.length) return NaN;
    const s = [...a].sort((x, y) => x - y);
    const pos = (s.length - 1) * q;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return s[lo] + (s[hi] - s[lo]) * (pos - lo);
  },
  median(a) {
    return stats.quantile(a, 0.5);
  },
  std(a) {
    if (a.length < 2) return 0;
    const m = stats.mean(a);
    return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
  },
  /** Percentile rank (0–100) of v within array a. */
  percentRank(a, v) {
    if (!a.length) return NaN;
    const below = a.filter((x) => x < v).length;
    const equal = a.filter((x) => x === v).length;
    return (100 * (below + 0.5 * equal)) / a.length;
  },
};
