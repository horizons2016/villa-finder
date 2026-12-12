// Module 7 — Real Estate Market Intelligence (reuses data/muscat.json).
// IMPORTANT: these are ASKING prices from online listings (Oman Real, collected 2026-12-07), NOT transaction prices.
import { haversine, stats } from '../core/geo.js';

export const MARKET_VERSION = 'market-0.1.0';
// Row layout of data/muscat.json (see claude/villa-finder notes / README):
export const COLS = ['id', 'type', 'price', 'land', 'build', 'rooms', 'wilayat', 'area', 'lat', 'lng', 'krooki', 'posted', 'dup_count', 'dup_max_price', 'ppm', 'vs_median', 'krooki_reuse'];
export const TYPE_LABEL = { v: { en: 'Villa / house', ar: 'فيلا / منزل' }, l: { en: 'Residential land', ar: 'أرض سكنية' }, m: { en: 'Residential/commercial land', ar: 'أرض سكنية تجارية' } };

export function rowToObj(r) {
  const o = {};
  COLS.forEach((c, i) => { o[c] = r[i]; });
  return o;
}

/**
 * Find comparables of the same type around a point, widening the radius until minN is reached.
 * Listings whose krooki is reused ≥3 times are excluded (location likely approximate).
 */
export function comparables(rows, lat, lng, type, { radii = [1000, 2000, 3000, 5000], minN = 8 } = {}) {
  const pool = rows
    .map(rowToObj)
    .filter((o) => o.type === type && o.land > 0 && o.price >= 1000 && (o.krooki_reuse ?? 0) < 3)
    .map((o) => ({ ...o, dist: haversine(lat, lng, o.lat, o.lng) }));
  let radius = radii[radii.length - 1];
  let sel = [];
  for (const r of radii) {
    sel = pool.filter((o) => o.dist <= r);
    radius = r;
    if (sel.length >= minN) break;
  }
  const excludedApprox = rows.filter((r) => r[1] === type && (r[16] ?? 0) >= 3 && haversine(lat, lng, r[8], r[9]) <= radius).length;
  return { radius, comps: sel.sort((a, b) => a.dist - b.dist), excludedApprox };
}

export function summarizeComps(comps) {
  const ppm = comps.map((c) => c.price / c.land);
  const prices = comps.map((c) => c.price);
  const dates = comps.map((c) => c.posted).filter(Boolean).sort();
  return {
    n: comps.length,
    medianPpm: round(stats.median(ppm), 1),
    q1Ppm: round(stats.quantile(ppm, 0.25), 1),
    q3Ppm: round(stats.quantile(ppm, 0.75), 1),
    medianPrice: Math.round(stats.median(prices)),
    period: dates.length ? `${dates[0]}–${dates[dates.length - 1]}` : null,
    duplicates: comps.filter((c) => c.dup_count > 1).length,
  };
}

export function runMarket(lat, lng, { rows, rowsMeta, type = 'v', userPrice, userLand }) {
  if (!rows?.length) return { module: 'market', status: 'unavailable', indicators: [], criteria: {}, alerts: [], notes: ['no_listing_data'] };
  const { radius, comps, excludedApprox } = comparables(rows, lat, lng, type);
  const meta = { source: 'rai_listings_omanreal_2026_12', retrievedAt: rowsMeta?.collected || '2026-12-07', resolution: 'listing-level; location = krooki/agent pin' };
  if (comps.length < 3) {
    return { module: 'market', status: 'unavailable', indicators: [{ id: 'comps_n', value: comps.length, unit: 'listings', kind: 'listing', method: `Same type within ${radius} m`, ...meta }], criteria: {}, alerts: [], notes: ['asking_not_transaction', 'too_few_comps'], comps };
  }
  const s = summarizeComps(comps);
  const indicators = [
    { id: 'comps_n', value: s.n, unit: 'listings', kind: 'listing', method: `${TYPE_LABEL[type].en} within ${radius} m; ${excludedApprox} approximate-location listings excluded`, ...meta },
    { id: 'median_ppm', value: s.medianPpm, unit: 'OMR/m² land', kind: 'listing', method: `Median asking price ÷ land area (IQR ${s.q1Ppm}–${s.q3Ppm})`, ...meta },
    { id: 'median_price', value: s.medianPrice, unit: 'OMR', kind: 'listing', method: 'Median asking price', ...meta },
    { id: 'comps_period', value: s.period, unit: '', kind: 'listing', method: 'Posting dates of comparables', ...meta },
  ];
  const criteria = {};
  let vsComps = null;
  if (userPrice > 0 && userLand > 0) {
    const ppm = userPrice / userLand;
    vsComps = round((ppm / s.medianPpm - 1) * 100, 1);
    const rank = stats.percentRank(comps.map((c) => c.price / c.land), ppm);
    indicators.push({ id: 'user_ppm', value: round(ppm, 1), unit: 'OMR/m² land', kind: 'user', method: 'Entered price ÷ entered land area', source: 'user_input', retrievedAt: new Date().toISOString(), resolution: '' });
    indicators.push({ id: 'vs_comps', value: vsComps, unit: '%', kind: 'derived', method: `vs median of ${s.n} comparables; percentile ${round(rank, 0)}`, ...meta });
    // quality rises with sample size, capped; asking-price data → max 0.6
    criteria.value_vs_comps = { value: vsComps, quality: Math.min(0.6, 0.2 + s.n / 50), ...meta };
  }
  return { module: 'market', status: 'ok', summary: s, radius, comps: comps.slice(0, 40), indicators, criteria, alerts: [], notes: ['asking_not_transaction', 'no_rental_data'] };
}

const round = (x, d) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);
