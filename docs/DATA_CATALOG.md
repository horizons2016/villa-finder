# Data Catalog

Generated from `smart/data/registry.json` (machine-readable source of truth, updated 2026-12-12).

## Status legend

- **local_verified**: Data file is in the repository and was read and profiled successfully.
- **verified_runtime_pending**: Integrated in code and called from the user's browser at runtime; a live retrieval has NOT yet been confirmed by the team (the build sandbox has no network access to these hosts). Must be confirmed in a browser before claiming integration.
- **planned**: Researched; not integrated.
- **blocked**: Cannot be integrated without authorisation, payment or a backend.
- **pending_authorization**: Requires a data-sharing agreement or account.

> As of 2026-12-12, **no external API has a confirmed live retrieval.** The build sandbox could not reach these hosts. All runtime sources stay `verified_runtime_pending` until someone runs an assessment in a real browser and records `lastRetrieval`.

## Summary

| Dataset | Status | Resolution | Licence / commercial reuse |
|---|---|---|---|
| RAI Muscat listings snapshot (from Oman Real) | local_verified | listing point (krooki / agent pin); 883 rows share a krooki used ≥3 times → approximate | UNCLEAR — collected from a commercial portal's web API; no redistribution licence on record · NOT cleared |
| Seeb/Mabaila villa shortlist (74 listings, manually verified) | local_verified | — | UNCLEAR — third-party listing content · NOT cleared |
| Jaalan Bani Bu Ali listings | local_verified | — | UNCLEAR · NOT cleared |
| OSM schools/mosques/services snapshot | local_verified | — | ODbL 1.0 — attribution + share-alike for derived databases · Yes, with ODbL obligations |
| Open-Meteo Elevation API (Copernicus DEM GLO-90) | verified_runtime_pending | ~90 m; DIGITAL SURFACE MODEL (buildings/vegetation included) | Data CC BY 4.0 via Open-Meteo; Copernicus attribution required · Free API is NON-COMMERCIAL only; commercial use needs an Open-Meteo subscription (customer-api) or self-hosting the DEM |
| Open-Meteo Historical Weather API — ERA5 | verified_runtime_pending | 0.25° (~25 km) | CC BY 4.0 · Free API non-commercial only |
| Open-Meteo Air Quality API — CAMS global | verified_runtime_pending | ~0.4° (~45 km) | CC BY 4.0 · Free API non-commercial only |
| OpenStreetMap via Overpass API | verified_runtime_pending | vector | ODbL 1.0 · Yes with attribution/share-alike; the public Overpass instance is fair-use (<10,000 queries & <1 GB/day) — production needs own instance or paid provider |
| OSRM demo routing server | verified_runtime_pending | OSM road graph | Routing results from ODbL data · Demo server: no SLA, heavy/production use forbidden → self-host OSRM/Valhalla for production |
| Nominatim geocoder | verified_runtime_pending | — | ODbL · Light use only under OSMF usage policy |
| Copernicus DEM GLO-30 COGs (AWS Open Data) | planned | 30 m DSM | Copernicus DEM licence (free, attribution) |
| ESA WorldCover 10 m (2020, 2021) | planned | 10 m | CC BY 4.0 |
| JRC Global Surface Water 1984–2021 | planned | 30 m | Copernicus/JRC free use with attribution |
| Copernicus Sentinel-2 L2A (via STAC) | planned | 10 m | Copernicus free & open |
| Copernicus Sentinel-1 GRD | planned | 10 m SAR | Copernicus free & open |
| Landsat 8/9 C2 L2 | planned | 30 m (LST 100 m) | USGS public domain |
| NASA GPM IMERG | planned | 0.1° | NASA open |
| Sentinel-5P TROPOMI NO₂ | planned | ~5.5 km | — |
| Overture Maps buildings & places | planned | — | ODbL / CDLA |
| Oman National Survey & Geospatial Information Authority | pending_authorization | — | — |
| Ministry of Housing & Urban Planning (krooki, land use, hazard zoning) | pending_authorization | — | — |
| NCSI / Oman National Data Portal | planned | — | — |
| Oman Meteorology (station data, cyclone records) | pending_authorization | — | — |
| TomTom Traffic / Routing API | blocked | — | — |
| RAI Insights neighbourhood surveys | planned | — | — |

