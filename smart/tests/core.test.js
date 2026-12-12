import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haversine, destination, hornSlopeAspect, validateCoord, parseLatLng, pointPolylineDistance, EARTH_R, stats } from '../js/core/geo.js';
import { scoreLocation, sensitivity, rankStability, PROFILES, CRITERIA, piecewise } from '../js/core/scoring.js';
import { fetchJSON } from '../js/providers/http.js';

test('haversine: 1° of latitude equals πR/180', () => {
  const d = haversine(23, 58, 24, 58);
  assert.ok(Math.abs(d - (Math.PI * EARTH_R) / 180) < 0.01, `got ${d}`);
});

test('haversine: Muscat→Sohar order of magnitude (~190 km straight line)', () => {
  const d = haversine(23.588, 58.383, 24.347, 56.73);
  assert.ok(d > 180000 && d < 200000, `got ${d}`);
});

test('destination/haversine round trip', () => {
  for (const b of [0, 45, 133, 270]) {
    const p = destination(23.6, 58.2, b, 1234);
    assert.ok(Math.abs(haversine(23.6, 58.2, p.lat, p.lng) - 1234) < 0.01);
  }
});

test('Horn slope on a 10% eastward-rising plane: slope 10%, aspect west (270°)', () => {
  const c = 90;
  const z = [-1, 0, 1].map((dy) => [-1, 0, 1].map((dx) => 100 + 0.1 * dx * c));
  const r = hornSlopeAspect(z, c);
  assert.ok(Math.abs(r.slopePct - 10) < 1e-9);
  assert.ok(Math.abs(r.aspectDeg - 270) < 1e-9);
});

test('Horn aspect on a north-rising plane is south (180°)', () => {
  const z = [[10, 10, 10], [5, 5, 5], [0, 0, 0]]; // row 0 = north = highest
  assert.ok(Math.abs(hornSlopeAspect(z, 90).aspectDeg - 180) < 1e-9);
});

test('flat surface: slope 0, aspect null', () => {
  const r = hornSlopeAspect([[5, 5, 5], [5, 5, 5], [5, 5, 5]], 90);
  assert.equal(r.slopePct, 0);
  assert.equal(r.aspectDeg, null);
});

test('coordinate validation and parsing', () => {
  assert.equal(validateCoord('abc', 1).ok, false);
  assert.equal(validateCoord(91, 0).ok, false);
  assert.equal(validateCoord(23.6, 58.2).inOman, true);
  assert.equal(validateCoord(51.5, -0.1).inOman, false);
  const p = parseLatLng('https://maps.google.com/?q=@23.601101,58.179202,17z');
  assert.ok(p.ok && Math.abs(p.lat - 23.601101) < 1e-9 && Math.abs(p.lng - 58.179202) < 1e-9);
});

test('point-to-polyline distance on a north–south line 1 km east', () => {
  const a = destination(23.6, 58.2, 90, 1000);
  const line = [destination(a.lat, a.lng, 0, 500), destination(a.lat, a.lng, 180, 500)];
  const d = pointPolylineDistance(23.6, 58.2, line);
  assert.ok(Math.abs(d - 1000) < 2, `got ${d}`);
});

test('quantiles', () => {
  assert.equal(stats.median([1, 2, 3, 4]), 2.5);
  assert.equal(stats.quantile([0, 10], 0.25), 2.5);
});

/* ---------------- scoring engine ---------------- */
const full = () => ({
  hazard_screen: { value: 0, quality: 0.45 },
  slope: { value: 2, quality: 0.6 },
  school: { value: 700, quality: 0.5 },
  health: { value: 1800, quality: 0.5 },
  mosque: { value: 300, quality: 0.35 },
  retail: { value: 1200, quality: 0.5 },
  park: { value: 900, quality: 0.5 },
  transit: { value: 650, quality: 0.5 },
  major_road: { value: 600, quality: 0.5 },
  industrial: { value: 3001, quality: 0.45 },
  pm25: { value: 30, quality: 0.3 },
  heat: { value: 42, quality: 0.5 },
  solar: { value: 6, quality: 0.5 },
});

