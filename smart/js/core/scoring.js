// RAI Smart Property — Statistical Decision Intelligence Engine (explainable MCDA).
// Pure, deterministic and side-effect free so it can be unit-tested in Node.
//
// Design rules (see docs/SCORING_METHODOLOGY.md):
//  * Missing data is NEVER treated as zero or as "safe". Missing criteria are dropped, the remaining
//    weights are renormalised, and coverage is reported.
//  * The overall score is SUPPRESSED when coverage is below a threshold or an essential criterion is missing.
//  * Hazard alerts are produced by the hazard engine and reported separately; they cannot be offset by
//    high scores elsewhere (the score is shown next to, never instead of, the alerts).
//  * All weights are PROVISIONAL defaults pending validation.

export const ENGINE_VERSION = 'mcda-0.1.0';
export const MIN_COVERAGE = 0.6;

/** Piecewise-linear value function. pts: [[x0,y0],[x1,y1],...] sorted by x, y in 0..100. */
export function piecewise(pts) {
  return (x) => {
    if (!Number.isFinite(x)) return null;
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return pts[pts.length - 1][1];
  };
}

/**
 * Criterion catalogue. `value` keys refer to indicator ids produced by the engines.
 * direction is documented for humans; the value function already encodes it.
 */
export const CRITERIA = {
  hazard_screen: {
    group: 'hazard', essential: true, unit: 'level', direction: 'lower_is_better',
    label: { en: 'Natural-hazard screening', ar: 'فحص المخاطر الطبيعية' },
    // input: 0 = no flag, 1 = watch, 2 = high, 3 = critical
    fn: (lvl) => (lvl == null ? null : [100, 60, 25, 0][Math.max(0, Math.min(3, lvl))]),
  },
  slope: {
    group: 'terrain', essential: true, unit: '%', direction: 'lower_is_better',
    label: { en: 'Local slope', ar: 'انحدار الأرض' },
    fn: piecewise([[0, 100], [5, 100], [10, 75], [15, 45], [25, 10], [35, 0]]),
  },
  school: {
    group: 'access', unit: 'm', direction: 'lower_is_better',
    label: { en: 'Nearest school', ar: 'أقرب مدرسة' },
    fn: piecewise([[0, 100], [800, 100], [1500, 75], [3000, 35], [5000, 0]]),
  },
  health: {
    group: 'access', unit: 'm', direction: 'lower_is_better',
    label: { en: 'Nearest clinic / hospital', ar: 'أقرب مركز صحي / مستشفى' },
    fn: piecewise([[0, 100], [1500, 100], [3000, 70], [6000, 30], [10000, 0]]),
  },
  mosque: {
    group: 'access', unit: 'm', direction: 'lower_is_better',
    label: { en: 'Nearest mosque', ar: 'أقرب مسجد' },
    fn: piecewise([[0, 100], [400, 100], [800, 70], [1500, 30], [3000, 0]]),
  },
  retail: {
    group: 'access', unit: 'm', direction: 'lower_is_better',
    label: { en: 'Nearest supermarket / mall', ar: 'أقرب سوق / مركز تجاري' },
    fn: piecewise([[0, 100], [1000, 100], [2500, 65], [5000, 25], [8000, 0]]),
  },
  park: {
    group: 'access', unit: 'm', direction: 'lower_is_better',
    label: { en: 'Nearest park', ar: 'أقرب حديقة' },
    fn: piecewise([[0, 100], [500, 100], [1500, 60], [3000, 20], [5000, 0]]),
  },
  transit: {
    group: 'access', unit: 'm', direction: 'lower_is_better',
    label: { en: 'Nearest bus stop', ar: 'أقرب موقف حافلات' },
    fn: piecewise([[0, 100], [500, 100], [1000, 60], [2000, 20], [3000, 0]]),
  },
  major_road: {
    group: 'access', unit: 'm', direction: 'non_linear',
    label: { en: 'Main-road access (not too close)', ar: 'الوصول لطريق رئيسي (دون التصاق)' },
    // too close = noise/safety, too far = poor access; optimum 250–1500 m
    fn: piecewise([[0, 30], [100, 50], [250, 100], [1500, 100], [4000, 50], [8000, 10]]),
  },
  industrial: {
    group: 'environment', unit: 'm', direction: 'higher_is_better',
    label: { en: 'Distance from industrial land', ar: 'البعد عن المناطق الصناعية' },
    fn: piecewise([[0, 0], [500, 20], [1500, 70], [3000, 100]]),
  },
  pm25: {
    group: 'environment', unit: 'µg/m³', direction: 'lower_is_better',
    label: { en: 'Regional PM2.5 (modelled)', ar: 'الجسيمات الدقيقة PM2.5 (إقليمي، نموذجي)' },
    // WHO AQG 2021: annual 5; interim targets 10/15/25/35
    fn: piecewise([[0, 100], [5, 100], [15, 70], [25, 45], [35, 20], [50, 0]]),
  },
  heat: {
    group: 'climate', unit: '°C', direction: 'lower_is_better',
    label: { en: 'Summer heat (mean Jun–Aug max)', ar: 'حرارة الصيف (متوسط العظمى يونيو–أغسطس)' },
    fn: piecewise([[30, 100], [36, 80], [40, 55], [44, 25], [48, 0]]),
  },
  solar: {
    group: 'climate', unit: 'kWh/m²/day', direction: 'higher_is_better',
    label: { en: 'Solar resource', ar: 'الإشعاع الشمسي' },
    fn: piecewise([[3, 0], [4.5, 50], [5.5, 85], [6.2, 100]]),
  },
  value_vs_comps: {
    group: 'market', unit: '%', direction: 'lower_is_better',
    label: { en: 'Asking price vs comparable median', ar: 'السعر المطلوب مقابل وسيط المقارنات' },
    fn: piecewise([[-30, 100], [-10, 85], [0, 65], [10, 45], [25, 15], [40, 0]]),
  },
};