## Full records

### RAI Muscat listings snapshot (from Oman Real) (`rai_listings_omanreal_2026_12`)

- **publisher**: RAI (collected from omanreal.com)
- **url**: https://omanreal.com
- **version**: 2026-12-07 snapshot
- **file**: data/muscat.json
- **coverage**: Muscat Governorate (Al Amerat 2,270 · As Seeb 2,156 · Bawshar 742 · Quriyat 198 · Muttrah 144 · Muscat 67)
- **records**: 5577
- **recordsDetail**: 4,400 residential land · 745 villas/houses · 432 res/commercial land; merged from 9,402 raw listings
- **spatialResolution**: listing point (krooki / agent pin); 883 rows share a krooki used ≥3 times → approximate
- **historicalCoverage**: posting dates 2026-10-07 to 2026-12-07
- **temporalResolution**: single snapshot; manual refresh
- **format**: JSON array of arrays (~700 KB)
- **access**: static file in repo
- **license**: UNCLEAR — collected from a commercial portal's web API; no redistribution licence on record
- **commercialReuse**: NOT cleared
- **limits**: n/a
- **cost**: 0
- **quality**: Asking prices only, not transactions; duplicates merged on krooki+type+land+build+price; agent pins can be approximate
- **lastRetrieval**: 2026-12-07
- **suitability**: neighbourhood comparables
- **status**: local_verified
- **risk**: HIGH — public repository redistributes third-party listing data. Resolve licensing before commercial launch or move data to a private store.

### Seeb/Mabaila villa shortlist (74 listings, manually verified) (`rai_villas_seeb_2026_11`)

- **publisher**: RAI (Open Souq, Oman Real, Bayut)
- **file**: data/villas.json, data/scored_raw.json
- **version**: 2026-11-22
- **coverage**: Al Mabaila, As Seeb, Al Sharadi
- **records**: 74
- **format**: JSON
- **license**: UNCLEAR — third-party listing content
- **commercialReuse**: NOT cleared
- **quality**: Listings checked as live on 2026-11-22; contains listing URLs
- **lastRetrieval**: 2026-11-22
- **suitability**: personal shortlist; superseded for comparables by the Muscat snapshot
- **status**: local_verified
- **risk**: Same licensing caveat as above.

### Jaalan Bani Bu Ali listings (`rai_listings_jaalan_2026_11`)

- **publisher**: RAI (from Oman Real)
- **file**: data/jaalan.json
- **version**: 2026-11-19
- **records**: 173
- **historicalCoverage**: 2026-09-23 to 2026-11-19
- **license**: UNCLEAR
- **commercialReuse**: NOT cleared
- **status**: local_verified
- **suitability**: not yet wired into the market engine (Muscat only in MVP)

### OSM schools/mosques/services snapshot (`osm_poi_snapshot_2026_11`)

- **publisher**: OpenStreetMap contributors
- **file**: data/poi.json
- **records**: 215
- **license**: ODbL 1.0 — attribution + share-alike for derived databases
- **commercialReuse**: Yes, with ODbL obligations
- **status**: local_verified
- **suitability**: legacy page only; the smart page queries Overpass live

### Open-Meteo Elevation API (Copernicus DEM GLO-90) (`open_meteo_elevation_copdem90`)

