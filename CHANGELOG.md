# Changelog

## [Unreleased] — feature/smart-property-intelligence

### Added
- **RAI Smart Property MVP** (`/smart/`): a static, bilingual (AR RTL / EN LTR) location-intelligence page.
  - Start an assessment from coordinates, a map click, an address search (Nominatim), or a listing ID / Oman Real link that exists in `data/muscat.json`.
  - Engines: terrain (Copernicus DEM GLO-90 via Open-Meteo, Horn slope/aspect, TPI, depressions, D8 drainage), hazard screening (OSM wadis and coast, DEM depressions, ERA5 extreme rainfall, with evidence types kept separate), climate & solar (ERA5 1991–last year), environment (CAMS regional air quality, OSM industrial/road proxies), accessibility (OSM services, OSRM road distance/time, free-flow only), and market (comparables from the existing listing snapshot, asking prices only).
  - Explainable MCDA engine: 14 criteria, 7 provisional purpose profiles, user weight sliders with instant re-scoring, missing-data renormalisation, coverage and confidence, score suppression, one-at-a-time and Monte-Carlo sensitivity.
  - Printable bilingual report with an evidence table (source, retrieval time, resolution, method, model version), unknowns and recommended checks. JSON export.
  - Saved assessments stored locally in the browser, plus a comparison table.
  - Data catalog page rendered from `smart/data/registry.json`.
- 39 automated tests (`cd smart && npm test`).
- Docs: AGENTS.md, docs/PHASE0_AUDIT.md, PRODUCT_REQUIREMENTS, DATA_CATALOG, ARCHITECTURE, SCORING_METHODOLOGY, SECURITY, DEPLOYMENT, TEST_REPORT, ROADMAP.

### Unchanged
- `/`, `/muscat/`, `/jaalan/` and all `data/` files.

## 2026-12-15 — isolated source-verification branch
- Added a one-shot live diagnostic for the six existing adapters, with per-source status and safe metadata; no registry status promotion or production changes.
- Added a controlled network-outage regression test and isolated CI workflow for non-production evaluation.

- Actual smoke results: five sources retrieved and parsed; Overpass returned an error on the targeted retest. All 40 regressions passed on both runs. Registry records server probe evidence separately from browser status.
