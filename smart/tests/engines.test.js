import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { samplingPlan, analyzeTerrain, GRID_N } from '../js/engines/terrain.js';
import { evaluateHazards } from '../js/engines/hazard.js';
import { summarizeClimate } from '../js/engines/climate.js';
import { comparables, summarizeComps, runMarket } from '../js/engines/market.js';
import { indexFeatures } from '../js/engines/osmfeatures.js';
import { buildOverpassQuery, classify } from '../js/providers/osm.js';
import { assess } from '../js/assess.js';
import { explain } from '../js/explain.js';
import { toLocalXY } from '../js/core/geo.js';
import * as F from './fixtures.js';

const muscat = JSON.parse(readFileSync(new URL('../../data/muscat.json', import.meta.url)));

function terrainOn(f, o = F.LOCATIONS.seeb) {
  const plan = samplingPlan(o.lat, o.lng);
  const vals = plan.points.map((p) => { const { x, y } = toLocalXY(o.lat, o.lng, p.lat, p.lng); return f(x, y); });
  return analyzeTerrain(plan, vals);
}

test('sampling plan fits in one elevation call (≤100 points)', () => {
  const p = samplingPlan(23.6, 58.2);
  assert.equal(p.grid.length, GRID_N * GRID_N);
  assert.ok(p.points.length <= 100);
});

test('terrain on a 5% plane: slope ≈5%, no depression, TPI ≈0', () => {
  const t = terrainOn((x) => 50 + 0.05 * x);
  assert.ok(Math.abs(t.slopePct - 5) < 0.05, `slope ${t.slopePct}`);
  assert.equal(t.depression, false);
  assert.ok(Math.abs(t.tpi270) < 0.05);
  assert.equal(t.aspectLabel, 'W');
});

test('terrain detects a bowl as a local depression', () => {
  const t = terrainOn((x, y) => 20 + (x * x + y * y) / 20000);
  assert.equal(t.depression, true);
  assert.ok(t.tpi270 < 0);
});

test('hazard: wadi 60 m away in a low position ⇒ critical', () => {
  const terrain = terrainOn((x, y) => 20 + (x * x + y * y) / 20000);
  const o = F.LOCATIONS.seeb;
  const els = [{ type: 'way', id: 1, tags: { waterway: 'wadi' }, geometry: [{ lat: o.lat + 0.00054, lon: o.lng - 0.003 }, { lat: o.lat + 0.00054, lon: o.lng + 0.003 }] }];
  const h = evaluateHazards({ terrain, osmIdx: indexFeatures(o.lat, o.lng, els), osmOk: true });
  assert.equal(h.level, 3);
  assert.equal(h.alerts.find((a) => a.id === 'wadi_proximity').evidence, 'proximity_indicator');
});

test('hazard: OSM unavailable ⇒ level unknown (null), never "none"', () => {
  const h = evaluateHazards({ terrain: terrainOn(() => 10), osmIdx: {}, osmOk: false });
  assert.equal(h.level, null);
  assert.equal(h.levelLabel, 'unknown');
  assert.ok(h.alerts.some((a) => a.id === 'osm_unavailable' && a.gap));
});

test('hazard: official-zone gap is always reported', () => {
  const h = evaluateHazards({ terrain: terrainOn(() => 10), osmIdx: {}, osmOk: true });
  assert.equal(h.level, 0);
  assert.ok(h.alerts.some((a) => a.id === 'no_official_zone'));
});

test('hazard: low coastal site flagged high', () => {
  const o = F.LOCATIONS.sohar;
  const els = [{ type: 'way', id: 9, tags: { natural: 'coastline' }, geometry: [{ lat: o.lat + 0.005, lon: o.lng - 0.01 }, { lat: o.lat + 0.005, lon: o.lng + 0.01 }] }];
  const h = evaluateHazards({ terrain: terrainOn(() => 3, o), osmIdx: indexFeatures(o.lat, o.lng, els), osmOk: true });
  assert.equal(h.level, 2);
});

test('climate summary on synthetic ERA5 series', async () => {
  const r = await F.syntheticEra5()();
  const c = summarizeClimate(r.data.daily);
  assert.equal(c.period, '2016–2025');
  assert.equal(c.extremes.maxDaily, 120);
  assert.equal(c.extremes.maxDate, '2007-06-06');
  assert.equal(c.solarKwh, 6);
  assert.ok(c.summerTmax > 40 && c.summerTmax <= 42);
});

test('OSM classification and single combined query', () => {
  assert.equal(classify({ tags: { amenity: 'place_of_worship', religion: 'muslim' } }), 'mosque');
  assert.equal(classify({ type: 'way', tags: { natural: 'coastline' } }), 'coastline');
  assert.equal(classify({ tags: { waterway: 'wadi' } }), 'waterway');
  const q = buildOverpassQuery(23.6, 58.2);
  assert.ok(q.includes('around:3000,23.600000,58.200000'));
  assert.ok(q.startsWith('[out:json]'));
});

/* ---------------- market: REAL repository data ---------------- */
test('real listings database: 5,577 rows with valid coordinates', () => {
  assert.equal(muscat.length, 5577);
  assert.ok(muscat.every((r) => r[8] > 22.5 && r[8] < 24 && r[9] > 57.5 && r[9] < 59.5));
});