- **publisher**: Open-Meteo / ESA Copernicus
- **url**: https://open-meteo.com/en/docs/elevation-api
- **endpoint**: https://api.open-meteo.com/v1/elevation
- **coverage**: global
- **spatialResolution**: ~90 m; DIGITAL SURFACE MODEL (buildings/vegetation included)
- **historicalCoverage**: static (TanDEM-X 2011–2015 acquisitions)
- **format**: JSON
- **access**: HTTPS GET, no key, CORS-enabled; up to 100 points per call (65 used per assessment)
- **license**: Data CC BY 4.0 via Open-Meteo; Copernicus attribution required
- **commercialReuse**: Free API is NON-COMMERCIAL only; commercial use needs an Open-Meteo subscription (customer-api) or self-hosting the DEM
- **limits**: < 10,000 calls/day, 5,000/hour, 600/minute (free tier)
- **cost**: 0 (non-commercial)
- **quality**: Surface model; vertical accuracy < 4 m (90% LE) per product spec; cannot resolve plot grading
- **lastRetrieval**: —
- **suitability**: neighbourhood terrain screening
- **status**: verified_runtime_pending

### Open-Meteo Historical Weather API — ERA5 (`open_meteo_era5`)

- **publisher**: Open-Meteo / ECMWF Copernicus Climate Change Service
- **url**: https://open-meteo.com/en/docs/historical-weather-api
- **endpoint**: https://archive-api.open-meteo.com/v1/archive
- **coverage**: global
- **spatialResolution**: 0.25° (~25 km)
- **historicalCoverage**: 1940–present (1991–last full year used)
- **temporalResolution**: daily aggregates (hourly source)
- **format**: JSON
- **access**: HTTPS GET, no key, CORS
- **license**: CC BY 4.0
- **commercialReuse**: Free API non-commercial only
- **limits**: same free-tier limits; long date ranges count as several calls
- **cost**: 0 (non-commercial)
- **quality**: Reanalysis; underestimates local convective extremes; regional only
- **lastRetrieval**: —
- **suitability**: regional climate context; NOT site-level
- **status**: verified_runtime_pending

### Open-Meteo Air Quality API — CAMS global (`open_meteo_cams_global`)

- **publisher**: Open-Meteo / Copernicus Atmosphere Monitoring Service
- **url**: https://open-meteo.com/en/docs/air-quality-api
- **endpoint**: https://air-quality-api.open-meteo.com/v1/air-quality
- **coverage**: global
- **spatialResolution**: ~0.4° (~45 km)
- **historicalCoverage**: last 92 days used
- **temporalResolution**: hourly
- **license**: CC BY 4.0
- **commercialReuse**: Free API non-commercial only
- **quality**: Model output, not measurement; 92-day window is seasonal
- **lastRetrieval**: —
- **suitability**: regional air-quality context only
- **status**: verified_runtime_pending

### OpenStreetMap via Overpass API (`osm_overpass`)

- **publisher**: OpenStreetMap contributors; Overpass instance by FOSSGIS
- **url**: https://wiki.openstreetmap.org/wiki/Overpass_API
- **endpoint**: https://overpass-api.de/api/interpreter
- **coverage**: global; Oman completeness uneven (small mosques, wadis under-mapped)
- **spatialResolution**: vector
- **temporalResolution**: minutely replication; osm_base timestamp recorded per response
- **access**: HTTPS POST, no key, CORS; ONE combined query per assessment, cached 7 days in the browser
- **license**: ODbL 1.0
- **commercialReuse**: Yes with attribution/share-alike; the public Overpass instance is fair-use (<10,000 queries & <1 GB/day) — production needs own instance or paid provider
- **cost**: 0
- **quality**: Volunteer-mapped; absence of a feature ≠ absence in reality
- **lastRetrieval**: —
- **suitability**: services proximity, wadi/coast proximity, industrial & road proxies
- **status**: verified_runtime_pending

### OSRM demo routing server (`osrm_demo`)

- **publisher**: Project-OSRM / FOSSGIS
- **url**: https://project-osrm.org
- **endpoint**: https://router.project-osrm.org/table/v1/driving
- **spatialResolution**: OSM road graph
- **access**: HTTPS GET, no key, CORS; one table call per assessment
- **license**: Routing results from ODbL data
- **commercialReuse**: Demo server: no SLA, heavy/production use forbidden → self-host OSRM/Valhalla for production
- **quality**: Free-flow speeds; no traffic
- **lastRetrieval**: —
- **status**: verified_runtime_pending

