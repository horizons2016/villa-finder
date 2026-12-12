# Architecture

## MVP (implemented): static, client-side, keyless

```
Browser (GitHub Pages /smart/)
 ├─ UI: index.html + js/app.js (Leaflet 1.9.4, AR/EN)
 ├─ assess.js ── orchestrator (Promise.all, per-module failure isolation)
 │    ├─ engines/terrain      ← providers/openmeteo.elevation  (65 pts / 1 call)
 │    ├─ engines/hazard       ← terrain + OSM + climate (pure rules)
 │    ├─ engines/climate      ← providers/openmeteo.era5Daily  (1 call)
 │    ├─ engines/environment  ← providers/openmeteo.airQuality (1 call) + OSM
 │    ├─ engines/accessibility← OSM + providers/osm.osrmTable  (1 call)
 │    ├─ engines/market       ← ../data/muscat.json (local, same origin)
 │    └─ core/scoring         ← pure MCDA + sensitivity
 ├─ providers/osm.overpass    (ONE combined Overpass query per assessment)
 └─ providers/http            host allow-list · timeout · localStorage TTL cache
```

**Why static first:** the existing product is a GitHub Pages site. Every MVP source used here is keyless and CORS-enabled, so the MVP needs no server, secrets or hosting cost. The directive also says not to add infrastructure before the MVP is validated.

**Limits of the static design:** no secrets, no raster processing (COGs), no shared cache, and it depends on free public endpoints that are **non-commercial / fair-use only**. These limits are why production needs a backend.

## Data separation
| Class | Where |
|---|---|
| Raw third-party data | fetched at runtime and cached only in the user's browser (TTL: DEM 365 d, ERA5 30 d, OSM 7 d, AQ 1 d) |
| Derived analytical data | the assessment record (in memory, optional local save / JSON export) |
| Licensed datasets | none yet |
| RAI-owned data | `data/*.json` listing snapshots (licence unclear, see PHASE0_AUDIT) |
| User preferences & private assessments | `localStorage` on the user's device only, never transmitted |

## Assessment record (`rsp-assessment-1`)
`{ input, modules{terrain,hazard,environment,climate,accessibility,market}, criteriaInputs, weights, score{score,coverage,confidence,rows[],missing,suppressedReasons}, sensitivity, hazard{level,alerts[]}, freshness, osm, versions, errors, planned[] }`. Each indicator carries `source, retrievedAt, resolution, method, kind`.

## Phase 2 target (documented, not built)
```
Static frontend (Pages) ──HTTPS──► FastAPI (Python 3.12) on a small VM / Cloud Run
                                   ├─ rasterio/GeoPandas/Shapely/PyProj
                                   ├─ STAC (Earth Search / Planetary Computer) → COG windowed reads
                                   │    Copernicus DEM GLO-30, ESA WorldCover, JRC GSW, Sentinel-2
                                   ├─ self-hosted OSRM (Oman extract) + PostGIS OSM extract
                                   ├─ Redis/disk cache by (dataset, AOI buffer, version)
                                   ├─ secrets in env / secret manager (TomTom, Open-Meteo commercial)
                                   └─ auth + rate limits; Postgres/PostGIS for saved assessments
```
The JS engines keep the same interfaces. Only the provider functions switch to backend endpoints, so the scoring and report code stays the same.
