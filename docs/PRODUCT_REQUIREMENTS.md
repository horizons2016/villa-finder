# Product Requirements: RAI Smart Property (رأي العقاري الذكي)

**Core question:** *How suitable is this specific property or location for this user's needs, given the available evidence, risks, preferences and uncertainty?*

Market: Oman first. The design (WGS84, provider interfaces, registry) is not tied to Oman, apart from the market data and the Oman bounding-box warning.

## Status by requirement (2026-12-12)
Legend: ✅ completed & tested · 🟡 implemented, not fully validated · 🔵 in progress · ⛔ blocked · ⚪ planned

| Area | Requirement | Status |
|---|---|---|
| Entry | Lat/lng, map click | ✅ (UI smoke-tested headless) |
| | Existing database property (ID / Oman Real link) | ✅ |
| | Address search | 🟡 Nominatim, live call not verified |
| | Listing link from other portals | ⚪ (only IDs from our DB are matched; external pages are never fetched) |
| | Boundary polygon | ⚪ |
| Objectives | 8 purposes incl. custom; property details; destinations (≤5); adjustable weights | ✅ |
| M1 Terrain | elevation, slope, aspect, relative elevation, relief, depressions, drainage | 🟡 math tested on synthetic surfaces; live DEM call not verified |
| M2 Hazard | wadi/coast proximity, DEM susceptibility, regional extreme rain; evidence types separated; independent alerts | 🟡 rules tested; ⛔ official hazard zones; ⚪ JRC GSW / Sentinel-1 events |
| M3 Environment | regional AQ, industrial/road proxies, noise proxy, green space | 🟡; ⚪ LST, NDVI |
| M4 Climate & solar | ERA5 temp/rain/wind/humidity/solar; terrain shading rule | 🟡; building shading unavailable (by design) |
| M5 Accessibility | 6 service types + main roads; straight-line vs road distance/time; destinations | 🟡; ⛔ traffic data |
| M6 Urban growth | — | ⚪ Phase 2 (needs backend) |
| M7 Market | comparables, median/IQR OMR/m², period, sample size, vs-median; asking ≠ transaction | ✅ on real snapshot; ⚪ history, rental yields, transactions |
| M8 Neighbourhood | aggregated field data structure | ⚪ interface defined |
| Decision engine | weighting, profiles, normalisation, direction, non-linear, thresholds, missing data, quality weighting, coverage, suppression, sensitivity, traceability | ✅ |
| | AHP, spatial statistics | ⚪ |
| AI assistant | grounded bilingual explanation | 🟡 deterministic templates (no LLM); ⚪ LLM via backend |
| UI pages (10 requested) | Analyze+map, Profile/report, Compare+Saved, Data catalog+Methodology | ✅ 4 combined views covering pages 1–6, 8, 9 |
| | Historical market explorer, Admin/monitoring | ⚪ |
| Map | OSM + satellite basemaps, listings, services, wadis/roads, radius | ✅; ⚪ hazard rasters, land cover, historical imagery |
| Report | bilingual, printable, evidence, freshness, resolution, confidence, unknowns, checks | ✅ (browser print → PDF) |