/**
 * Default weight profiles by purpose. PROVISIONAL — expert judgement, not yet validated (AHP planned).
 * Weights need not sum to 100; they are normalised at run time.
 */
export const PROFILES = {
  family: { hazard_screen: 18, slope: 6, school: 14, health: 8, mosque: 10, retail: 8, park: 6, transit: 2, major_road: 6, industrial: 8, pm25: 4, heat: 3, solar: 1, value_vs_comps: 6 },
  personal: { hazard_screen: 18, slope: 6, school: 4, health: 9, mosque: 10, retail: 10, park: 6, transit: 4, major_road: 9, industrial: 8, pm25: 5, heat: 4, solar: 1, value_vs_comps: 6 },
  rental: { hazard_screen: 16, slope: 4, school: 8, health: 6, mosque: 6, retail: 12, park: 3, transit: 8, major_road: 12, industrial: 6, pm25: 3, heat: 2, solar: 0, value_vs_comps: 14 },
  long_term: { hazard_screen: 20, slope: 8, school: 6, health: 5, mosque: 5, retail: 7, park: 3, transit: 4, major_road: 10, industrial: 8, pm25: 3, heat: 2, solar: 1, value_vs_comps: 18 },
  retirement: { hazard_screen: 18, slope: 10, school: 0, health: 16, mosque: 12, retail: 10, park: 8, transit: 4, major_road: 4, industrial: 8, pm25: 6, heat: 4, solar: 0, value_vs_comps: 0 },
  commercial: { hazard_screen: 16, slope: 6, school: 0, health: 2, mosque: 4, retail: 6, park: 0, transit: 10, major_road: 26, industrial: 4, pm25: 2, heat: 2, solar: 2, value_vs_comps: 20 },
  development: { hazard_screen: 24, slope: 16, school: 5, health: 4, mosque: 4, retail: 5, park: 2, transit: 3, major_road: 12, industrial: 6, pm25: 2, heat: 1, solar: 2, value_vs_comps: 14 },
  custom: null, // filled from the UI
};

/**
 * Score a location.
 * @param {Object} indicators  map criterionId -> {value, quality (0..1), source, retrievedAt}
 *                             (value null/undefined = missing)
 * @param {Object} weights     map criterionId -> raw weight (>=0)
 * @param {Object} [opts]      {minCoverage}
 */
