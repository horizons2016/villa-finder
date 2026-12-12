# Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Repository & data audit, dataset registry | ✅ done (docs/PHASE0_AUDIT.md, smart/data/registry.json) |
| 1 | Functional geospatial MVP (static) | 🟡 built and tested offline; **live browser verification + merge pending** |
| 2 | Backend (FastAPI): Copernicus DEM 30 m, WorldCover, JRC GSW, Sentinel-1/2 change & flood events, GPM IMERG, LST; urban growth module; LLM explanations with citations | ⚪ |
| 3 | Market & mobility: listing history (re-snapshot pipeline), duplicates across portals, rental data, licensed transaction data, self-hosted OSRM/Valhalla, licensed traffic | ⚪ |
| 4 | Institutional SaaS: accounts/RBAC, multi-property & portfolio screening, API, admin & monitoring, subscriptions | ⚪ |

## Immediate next steps
1. **Mohammed:** open the PR preview locally or after merge, and run one assessment each for Seeb, Al Amerat and Sohar in Chrome. This confirms live retrieval, and the registry statuses get updated afterwards.
2. Decide on the listing-data licence and whether the repo stays public (blocks the commercial rename).
3. Decide merge order with PRs #1 and #2.
4. Phase 2 kickoff: provision a small backend, and request authorisation for MoHUP/NSA hazard and cadastral data.
