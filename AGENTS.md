# AGENTS.md: instructions for AI coding agents

This repo hosts the original villa-finder pages (`/`, `/muscat/`, `/jaalan/`) and the new **RAI Smart Property** MVP (`/smart/`). GitHub Pages serves `main` directly. **Anything merged to main goes live.**

## Rules
1. Work on a feature branch. Never force-push, never push to `main` and never rename the repo without explicit authorisation from the owner (Mohammed).
2. Don't overwrite another agent's work. Open PRs exist: #1 `ai/property-observatory` and #2 `claude/project-thread-1i9qnm`. Check `gh api repos/horizons2016/villa-finder/pulls` first.
3. Keep the original pages working. Don't change `index.html`, `muscat/`, `jaalan/` or `data/*.json` formats unless the task asks for it.
4. **No secrets in the repo or in browser code.** The static app uses only keyless public APIs. Anything that needs a key goes behind a backend (see docs/ARCHITECTURE.md).
5. **Never claim a dataset is integrated** until a real retrieval has succeeded. When it has, update `smart/data/registry.json` `status` and `lastRetrieval`.
6. Never fabricate endpoints, data or observations. Synthetic data lives only in `smart/tests/fixtures.js` and must stay labelled.
7. Missing data must never be scored as zero or as "safe". Hazard alerts must stay independent of the score.
8. Third-party data needs licence checks before redistribution. The repo is **public**.

## Layout
```
smart/index.html        UI (Arabic RTL default / English LTR)
smart/js/core/          geo.js (geodesy, Horn slope), scoring.js (MCDA engine)
smart/js/providers/     http.js (allow-list, cache, timeout), openmeteo.js, osm.js
smart/js/engines/       terrain, hazard, climate, environment, accessibility, market, planned
smart/js/assess.js      orchestrator → traceable assessment record (schema rsp-assessment-1)
smart/data/registry.json machine-readable dataset registry
smart/tests/            node:test suite (run: cd smart && npm test, no installs needed)
docs/                   product, data catalog, architecture, scoring, security, deployment, tests, roadmap
```

## Checks before a PR
`cd smart && npm test` must pass (Node ≥ 20, no dependencies). Update `CHANGELOG.md` and `docs/TEST_REPORT.md`.
