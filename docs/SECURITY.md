# Security & Governance

## Controls implemented in the MVP
| Control | Implementation |
|---|---|
| No secrets in browser/repo | Only keyless public APIs are used, and a scan found no keys in the repo |
| Unsafe external retrieval | `providers/http.js` allows only HTTPS calls to 6 named hosts. Listing links are **parsed for an ID only** and never fetched |
| Content-Security-Policy | `smart/index.html` meta CSP: scripts from self + cdnjs only; `connect-src` limited to the 6 data hosts; `object-src 'none'`; `form-action 'none'` |
| XSS | All external/OSM/user text goes through `esc()` before HTML insertion |
| Input validation | Coordinates are range-checked (`validateCoord`); text inputs are length-capped; destinations are capped at 5 |
| Resource limits | 25–70 s timeouts; one Overpass query per assessment; results are cached to avoid repeat requests |
| Privacy | Saved assessments and preferences stay in the user's `localStorage`. Coordinates are sent only to the public data providers needed for the analysis (Open-Meteo, Overpass, OSRM) and never in our own URLs or logs |
| Provenance | Every indicator records its source id, retrieval timestamp, resolution and method, and every engine is versioned |
| Referrer | `strict-origin-when-cross-origin` |

## Open risks
1. **Listing data licence (HIGH):** the public repo redistributes third-party listing data (see PHASE0_AUDIT §4).
2. **Third-party privacy:** the coordinates a user analyses are visible to Open-Meteo, the FOSSGIS Overpass/OSRM operators and Esri/OSM tile servers. This needs a note in the user-facing privacy text and a backend proxy in production.
3. **Fair-use limits:** the free endpoints must not back a commercial product. See DEPLOYMENT for the switch to commercial or self-hosted sources.
4. **No authentication/RBAC yet.** The admin page from the directive is not built, and RBAC arrives with the Phase 4 backend.
5. **SRI:** the Leaflet CDN script has no subresource-integrity hash yet. Add one (or self-host) before production.

## Dependency audit
Runtime: Leaflet 1.9.4 (cdnjs). Tests: Node built-in `node:test` with zero npm dependencies.

## Incident log
| Date | Incident | Action |
|---|---|---|
| — | none | — |
