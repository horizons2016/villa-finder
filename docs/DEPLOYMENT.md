# Deployment

## Local development
```bash
cd villa-finder
python3 -m http.server 8000      # any static server; ES modules need http://, not file://
# open http://localhost:8000/smart/
cd smart && npm test             # Node ≥ 20, no installs
```

## Production (current): GitHub Pages
After merge to `main`, the page will be at `https://horizons2016.github.io/villa-finder/smart/`. There is no build step. **Not deployed yet.** This branch is not merged.

**First live check (required):** open the page in a browser, analyse a Seeb point, and confirm that every module shows "complete". Then set `status: "local_verified"`-equivalent / `lastRetrieval` for each runtime source in `smart/data/registry.json`.

## Repository rename
See docs/PHASE0_AUDIT.md §5. The key point is that GitHub Pages URLs do **not** redirect after a rename, so keep a redirect stub at the old path.

## Estimated operating cost per assessment

Each assessment makes 1 elevation call, 1 ERA5 call (35-year daily range; Open-Meteo counts long ranges as several call-equivalents), 1 air-quality call, 1 Overpass query, 1 OSRM table call, and optionally 1 Nominatim search. Repeat views of the same point within the cache TTL make no calls.

| Monthly assessments | A. Current free endpoints (personal / non-commercial only) | B. Commercial (self-hosted OSRM + OSM/PostGIS + DEM tiles; Open-Meteo paid plan) |
|---|---|---|
| 100 | ≈ 0 | one small VM + Open-Meteo plan: *fixed* cost, **vendor quotes required** |
| 1,000 | ≈ 0 (within fair use) | same fixed cost; marginal ≈ 0 |
| 10,000 | **Not allowed**: exceeds Overpass/OSRM fair use (~330/day), and commercial use breaches the Open-Meteo free terms | same VM, possibly one size up; marginal ≈ 0 |

Notes:
- Option B is dominated by fixed costs. As a planning assumption, a 2–4 vCPU / 8 GB VM can run OSRM for Oman, PostGIS with an Oman OSM extract, and the FastAPI service. Copernicus DEM GLO-30 tiles covering Oman are a one-off download of a few GB. **Prices are not quoted here because they were not verified.** Get current quotes from the cloud provider and from Open-Meteo (commercial "API Standard" tier) before budgeting.
- Paid traffic data (TomTom) is per-request and excluded until authorised.
