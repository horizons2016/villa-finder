// Module 1 — Terrain Intelligence.
// Input: an elevation sampler. Output: elevation, slope, aspect, relative elevation (TPI), local relief.
// Caveat: Copernicus DEM GLO-90 is a SURFACE model (includes buildings/vegetation) at ~90 m, so
// plot-scale micro-topography, retaining walls and drainage works are NOT resolved.
import { squareGrid, ring, hornSlopeAspect, compassLabel, stats } from '../core/geo.js';

export const TERRAIN_VERSION = 'terrain-0.1.0';
export const GRID_N = 7; // 7x7
export const CELL_M = 90; // matches DEM native resolution
export const RING_RADII = [500, 1000];
export const RING_K = 8;

/** Sampling plan: 49 grid points + 16 ring points = 65 (< 100 per elevation call). */
export function samplingPlan(lat, lng) {
  const grid = squareGrid(lat, lng, GRID_N, CELL_M);
  const rings = RING_RADII.flatMap((r) => ring(lat, lng, r, RING_K).map((p) => ({ ...p, ringR: r })));
  return { grid, rings, points: [...grid, ...rings] };
}

/** Pure analysis given elevation values aligned with samplingPlan().points. */
export function analyzeTerrain(plan, values) {
  const n = GRID_N;
  const h = (n - 1) / 2;
  const g = plan.grid.map((p, i) => values[i]);
  if (g.some((v) => !Number.isFinite(v))) throw new Error('terrain: missing elevation values');
  const at = (r, c) => g[r * n + c];
  const z = [
    [at(h - 1, h - 1), at(h - 1, h), at(h - 1, h + 1)],
    [at(h, h - 1), at(h, h), at(h, h + 1)],
    [at(h + 1, h - 1), at(h + 1, h), at(h + 1, h + 1)],
  ];
  const centre = at(h, h);
  const sa = hornSlopeAspect(z, CELL_M);
  const windowVals = g; // 7x7 ≈ 540 m square
  const ringVals = {};
  RING_RADII.forEach((r, k) => {
    ringVals[r] = values.slice(n * n + k * RING_K, n * n + (k + 1) * RING_K);
  });
  const neighbours = windowVals.filter((_, i) => i !== h * n + h);
  const tpi270 = centre - stats.mean(neighbours);
  const tpi1000 = centre - stats.mean(ringVals[1000]);
  const relief = stats.max(windowVals) - stats.min(windowVals);
  const lowerShare = neighbours.filter((v) => v < centre).length / neighbours.length; // 0 = lowest point in window
  // Drainage direction (D8 on the 3x3): steepest descent neighbour
  const dirs = [[-1, 0, 0], [-1, 1, 45], [0, 1, 90], [1, 1, 135], [1, 0, 180], [1, -1, 225], [0, -1, 270], [-1, -1, 315]];
  let best = null;
  for (const [dr, dc, bearing] of dirs) {
    const dist = CELL_M * (dr && dc ? Math.SQRT2 : 1);
    const drop = (centre - at(h + dr, h + dc)) / dist;
    if (drop > 0 && (!best || drop > best.drop)) best = { bearing, drop };
  }
  return {
    version: TERRAIN_VERSION,
    elevation: centre,
    slopeDeg: sa.slopeDeg,
    slopePct: sa.slopePct,
    aspectDeg: sa.aspectDeg,
    aspectLabel: compassLabel(sa.aspectDeg),
    tpi270,
    tpi1000,
    relief540: relief,
    lowerShare,
    depression: lowerShare <= 0.1 && tpi270 < -0.5,
    drainageBearing: best ? best.bearing : null,
    gridValues: g,
    ringValues: ringVals,
  };
}

export async function runTerrain(lat, lng, { elevationProvider }) {
  const plan = samplingPlan(lat, lng);
  const res = await elevationProvider(plan.points);
  const t = analyzeTerrain(plan, res.values);
  const meta = { source: res.source, retrievedAt: res.retrievedAt, resolution: '~90 m (Copernicus DEM GLO-90, surface model)' };
  const ind = (id, value, unit, kind, method) => ({ id, value, unit, kind, method, ...meta });
  return {
    module: 'terrain',
    status: 'ok',
    result: t,
    indicators: [
      ind('elevation', round(t.elevation, 1), 'm a.s.l.', 'modelled', 'DEM value at nearest sample'),
      ind('slope', round(t.slopePct, 1), '%', 'derived', 'Horn (1981) 3×3, 90 m cells'),
      ind('aspect', t.aspectLabel, '', 'derived', 'Downslope direction from Horn gradient'),
      ind('tpi270', round(t.tpi270, 2), 'm', 'derived', 'Centre minus mean of 7×7 window (≈540 m)'),
      ind('tpi1000', round(t.tpi1000, 2), 'm', 'derived', 'Centre minus mean of 8 points at 1 km'),
      ind('relief540', round(t.relief540, 1), 'm', 'derived', 'Max−min within 7×7 window'),
      ind('drainage', t.drainageBearing == null ? 'none' : t.drainageBearing + '°', '', 'derived', 'D8 steepest descent'),
    ],
    criteria: { slope: { value: t.slopePct, quality: 0.6, ...meta } },
    alerts: [],
    notes: ['dem_surface_model', 'dem_resolution'],
  };
}

const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
