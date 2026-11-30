# Violent-Crime Model: Companion to the D3 Note

## Why it exists
The D3 model predicts *reliably-reported* crime: motor vehicle theft, burglary and robbery. In the app-recipe backtest (`app_comparison/`), it found only 60% of 2025's highest-violence NPAs. An AreaVibes-style recipe, 65% violent and 35% property per resident, found 76%. A model that only predicts property crime and robbery shouldn't be presented as a safety score, so we built a violent-crime version.

## Setup (same as D3 except the target)
- **Target:** next-year serious violent crime per 1,000 residents, using the FBI definition: murder, forcible rape, robbery and aggravated assault. Unfounded and non-criminal records are dropped.
- **Features (year *t* and earlier):** serious violent counts for *t* and *t*−1, the D3 offense-group counts, discretionary share, log population, log jobs per resident, and log density.
- **Validation:** rolling-origin temporal CV over target years 2021–2024, with a leakage assertion. Selection rule, fixed in advance: lowest mean CV Poisson deviance among M1–M3, the same rule as D3. 2025 was then scored once.
- **Caveat on 2025:** the 2025 violent outcomes were already looked at in the app-recipe backtest before this model was built. No model was tuned on them, but 2025 isn't a perfectly blind test for this target. The CV folds are.

## Results
Top-10% hit = the share of the 45 highest-violence NPAs that the model also put in its top 45.

| Model | CV MAE | CV Poisson dev. | CV Spearman | CV top-10% hit | 2025 MAE | 2025 Spearman | 2025 top-10% hit |
|---|---|---|---|---|---|---|---|
| B0 Naive raw count | 2.81 | 7.18 | 0.83 | 42% | 2.28 | 0.83 | 38% |
| A1 AreaVibes-style recipe (best app recipe) | 1.63 | 2.31 | 0.92 | 79% | 1.34 | 0.90 | 76% |
| M1 Empirical-Bayes violent rate (2 years pooled) | 1.41 | 1.66 | 0.93 | 81% | **1.26** | 0.91 | 80% |
| **M2 Poisson GLM (selected)** | **1.40** | **1.52** | **0.93** | **83%** | 1.41 | 0.92 | 80% |
| M3 Gradient boosting | 1.46 | 1.72 | 0.93 | 79% | 1.28 | 0.92 | 80% |

**M2 was selected** for the lowest CV deviance, and it also had the best CV MAE, rank correlation and top-tier hit rate. Across the four CV folds it caught 82–84% of the top tier, against 78–82% for the AreaVibes-style recipe and 38–47% for raw counts.

On 2025, M1 to M3 are effectively tied: all caught 80%, and M1 had the lowest error. As in D3, the gap between raw counts and everything else is large, while the gap among the corrected models is small. We don't claim M2 is clearly better than M1. Our advantage over the best app recipe is real but modest: 0–6 points of top-tier hit rate per fold (tied in 2022, ahead in the other three) and 4 points on 2025.

**Example NPAs (2025):**

| | Predicted | Actual | Rank, predicted vs actual |
|---|---|---|---|
| Sugar Creek West (NPA 138) | 50.4 per 1,000 | 52.6 | 2nd vs 2nd |
| Myers Park (NPA 392) | 0.48 per 1,000 | 0.31 | 349th vs 325th |

## Fairness checks (2025 top tier)

| Group | Flagged by M2 | Actually in top tier |
|---|---|---|
| Low-income NPAs | 26.5% | 24.5% |
| High-income NPAs | 0% | 0% |
| Large-population NPAs | 6.0% | 4.6% |

Raw counts flag 21% of large-population NPAs. The violent model slightly over-flags low-income areas, a smaller version of the lean D3 found.

## Limits
- Per-resident rates overstate risk to residents in job-heavy and commercial NPAs, where many victims are visitors. Sugar Creek West sits along I-85, a commercial and hotel corridor, so its per-resident rate partly reflects visitors. D3 found job-heavy areas have the largest errors.
- Violent counts are small in many NPAs (about 10 a year on average), so single-year rates are noisy. That's why M1 pools two years.
- Reported crime still depends on reporting and policing. This model predicts *reported* serious violence, not all violence.

## Reproduce
```bash
cd d3_modeling && ../.venv/bin/python evaluate_violent.py   # writes results/violent/
```
Outputs: `metrics_cv.csv`, `metrics_cv_by_fold.csv`, `metrics_test2025.csv`, `predictions_test2025.csv`, `selected_model.json`, `glm_coefficients.csv`, `tier_flags_by_group_test2025.csv`, `case_npas_2025.json`.

The model isn't in the D4 API yet. Serving it means adding a second pipeline and an outlook field for violent crime.
