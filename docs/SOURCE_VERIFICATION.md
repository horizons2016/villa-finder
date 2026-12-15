# RAI Smart Property — source verification

Development checkpoint: 2026-12-15. This branch is isolated from the published site.

The six existing runtime adapters now have an explicit one-shot smoke check:
elevation, ERA5, CAMS air quality, OpenStreetMap Overpass, OSRM routing and Nominatim.
The check uses a fixed public sample location in Muscat. It invokes each existing
provider once; validates non-empty usable values or records, and records per-source
timestamps, observation counts and errors. No raw provider payloads, keys or
user/customer location are stored or published.

Run `cd smart && node scripts/verify-sources.mjs --live` only where the provider
terms permit this internal non-production technical evaluation. The existing
free/demo endpoints are **not cleared for commercial production**. On failure,
exit status is 1 and the report remains usable; no false success or fabricated data.
A server-side pass proves the source responded and the adapter parsed a small sample,
not CORS, full assessment or commercial clearance. No change to source registry
statuses until a genuine browser-level retrieval and evidence are recorded.

The GitHub Actions workflow triggers a one-shot validation on the isolated
source verification branch and retains a metadata-only artifact for seven days.
No production deployment, scheduled traffic or public redistribution is enabled.
A future durable schedule requires authorised endpoints and a private host.

## Acceptance criteria

1. Offline tests pass.
2. Every runtime source reports either a verified response with a timestamp or
   an explicit failure; no silent assumptions.
3. Verify browser CORS and the full assessment separately before promoting
   the registry. Record actual retrieval date and documented usage rights.
4. After authorised access is established, move towards recurring refresh,
   source history and expansion to the full 46-source discovery target.

## Live CI evidence — 2026-12-15
- [Initial CI run](https://github.com/horizons2016/villa-finder/actions/runs/49447430036): 40/40 offline tests passed; 5/6 source adapters retrieved and validated real sample responses from the server environment: elevation (1 value), ERA5 (3 daily records), CAMS (2,232 hourly timestamps), OSRM (1 route), Nominatim (2 results). Overpass returned an unexpected JSON response; not verified.
- [Targeted Overpass retest](https://github.com/horizons2016/villa-finder/actions/runs/49447548176): 40/40 offline tests passed after fixing output verbosity to preserve geometry. The single live retest returned a JSON `error` field instead of `elements`; the root cause is not established. No further automated retries or false success claims.
- The registry now records separate `serverProbe` evidence for all six; browser-level/runtime status remains pending. No scheduled refresh or production deployment and no change to usage rights.
