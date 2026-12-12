// Modules registered but NOT yet implemented. They return an explicit "planned/blocked" status so the UI and
// report can show them as missing evidence instead of silently omitting them.

export const PLANNED_MODULES = [
  {
    module: 'urban_growth',
    status: 'planned',
    phase: 2,
    reason: 'Needs server-side retrieval of ESA WorldCover / Sentinel-2 / GHSL time series (not CORS-accessible from a static page).',
    interface: 'runUrbanGrowth(lat, lng, {years, bufferM}) -> {builtUpShareByYear[], changePct, sources[]}',
  },
  {
    module: 'neighborhood',
    status: 'planned',
    phase: 2,
    reason: 'Awaiting RAI-owned field survey data. Only anonymised, aggregated cells (k ≥ 10 respondents) will be accepted.',
    interface: 'runNeighborhood(cellId) -> {satisfaction, cleanliness, safety, n, surveyDate} | null',
  },
  {
    module: 'official_hazard_zones',
    status: 'blocked',
    phase: 2,
    reason: 'No public machine-readable flood/wadi hazard layer found for Oman; requires authorisation from Ministry of Housing & Urban Planning / NSA.',
    interface: 'lookupHazardZone(lat, lng) -> {zone, authority, mapDate} | null',
  },
  {
    module: 'traffic',
    status: 'blocked',
    phase: 3,
    reason: 'Live/historical traffic (e.g. TomTom) needs a paid key and a server-side proxy — not authorised.',
    interface: 'travelTime(origin, dest, departAt) -> {minutes, source}',
  },
  {
    module: 'ai_assistant',
    status: 'planned',
    phase: 2,
    reason: 'LLM explanations need a backend (API keys must not ship to the browser). MVP uses deterministic templated explanations.',
    interface: 'explain(assessmentJSON, lang) -> {text, citations[]}',
  },
];