export function scoreLocation(indicators, weights, opts = {}) {
  const minCoverage = opts.minCoverage ?? MIN_COVERAGE;
  const ids = Object.keys(weights).filter((k) => CRITERIA[k] && weights[k] > 0);
  const total = ids.reduce((s, k) => s + weights[k], 0);
  const rows = [];
  const missing = [];
  let avail = 0;
  for (const id of ids) {
    const ind = indicators[id];
    const v = ind?.value;
    const s = v == null ? null : CRITERIA[id].fn(v);
    const w = total > 0 ? weights[id] / total : 0;
    if (s == null) {
      missing.push(id);
      rows.push({ id, rawWeight: weights[id], nominalWeight: w, value: null, subScore: null, available: false, essential: !!CRITERIA[id].essential });
    } else {
      avail += w;
      rows.push({ id, rawWeight: weights[id], nominalWeight: w, value: v, subScore: s, quality: clamp01(ind.quality ?? 0.5), available: true, essential: !!CRITERIA[id].essential, source: ind.source, retrievedAt: ind.retrievedAt });
    }
  }
  const coverage = total > 0 ? avail : 0;
  for (const r of rows) {
    r.effectiveWeight = r.available && avail > 0 ? r.nominalWeight / avail : 0;
    r.contribution = r.available ? r.effectiveWeight * r.subScore : 0;
  }
  const essentialMissing = rows.filter((r) => r.essential && !r.available && r.rawWeight > 0).map((r) => r.id);
  const suppressedReasons = [];
  if (coverage < minCoverage) suppressedReasons.push('low_coverage');
  if (essentialMissing.length) suppressedReasons.push('essential_missing');
  const raw = rows.reduce((s, r) => s + r.contribution, 0);
  const confidence = avail > 0 ? rows.filter((r) => r.available).reduce((s, r) => s + r.effectiveWeight * r.quality, 0) * coverage : 0;
  return {
    engine: ENGINE_VERSION,
    score: suppressedReasons.length ? null : round1(raw),
    unsuppressedScore: round1(raw), // for diagnostics only; never displayed as the result when suppressed
    suppressed: suppressedReasons.length > 0,
    suppressedReasons,
    coverage: round3(coverage),
    confidence: round3(confidence),
    missing,
    essentialMissing,
    rows,
  };
}

/**
 * Sensitivity analysis.
 *  - One-at-a-time: each weight scaled by (1±delta); report the score swing per criterion.
 *  - Monte-Carlo: weights multiplied by random factors in [1-spread, 1+spread] (seeded), report P5/P50/P95.
 */
export function sensitivity(indicators, weights, { delta = 0.25, spread = 0.5, n = 300, seed = 42 } = {}) {
  const base = scoreLocation(indicators, weights, { minCoverage: 0 });
  const oat = [];
  for (const id of Object.keys(weights)) {
    if (!(weights[id] > 0)) continue;
    const up = scoreLocation(indicators, { ...weights, [id]: weights[id] * (1 + delta) }, { minCoverage: 0 }).unsuppressedScore;
    const dn = scoreLocation(indicators, { ...weights, [id]: weights[id] * (1 - delta) }, { minCoverage: 0 }).unsuppressedScore;
    oat.push({ id, up, down: dn, swing: round1(Math.abs(up - dn)) });
  }
  oat.sort((a, b) => b.swing - a.swing);
  const rnd = mulberry32(seed);
  const samples = [];
  for (let i = 0; i < n; i++) {
    const w = {};
    for (const id of Object.keys(weights)) w[id] = weights[id] * (1 - spread + 2 * spread * rnd());
    samples.push(scoreLocation(indicators, w, { minCoverage: 0 }).unsuppressedScore);
  }
  samples.sort((a, b) => a - b);
  const q = (p) => samples[Math.min(samples.length - 1, Math.floor(p * samples.length))];
  return { base: base.unsuppressedScore, oneAtATime: oat, monteCarlo: { n, spread, p5: q(0.05), p50: q(0.5), p95: q(0.95) } };
}

/** Rank-stability check across alternatives: share of Monte-Carlo draws in which each alternative ranks first. */
export function rankStability(alternatives, weights, { spread = 0.5, n = 300, seed = 7 } = {}) {
  const rnd = mulberry32(seed);
  const wins = alternatives.map(() => 0);
  for (let i = 0; i < n; i++) {
    const w = {};
    for (const id of Object.keys(weights)) w[id] = weights[id] * (1 - spread + 2 * spread * rnd());
    let best = -1;
    let bestS = -Infinity;
    alternatives.forEach((ind, j) => {
      const s = scoreLocation(ind, w).score;
      if (s != null && s > bestS) { bestS = s; best = j; }
    });
    if (best >= 0) wins[best]++;
  }
  return wins.map((x) => round3(x / n));
}

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function round1(x) { return Math.round(x * 10) / 10; }
function round3(x) { return Math.round(x * 1000) / 1000; }
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
