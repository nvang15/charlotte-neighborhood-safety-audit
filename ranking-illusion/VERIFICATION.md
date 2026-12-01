# Data verification for the Ranking Illusion prototype

Run `npm run data` to regenerate every file in `src/data/` from the repository and re-run all checks. The
results are saved to `src/data/verification.json`. The research step exits with an error if any check fails.

No project brief with expected values exists in the repository (the only hand-off document is `game/HANDOFF.md`).
Numbers were therefore checked against the team's result files and the research notes, and conflicts are listed below.

## What is recomputed from raw data and checked

Raw inputs: `d3_modeling/data/cmpd_npa_year_offense.csv` and `npa_context.csv`, grouped with JavaScript ports of
`d3_modeling/offense_groups.py` (including the new `is_serious_violent`).

| Check | Result |
|---|---|
| 2025 and 2024 counts reproduce `api/artifacts/npa_latest.csv` (the live API's inputs) | 453/453 NPAs exact |
| 2025 reliably-reported rate equals D3 `predictions_test2025.csv` `target_rate` | 453/453 exact |
| 2025 serious-violent rate equals `results/violent/predictions_test2025.csv` `target_rate` | 453/453 exact |
| Label Lottery: 84 recipes; levers, Spearman and top-10% overlap vs `recipes.csv` | all match (max diff 2e-16) |
| Label Lottery per NPA: odds, best/median/worst rank, most-influential choice vs `npa_lottery.csv` | 453/453 |
| Label Lottery summary (121 ever, 6 always, 115 flip-flop, median range 118, Spearman 0.80–0.95) | all match |
| App-recipe backtest: 8 scores × 9 metrics vs `app_recipe_backtest.json` | all match (see tie note) |
| Backtest answer key: Sugar Creek West #8 / Myers Park #314 (reliable), #2 / #325 (violent) | match |
| Violent M2: 2025 top-10% hit (80%), predicted ranks #2 / #349 vs `case_npas_2025.json` | match |

Read directly from the team's files without recomputation: D3 metrics (`metrics_cv.csv`, `metrics_test2025.csv`,
folds, group errors, tier flags), violent metrics, `crime_apps.json`, `decoy_npa_scores_2025.csv`.

Live API (checked on the deployed service): `/openapi.json` lists only `/health`, `/pipeline-info`, `/predict`,
`/npas`, `/npas/{npa}/outlook`, and `/pipeline-info` describes the reliably-reported model (artifact `cb1d83b80de3`).
**The violent-crime model is not served**, so the site labels every violent number as an offline evaluation.

## Discrepancies and notes for the team

1. **Tie in the pin-map backtest.** NPAs 52 (small population) and 125 (large) both had 419 reports in 2024 and tie for
   the 45th top-tier slot. Python broke the tie arbitrarily and picked 125, giving 21.2% of large NPAs flagged. Picking 52 gives 20.5%.
   Hit rates are unaffected. The site shows the file's 21.2% and mentions the tie.
2. **Mixed periods in `crime_app_comparison.md`, "What this means" table.** The table is introduced as "our 2025 backtest", but the
   large-population row (20.5% / 6.8% vs 6.1% actual) comes from the D3 cross-validation years (2021–2024,
   `tier_flags_by_group_cv.csv`). The 2025 figures are 21.2% (pin map) / 6.6% (M2) vs 4.6% actual. The site labels each figure with its period.
3. **"The pin-map recipe is the weakest honest one."** This holds for serious violent crime and for over-flagging. On reliably-reported crime,
   the CrimeGrade-style recipe scored slightly lower (38% vs 40% top-10% hit; Spearman 0.849 vs 0.862). The site avoids the blanket claim.
4. **Violent note: "0–6 points of top-tier hit rate per fold."** The per-fold gaps over the AreaVibes-style recipe are 4.4, 0.0, 6.7 and
   6.7 points (2021–2024). Read "0–6" as "0–7".
5. **NPA 138 name.** The game data names it "Sugar Creek Rd / I-85". The newer research calls it "Sugar Creek West", which the site now uses.
6. **Robbery counts in both outcomes.** "Reliably reported" (motor vehicle theft, burglary/B&E, robbery) and "serious violent" (murder,
   forcible rape, robbery, aggravated assault) both include robbery, so the main model's outcome isn't purely property crime. The site
   lists each definition verbatim and points out the overlap.
7. **Deployed API is behind `main` by one commit.** The bare API URL returns 404. The `/` → `/docs` redirect in `api/app.py` isn't
   deployed yet. Prediction endpoints are unaffected.

## Could not be verified here

- The decoy model's 80.3% accuracy and AUC 0.858 come from a separate repository (`crime-final-project`). Only its neighborhood
  scores are in this repo. The site attributes those figures to its authors.
- App methodologies are the team's summaries of public pages. CrimeGrade's and Niche's pages blocked automated fetches, and the
  notes say to re-check them in a browser. No app's actual Charlotte scores were collected.
- 2026 forecasts are cached from the live API (`scripts/.cache/outlooks.json`). Re-run `node scripts/build-data.mjs --refresh` to re-query them.
