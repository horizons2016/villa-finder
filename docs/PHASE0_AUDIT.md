# Phase 0: Repository & Data Audit

Audit date: 2026-12-12 · Auditor: Claude (AI agent) on branch `feature/smart-property-intelligence`

## 1. Repository inventory (main @ 9d16b6a)

| Path | Size | Purpose |
|---|---|---|
| `index.html` | 77 KB | Seeb/Mabaila villa map (74 villas, data embedded), Leaflet 1.9.4 via cdnjs |
| `muscat/index.html` | 18 KB | Muscat-wide listings map, reads `data/muscat.json`, Leaflet + markercluster |
| `jaalan/index.html` | 58 KB | Jaalan Bani Bu Ali map (data embedded) |
| `data/muscat.json` | 700 KB | 5,577 listings (array of arrays, 17 cols) |
| `data/villas.json`, `data/scored_raw.json` | 45 / 35 KB | 74-villa shortlist with OSM nearest services and scores |
| `data/jaalan.json` | 39 KB | 173 Jaalan listings |
| `data/poi.json` | 14 KB | 215 OSM services (schools, mosques, shops) |
| `README.md`, `.nojekyll` | — | Arabic README; static GitHub Pages site |

* **Architecture:** a fully static site. No build step, no backend, no CI workflows, and GitHub Pages serves `main` from the root.
* **AGENTS.md / CLAUDE.md:** none existed before this branch (one is added now).
* **Git history:** this clone was shallow, so the full history wasn't inspected.

## 2. Other branches and open pull requests (left untouched)

| Branch | PR | Author | Content |
|---|---|---|---|
| `ai/property-observatory` | #1 (open) | another agent / Mohammed, 2026-11-28 | Python `observatory/` package (SQLite schema, validation, quality, export, tests, Leaflet UI), 40 files |
| `claude/project-thread-1i9qnm` | #2 (open) | Claude, 2026-12-04 | `market-lab/` (RAI Core wheel running in the browser via Pyodide) |

This branch was cut from `main` and **does not modify** any file these PRs touch, apart from `README.md`, where it only adds a section. Both PRs also edit `README.md` and `muscat/index.html` relative to main, so there may be **merge-order conflicts**. Merge PR #1 and PR #2 first, or rebase them afterwards.

## 3. Data profile (verified by reading the files)

`data/muscat.json`:
* 5,577 rows: 4,400 residential land, 745 villas/houses, 432 residential/commercial land.
* Wilayats: Al Amerat 2,270, As Seeb 2,156, Bawshar 742, Quriyat 198, Muttrah 144, Muscat 67.
* Posting dates run from 2026-10-07 to 2026-12-07, a single snapshot.
* All rows have coordinates. 213 rows have land area = 0, and 883 rows use a krooki that appears ≥3 times, so their location is approximate.
* Prices are **asking** prices. No transaction prices exist anywhere in the repo.

## 4. Sensitive or restricted data (public repository)

| Issue | Severity | Finding / recommendation |
|---|---|---|
| Third-party listing data redistributed publicly | **High** | `muscat.json`, `villas.json` and `jaalan.json` were collected from Oman Real, Open Souq and Bayut, including through Oman Real's internal search API. No redistribution licence is on record. **Before any commercial launch or rename to a product**, clear the licence or move the raw data to a private store and publish only aggregates. |
| Krooki (plot) numbers | Medium | These are plot identifiers published by agents. Low personal risk, but they still belong to a third party. |
| Phone numbers / personal data | OK | A regex scan found no phone numbers in any data or HTML file. |
| Secrets / API keys | OK | None found. The new code needs no keys. |
| Personal context | Low | README and page copy describe a personal family villa search. Reword it before rebranding. |

## 5. Deployment requirements and migration plan (not executed)

Current setup: GitHub Pages serves `main` at `/`, and the live URLs are `/`, `/muscat/` and `/jaalan/`.

Plan to rename to `rai-smart-property`. Each step needs Mohammed's authorisation.
1. Merge this PR (after PRs #1 and #2) into `main`. Existing pages are unchanged and the new page appears at `/smart/`.
2. Check that `https://horizons2016.github.io/villa-finder/smart/` works in a real browser, which also confirms live data retrieval.
3. Resolve the listing-data licence (see §4).
4. Rename the repo in GitHub Settings. GitHub redirects git remotes, but **Pages URLs do not redirect**: `horizons2016.github.io/villa-finder/` will return 404. Mitigation: before renaming, create a small `villa-finder` stub repo, or keep a branch whose `index.html` redirects with `<meta refresh>` to `/rai-smart-property/`.
5. Update the README links and the Project notes.