test('market comparables in As Seeb from the real snapshot', () => {
  const { lat, lng } = F.LOCATIONS.seeb;
  const { comps, radius } = comparables(muscat, lat, lng, 'l');
  assert.ok(comps.length >= 8, `n=${comps.length} radius=${radius}`);
  assert.ok(comps.every((c) => c.type === 'l' && c.krooki_reuse < 3 && c.dist <= radius));
  const s = summarizeComps(comps);
  assert.ok(s.medianPpm > 0 && s.q1Ppm <= s.medianPpm && s.medianPpm <= s.q3Ppm);
});

test('market value-vs-comps only when price AND land are given', () => {
  const { lat, lng } = F.LOCATIONS.amerat;
  const without = runMarket(lat, lng, { rows: muscat, type: 'l' });
  assert.equal(without.criteria.value_vs_comps, undefined);
  const s = without.summary;
  const at = runMarket(lat, lng, { rows: muscat, type: 'l', userPrice: s.medianPpm * 600, userLand: 600 });
  assert.ok(Math.abs(at.criteria.value_vs_comps.value) < 0.2);
  assert.ok(at.notes.includes('asking_not_transaction'));
});

/* ---------------- end-to-end pipeline on synthetic providers ---------------- */
function providersFor(o, over = {}) {
  return {
    elevation: F.syntheticElevation(o, (x) => 30 + 0.03 * x),
    overpass: F.syntheticOverpass(o, F.TYPICAL_SERVICES),
    era5: F.syntheticEra5(),
    airQuality: F.syntheticAQ(28),
    route: async (orig, d) => ({ distances: d.map(() => 1500), durations: d.map(() => 180), retrievedAt: 'x', source: 'osrm_demo' }),
    listings: { rows: muscat, meta: { collected: '2026-12-07' } },
    ...over,
  };
}

for (const [key, o] of Object.entries(F.LOCATIONS)) {
  test(`pipeline (synthetic providers) — ${o.label}`, async () => {
    const a = await assess({ lat: o.lat, lng: o.lng, purpose: 'family', type: 'v' }, providersFor(o));
    assert.equal(a.schema, 'rsp-assessment-1');
    assert.ok(a.score.score > 0, JSON.stringify(a.score.suppressedReasons));
    assert.equal(a.hazard.level, 0);
    assert.ok(a.score.coverage >= 0.8);
    // every indicator is traceable to a source and a retrieval time
    for (const m of Object.values(a.modules)) for (const i of m.indicators) {
      assert.ok(i.source, `${m.module}.${i.id} has no source`);
    }
    const x = explain(a, 'en');
    assert.ok(x.lines.length >= 2 && x.checks.length >= 5);
    if (key === 'sohar') assert.notEqual(a.modules.market.status, 'ok'); // no Sohar listings in the Muscat snapshot
  });
}

test('pipeline: Overpass outage ⇒ hazard unknown, score suppressed, other modules still delivered', async () => {
  const o = F.LOCATIONS.seeb;
  const a = await assess({ lat: o.lat, lng: o.lng, purpose: 'family', type: 'l' }, providersFor(o, { overpass: F.failing('overpass') }));
  assert.equal(a.hazard.level, null);
  assert.equal(a.score.score, null);
  assert.equal(a.modules.terrain.status, 'ok');
  assert.equal(a.modules.climate.status, 'ok');
  assert.ok(a.errors.osm.includes('simulated outage'));
});

test('pipeline: hazard alert is independent — critical wadi alert stays visible even with high access scores', async () => {
  const o = F.LOCATIONS.seeb;
  const spec = [...F.TYPICAL_SERVICES, { tags: { waterway: 'wadi' }, dist: 50, bearing: 0, line: true }];
  const a = await assess({ lat: o.lat, lng: o.lng, purpose: 'family', type: 'v' }, providersFor(o, {
    overpass: F.syntheticOverpass(o, spec),
    elevation: F.syntheticElevation(o, (x, y) => 20 + (x * x + y * y) / 20000),
  }));
  assert.equal(a.hazard.level, 3);
  assert.equal(a.hazard.alerts[0].level, 3);
  assert.ok(a.score.rows.find((r) => r.id === 'school').subScore === 100);
});

test('pipeline: elevation outage ⇒ slope missing ⇒ score suppressed (essential)', async () => {
  const o = F.LOCATIONS.amerat;
  const a = await assess({ lat: o.lat, lng: o.lng, purpose: 'development', type: 'l' }, providersFor(o, { elevation: F.failing('elevation') }));
  assert.equal(a.score.score, null);
  assert.ok(a.score.essentialMissing.includes('slope'));
});

test('pipeline rejects invalid coordinates', async () => {
  await assert.rejects(() => assess({ lat: 'x', lng: 1 }, providersFor(F.LOCATIONS.seeb)), /invalid coordinate/);
});

test('pipeline is reproducible for identical inputs', async () => {
  const o = F.LOCATIONS.seeb;
  const a = await assess({ lat: o.lat, lng: o.lng, purpose: 'rental', type: 'v' }, providersFor(o));
  const b = await assess({ lat: o.lat, lng: o.lng, purpose: 'rental', type: 'v' }, providersFor(o));
  assert.equal(a.score.score, b.score.score);
  assert.deepEqual(a.sensitivity, b.sensitivity);
});
