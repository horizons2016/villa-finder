# Scoring Methodology: Statistical Decision Intelligence Engine (`mcda-0.1.0`)

Code: `smart/js/core/scoring.js`. Pure and deterministic, with unit tests in `smart/tests/core.test.js`.

## Outputs shown separately
1. **Personalised suitability score** (0–100), or **suppressed**
2. **Natural-hazard alerts**: these come from the hazard engine, are never averaged in, and are shown even when the score is high
3. **Market indicators**: comparables, median OMR/m² and IQR, sample size, period. Asking prices only.
4. **Data coverage**: the share of nominal weight whose criterion has data
5. **Evidence confidence**: Σ(effective weight × source quality) × coverage
6. **Data freshness**: retrieval time per source, the OSM base timestamp, and the listing snapshot date

## Method
1. Each available criterion value *x* is mapped to a 0–100 sub-score by a documented **piecewise-linear value function**. Preference direction and non-linearity are encoded in the function. For example, main-road access is best between 250 and 1,500 m, and being closer than that is penalised for noise.
2. Raw weights come from the purpose profile or the user's sliders. They are normalised to sum to 1 over **all** criteria (nominal weights).
3. **Missing data:** criteria with no value are dropped. They are **not** scored as 0 and **not** assumed safe. The remaining weights are renormalised (effective weights), coverage is the sum of available nominal weights, and the report lists the missing criteria.
4. **Censoring vs missing:** if OSM was retrieved but nothing was found within the search radius, the value is set to radius+1 m (a real, bad observation). If OSM could not be retrieved at all, the value is *missing*.
5. Score = Σ effective weight × sub-score.
6. **Suppression:** no score is shown if coverage < **60%** or if an **essential** criterion (hazard screening, slope) is missing. The unsuppressed figure is kept only for diagnostics.
7. **Sensitivity:** (a) each weight is scaled ±25% one at a time and the score swing is ranked; (b) 300 seeded Monte-Carlo draws multiply every weight by U(0.5, 1.5), giving P5/P50/P95. A rank-stability function is provided for comparing alternatives.
8. **Source quality** (0–1) is a provisional, documented expert prior: DEM 0.6, OSM 0.5 (mosques 0.35), hazard screening 0.45, ERA5 0.5, CAMS 92-day window 0.3, market min(0.6, 0.2 + n/50).

## Criteria and value functions
| Criterion | Group | Unit | Direction | Essential | Value function (x → 0–100) |
|---|---|---|---|---|---|
| Natural-hazard screening (`hazard_screen`) | hazard | level | lower_is_better | yes | 0→100, 1→60, 2→25, 3→0 |
| Local slope (`slope`) | terrain | % | lower_is_better | yes | 0→100, 5→100, 10→75, 15→45, 25→10, 35→0 |
| Nearest school (`school`) | access | m | lower_is_better |  | 800→100, 1500→75, 3000→35, 5000→0 |
| Nearest clinic / hospital (`health`) | access | m | lower_is_better |  | 1500→100, 3000→70, 6000→30, 10000→0 |
| Nearest mosque (`mosque`) | access | m | lower_is_better |  | 400→100, 800→70, 1500→30, 3000→0 |
| Nearest supermarket / mall (`retail`) | access | m | lower_is_better |  | 1000→100, 2500→65, 5000→25, 8000→0 |
| Nearest park (`park`) | access | m | lower_is_better |  | 500→100, 1500→60, 3000→20, 5000→0 |
| Nearest bus stop (`transit`) | access | m | lower_is_better |  | 500→100, 1000→60, 2000→20, 3000→0 |
| Main-road access (not too close) (`major_road`) | access | m | non_linear |  | 0→30, 100→50, 250→100, 1500→100, 4000→50, 8000→10 |
| Distance from industrial land (`industrial`) | environment | m | higher_is_better |  | 0→0, 500→20, 1500→70, 3000→100 |
| Regional PM2.5 (modelled) (`pm25`) | environment | µg/m³ | lower_is_better |  | 5→100, 15→70, 25→45, 35→20, 50→0 |
| Summer heat (mean Jun–Aug max) (`heat`) | climate | °C | lower_is_better |  | 30→100, 36→80, 40→55, 44→25, 48→0 |
| Solar resource (`solar`) | climate | kWh/m²/day | higher_is_better |  | 3→0, 4.5→50, 5.5→85, 6.2→100 |
| Asking price vs comparable median (`value_vs_comps`) | market | % | lower_is_better |  | -30→100, -10→85, 0→65, 10→45, 25→15, 40→0 |

## Default weights by purpose (PROVISIONAL, expert judgement, not validated)
| Criterion | family | personal | rental | long_term | retirement | commercial | development |
|---|---|---|---|---|---|---|---|
| hazard_screen | 18 | 18 | 16 | 20 | 18 | 16 | 24 |
| slope | 6 | 6 | 4 | 8 | 10 | 6 | 16 |
| school | 14 | 4 | 8 | 6 | 0 | 0 | 5 |
| health | 8 | 9 | 6 | 5 | 16 | 2 | 4 |
| mosque | 10 | 10 | 6 | 5 | 12 | 4 | 4 |
| retail | 8 | 10 | 12 | 7 | 10 | 6 | 5 |
| park | 6 | 6 | 3 | 3 | 8 | 0 | 2 |
| transit | 2 | 4 | 8 | 4 | 4 | 10 | 3 |
| major_road | 6 | 9 | 12 | 10 | 4 | 26 | 12 |
| industrial | 8 | 8 | 6 | 8 | 8 | 4 | 6 |
| pm25 | 4 | 5 | 3 | 3 | 6 | 2 | 2 |
| heat | 3 | 4 | 2 | 2 | 4 | 2 | 1 |
| solar | 1 | 1 | 0 | 1 | 0 | 2 | 2 |
| value_vs_comps | 6 | 6 | 14 | 18 | 0 | 20 | 14 |

Weights are normalised at run time. Users can change them with sliders, and the score updates instantly without new data requests.

## Hazard screening rules (`hazard-0.1.0`)
| Evidence | Rule | Level |
|---|---|---|
| Proximity (OSM waterway: wadi/river/stream/drain/canal/ditch) | ≤100 m and the site is low (TPI<0 or depression) | critical (3) |
| | ≤100 m and not low | high (2) |
| | ≤300 m: high if low, otherwise watch | 2 / 1 |
| | ≤600 m | watch (1) |
| Proximity + DEM (coast) | ≤1 km of coastline and elevation ≤5 m | high (2) |
| | ≤2 km and ≤10 m | watch (1) |
| Modelled susceptibility (DEM) | local depression (≤10% of the 7×7 window is lower and TPI < −0.5 m): high if relief < 3 m, otherwise watch | 2 / 1 |
| | TPI < −2 m | watch (1) |
| Observed regional events (ERA5) | wettest day and days ≥50 mm since 1991 | context only |
| Official zones | none integrated | always reported as a **gap** |

If OSM can't be retrieved, the level is **unknown**, not "none", and the score is suppressed. This is a **screening** tool and not a certified engineering flood-risk assessment.

## Planned
- AHP pairwise elicitation to replace the expert weights, with a consistency ratio < 0.1.
- Calibrating the value functions against RAI field surveys and transaction data.
- Spatial models (hedonic / GWR) once enough transaction data exists.
- Interface for the RAI Statistical Intelligence Core: the assessment JSON (`rsp-assessment-1`) is the exchange format. `criteriaInputs` and `weights` can be re-scored by any external engine.
