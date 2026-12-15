# Test Report

Run date: 2026-12-12 · Node v22 · `cd smart && npm test`

## Summary
| Suite | Result |
|---|---|
| Unit + pipeline tests (`smart/tests/*.test.js`) | **39 / 39 pass** |
| Headless UI smoke test (Chrome, desktop 1360 px + mobile 390 px, synthetic provider responses injected by request interception) | pass: analyse → profile → language switch → weight re-score → save → compare → catalog; no page errors |
| Live retrieval from external APIs | **NOT RUN.** The build sandbox has no network access to Open-Meteo / Overpass / OSRM / Nominatim, and Claude in Chrome was not connected. **This must be done in a real browser before claiming integration.** |

## Coverage against acceptance criteria
| Criterion | Evidence |
|---|---|
| Coordinate accuracy / CRS | haversine vs πR/180; destination round trip; Muscat–Sohar distance band; local projection point–line distance (±2 m at 1 km); all WGS84 |
| Real dataset retrieval | Local real data only: `data/muscat.json` (5,577 rows) is read and used for comparables in tests. External: pending (see above) |
| Known elevation/distance calculations | Horn slope on analytic planes (10% → 10.000%, aspect 270°/180°), flat → 0/null, bowl → depression, 5% plane through the full sampling plan |
| Unit consistency | metres, %, °C, mm, kWh/m²/day (MJ ÷ 3.6), OMR/m² land; units are shown with every indicator |
| Missing / low-quality data | missing ≠ worst value; renormalised weights sum to 1; coverage drops; suppression at <60% and when essential criteria are missing |
| Risk warning independence | critical wadi alert kept with 100-point access sub-scores; Overpass outage → hazard **unknown** and score suppressed |
| User weight changes | raising a weak criterion's weight lowers the score and vice versa; UI re-score 85.2 → 75.3 when the PM2.5 weight was raised to 30 |
| Reproducibility | identical inputs → identical score and seeded sensitivity |
| Original listing functionality | original pages untouched (no diff outside `smart/`, `docs/`, root docs and a README addition) |
| Arabic RTL / mobile | screenshots reviewed in AR (rtl) and EN (ltr), desktop and 390 px |
| API failure handling | HTTP 503, timeout, simulated provider outages per module |
| Security | non-allow-listed host and plain-HTTP rejected; CSP present |
| Performance & cost | tests run in < 1 s; one call per provider per assessment (see DEPLOYMENT) |
| Test locations | Seeb, Al Amerat, Sohar (hypothetical points). Sohar correctly reports no market comparables (Muscat-only snapshot) |

Synthetic fixtures are confined to `smart/tests/fixtures.js` and labelled SYNTHETIC.

## Raw output
```
ok 1 - haversine: 1° of latitude equals πR/180
ok 2 - haversine: Muscat→Sohar order of magnitude (~190 km straight line)
ok 3 - destination/haversine round trip
ok 4 - Horn slope on a 10% eastward-rising plane: slope 10%, aspect west (270°)
ok 5 - Horn aspect on a north-rising plane is south (180°)
ok 6 - flat surface: slope 0, aspect null
ok 7 - coordinate validation and parsing
ok 8 - point-to-polyline distance on a north–south line 1 km east
ok 9 - quantiles
ok 10 - value functions honour direction
ok 11 - missing data is NOT treated as zero: weights renormalise and coverage drops
ok 12 - score suppressed when the essential hazard criterion is missing (no "assumed safe")
ok 13 - score suppressed when coverage < 60%
ok 14 - changing user weights changes the score in the expected direction
ok 15 - profiles all produce a valid score on full data
ok 16 - sensitivity analysis is reproducible (seeded) and brackets the base score
ok 17 - rank stability: a dominated alternative never ranks first
ok 18 - http layer refuses non-allow-listed hosts (no unsafe external retrieval)
ok 19 - http layer reports timeouts and HTTP errors as provider errors
ok 20 - sampling plan fits in one elevation call (≤100 points)
ok 21 - terrain on a 5% plane: slope ≈5%, no depression, TPI ≈0
ok 22 - terrain detects a bowl as a local depression
ok 23 - hazard: wadi 60 m away in a low position ⇒ critical
ok 24 - hazard: OSM unavailable ⇒ level unknown (null), never "none"
ok 25 - hazard: official-zone gap is always reported
ok 26 - hazard: low coastal site flagged high
ok 27 - climate summary on synthetic ERA5 series
ok 28 - OSM classification and single combined query
ok 29 - real listings database: 5,577 rows with valid coordinates
ok 30 - market comparables in As Seeb from the real snapshot
ok 31 - market value-vs-comps only when price AND land are given
ok 32 - pipeline (synthetic providers) — As Seeb (hypothetical point)
ok 33 - pipeline (synthetic providers) — Al Amerat (hypothetical point)
ok 34 - pipeline (synthetic providers) — Sohar (hypothetical point)
ok 35 - pipeline: Overpass outage ⇒ hazard unknown, score suppressed, other modules still delivered
ok 36 - pipeline: hazard alert is independent — critical wadi alert stays visible even with high access scores
ok 37 - pipeline: elevation outage ⇒ slope missing ⇒ score suppressed (essential)
ok 38 - pipeline rejects invalid coordinates
ok 39 - pipeline is reproducible for identical inputs
# tests 39
# pass 39
# fail 0
```

## 2026-12-15 — source verification checkpoint
- New smoke script syntax check: passed (`node --check smart/scripts/verify-sources.mjs`).
- New outage regression: 1/1 passed (`node --test smart/tests/source-smoke.test.js`); all six failures were explicitly classified, no retries or false retrieval timestamps.
- Existing 39 tests above are historical evidence, not rerun in this local check. Full suite and live smoke are configured for the isolated CI branch; no result is claimed until the run is verified. No provider statuses advanced, and no production usage approved.

## Live CI evidence — 2026-12-15
- [Initial CI run](https://github.com/horizons2016/villa-finder/actions/runs/49447430036): 40/40 offline tests passed; 5/6 source adapters retrieved and validated real sample responses from the server environment: elevation (1 value), ERA5 (3 daily records), CAMS (2,232 hourly timestamps), OSRM (1 route), Nominatim (2 results). Overpass returned an unexpected JSON response; not verified.
- [Targeted Overpass retest](https://github.com/horizons2016/villa-finder/actions/runs/49447548176): 40/40 offline tests passed after fixing output verbosity to preserve geometry. The single live retest returned a JSON `error` field instead of `elements`; the root cause is not established. No further automated retries or false success claims.
- The registry now records separate `serverProbe` evidence for all six; browser-level/runtime status remains pending. No scheduled refresh or production deployment and no change to usage rights.