test('value functions honour direction', () => {
  assert.ok(CRITERIA.school.fn(500) > CRITERIA.school.fn(4000));
  assert.ok(CRITERIA.industrial.fn(3000) > CRITERIA.industrial.fn(200));
  assert.equal(piecewise([[0, 0], [10, 100]])(5), 50);
  assert.equal(CRITERIA.school.fn(null), null);
});

test('missing data is NOT treated as zero: weights renormalise and coverage drops', () => {
  const ind = full();
  const all = scoreLocation(ind, PROFILES.family);
  delete ind.pm25; // missing
  const miss = scoreLocation(ind, PROFILES.family);
  const zeroed = scoreLocation({ ...full(), pm25: { value: 1000, quality: 0.3 } }, PROFILES.family); // worst value
  assert.ok(miss.coverage < all.coverage);
  assert.deepEqual(miss.missing.includes('pm25'), true);
  assert.ok(miss.score > zeroed.score, 'missing must not be scored like the worst value');
  const sumEff = miss.rows.reduce((s, r) => s + r.effectiveWeight, 0);
  assert.ok(Math.abs(sumEff - 1) < 1e-9);
});

test('score suppressed when the essential hazard criterion is missing (no "assumed safe")', () => {
  const ind = full();
  delete ind.hazard_screen;
  const r = scoreLocation(ind, PROFILES.family);
  assert.equal(r.score, null);
  assert.ok(r.suppressedReasons.includes('essential_missing'));
});

test('score suppressed when coverage < 60%', () => {
  const r = scoreLocation({ hazard_screen: { value: 0 }, slope: { value: 1 } }, PROFILES.family);
  assert.equal(r.score, null);
  assert.ok(r.suppressedReasons.includes('low_coverage'));
});

test('changing user weights changes the score in the expected direction', () => {
  const ind = full(); // pm25=30 is a weak point
  const base = scoreLocation(ind, PROFILES.family).score;
  const morePm = scoreLocation(ind, { ...PROFILES.family, pm25: 30 }).score;
  const moreMosque = scoreLocation(ind, { ...PROFILES.family, mosque: 30 }).score;
  assert.ok(morePm < base);
  assert.ok(moreMosque > base);
});

test('profiles all produce a valid score on full data', () => {
  for (const [p, w] of Object.entries(PROFILES)) {
    if (!w) continue;
    const r = scoreLocation(full(), w);
    assert.ok(r.score >= 0 && r.score <= 100, p);
  }
});

test('sensitivity analysis is reproducible (seeded) and brackets the base score', () => {
  const a = sensitivity(full(), PROFILES.family);
  const b = sensitivity(full(), PROFILES.family);
  assert.deepEqual(a, b);
  assert.ok(a.monteCarlo.p5 <= a.base && a.base <= a.monteCarlo.p95);
});

test('rank stability: a dominated alternative never ranks first', () => {
  const good = full();
  const bad = Object.fromEntries(Object.entries(full()).map(([k, v]) => [k, { ...v, value: k === 'hazard_screen' ? 0 : k === 'industrial' || k === 'solar' ? 0 : v.value * 3 }]));
  const s = rankStability([good, bad], PROFILES.family);
  assert.equal(s[1], 0);
});

test('http layer refuses non-allow-listed hosts (no unsafe external retrieval)', async () => {
  await assert.rejects(() => fetchJSON('x', 'https://evil.example.com/a'), /host not allowed/);
  await assert.rejects(() => fetchJSON('x', 'http://overpass-api.de/api/interpreter'), /host not allowed/);
});

test('http layer reports timeouts and HTTP errors as provider errors', async () => {
  const fetch500 = async () => ({ ok: false, status: 503 });
  await assert.rejects(() => fetchJSON('osm', 'https://overpass-api.de/api/status', { fetchImpl: fetch500 }), /HTTP 503/);
  const slow = (u, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(Object.assign(new Error('a'), { name: 'AbortError' }))));
  await assert.rejects(() => fetchJSON('osm', 'https://overpass-api.de/api/status', { fetchImpl: slow, timeoutMs: 20 }), /timeout/);
});