### Nominatim geocoder (`nominatim`)

- **publisher**: OpenStreetMap Foundation
- **endpoint**: https://nominatim.openstreetmap.org/search
- **access**: explicit search button only (no autocomplete), max 1 req/s
- **license**: ODbL
- **commercialReuse**: Light use only under OSMF usage policy
- **status**: verified_runtime_pending

### Copernicus DEM GLO-30 COGs (AWS Open Data) (`copernicus_dem_glo30`)

- **url**: https://registry.opendata.aws/copernicus-dem/
- **spatialResolution**: 30 m DSM
- **access**: S3 COG, range requests; needs backend (rasterio) or CORS-enabled tile proxy
- **license**: Copernicus DEM licence (free, attribution)
- **status**: planned
- **phase**: 2
- **note**: Upgrade from 90 m to 30 m terrain once a backend exists.

### ESA WorldCover 10 m (2020, 2021) (`esa_worldcover`)

- **url**: https://esa-worldcover.org
- **spatialResolution**: 10 m
- **license**: CC BY 4.0
- **status**: planned
- **phase**: 2
- **note**: Land cover & built-up share.

### JRC Global Surface Water 1984–2021 (`jrc_gsw`)

- **url**: https://global-surface-water.appspot.com
- **spatialResolution**: 30 m
- **license**: Copernicus/JRC free use with attribution
- **status**: planned
- **phase**: 2
- **note**: Observed water occurrence — evidence of historical inundation.

### Copernicus Sentinel-2 L2A (via STAC) (`sentinel2_l2a`)

- **spatialResolution**: 10 m
- **license**: Copernicus free & open
- **status**: planned
- **phase**: 2
- **note**: Change detection, NDVI; needs backend STAC + COG reads.

### Copernicus Sentinel-1 GRD (`sentinel1_grd`)

- **spatialResolution**: 10 m SAR
- **license**: Copernicus free & open
- **status**: planned
- **phase**: 2
- **note**: Flood-event water mapping after storms (e.g. Shaheen 2021).

### Landsat 8/9 C2 L2 (`landsat_89`)

- **spatialResolution**: 30 m (LST 100 m)
- **license**: USGS public domain
- **status**: planned
- **phase**: 2
- **note**: Land surface temperature, long time series.

### NASA GPM IMERG (`gpm_imerg`)

- **spatialResolution**: 0.1°
- **license**: NASA open
- **status**: planned
- **phase**: 2
- **note**: Satellite rainfall for storm events; Earthdata login required.

### Sentinel-5P TROPOMI NO₂ (`sentinel5p`)

- **spatialResolution**: ~5.5 km
- **status**: planned
- **phase**: 2

### Overture Maps buildings & places (`overture_buildings`)

- **url**: https://overturemaps.org
- **license**: ODbL / CDLA
- **status**: planned
- **phase**: 2
- **note**: Building footprints for density and shading.

### Oman National Survey & Geospatial Information Authority (`oman_nsa`)

- **status**: pending_authorization
- **note**: Cadastral/official base maps — needs agreement.

### Ministry of Housing & Urban Planning (krooki, land use, hazard zoning) (`oman_mohup`)

- **status**: pending_authorization
- **note**: Authoritative plot, zoning and wadi setback data.

### NCSI / Oman National Data Portal (`ncsi`)

- **url**: https://data.gov.om
- **status**: planned
- **phase**: 3
- **note**: Population, housing statistics; check for transaction indices.

### Oman Meteorology (station data, cyclone records) (`oman_meteorology`)

- **status**: pending_authorization

### TomTom Traffic / Routing API (`tomtom_traffic`)

- **status**: blocked
- **phase**: 3
- **note**: Paid key; must be proxied server-side.

### RAI Insights neighbourhood surveys (`rai_field_surveys`)

- **status**: planned
- **phase**: 2
- **note**: Aggregated cells only (k ≥ 10).
