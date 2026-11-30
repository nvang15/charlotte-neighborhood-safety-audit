"""Backtest: rebuild each crime app's *published* recipe from CMPD data and test it like our D3 models.

Every score is built from one year of reports (2024) for each NPA and judged on what happened next (2025).
"Higher score = more dangerous" for every recipe. The apps' exact formulas are proprietary; these are
reconstructions from their public methodology pages (see crime_app_comparison.md), applied at NPA level.

Two outcomes, both 2025 CMPD reports per 1,000 residents (unfounded and non-criminal records dropped):
  T1 reliably-reported crime   - motor vehicle theft, burglary/B&E, robbery (the D3 target)
  T2 serious violent crime     - homicide, rape, robbery, aggravated assault (fairer to violent-weighted apps,
                                 and not the target our model was trained on)

Run from the repo root:  .venv/bin/python app_comparison/backtest_app_recipes.py
Needs d3_modeling/data/ (see d3_modeling/run_all.sh), d3_modeling/results/predictions_test2025.csv, and
app_comparison/decoy_npa_scores_2025.csv (written by crime-final-project/decoy_npa_scores.py).
"""
import json, re, sys
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.stats import spearmanr

HERE = Path(__file__).parent
D3 = HERE.parent / "d3_modeling"
sys.path.insert(0, str(D3))
from offense_groups import offense_group, is_serious_violent  # noqa: E402

SCORE_YEAR, TARGET_YEAR, TOP = 2024, 2025, 0.10
SUGAR, MYERS = 138, 392

# ---- offense definitions -------------------------------------------------------------------------
def has(desc, *pats):
    d = (desc or "").lower()
    return any(re.search(p, d) for p in pats)

UCR_PROPERTY = (r"burglary", r"breaking", r"motor vehicle theft", r"theft", r"shoplifting", r"purse", r"pocket")

# Cost-of-crime weights (US$, tangible + intangible), McCollister, French & Fang (2010), Drug Alcohol Depend.
# CrimeGrade says it weights by severity / cost of crime but does not publish weights; these stand in.
COST = [((r"murder", r"homicide", r"manslaughter"), 8_982_907), ((r"rape", r"sodomy", r"fondling", r"sexual"), 240_776),
        ((r"aggravated assault",), 107_020), ((r"robbery",), 42_310), ((r"arson",), 21_103),
        ((r"motor vehicle theft",), 10_772), ((r"stolen property",), 7_974), ((r"burglary", r"breaking"), 6_462),
        ((r"embezzlement",), 5_480), ((r"forgery", r"counterfeit"), 5_265), ((r"fraud", r"swindle", r"false pretenses"), 5_032),
        ((r"vandalism", r"damage"), 4_860), ((r"theft", r"shoplifting", r"purse", r"pocket"), 3_532)]
COST_FLOOR = 3_532  # any other criminal offense counts at the lowest listed cost (simple assault, drugs, etc.)

def cost(desc):
    for pats, c in COST:
        if has(desc, *pats):
            return c
    return COST_FLOOR

# ---- data -----------------------------------------------------------------------------------------
raw = pd.read_csv(D3 / "data/cmpd_npa_year_offense.csv")
raw = raw[raw.npa > 0]
raw["group"] = raw.nibrs_desc.map(offense_group)
ctx = pd.read_csv(D3 / "data/npa_context.csv").set_index("npa")
ctx = ctx[ctx.population >= 500]  # same 453 NPAs as D3
ctx["pop_tercile"] = pd.qcut(ctx.population, 3, labels=["small", "mid", "large"])
ctx["income_tercile"] = pd.qcut(ctx.median_income.where(ctx.median_income > 0), 3, labels=["low", "mid", "high"])

crime = raw[(raw.group != "noncriminal") & (raw.clearance_status != "Unfounded")].copy()
crime["violent"] = crime.nibrs_desc.map(is_serious_violent)  # UCR definition, shared with evaluate_violent.py
crime["property"] = crime.nibrs_desc.map(lambda d: has(d, *UCR_PROPERTY)) & ~crime.violent
crime["cost"] = crime.nibrs_desc.map(cost) * crime.n

def per_npa(frame, year, col="n", mask=None):
    f = frame[frame.year == year]
    if mask is not None:
        f = f[f[mask]]
    return f.groupby("npa")[col].sum().reindex(ctx.index, fill_value=0)

pop = ctx.population
rate = lambda s: s / pop * 1000

# outcomes (2025)
t_reliable = rate(per_npa(crime[crime.group == "reliable"], TARGET_YEAR))
t_violent = rate(per_npa(crime, TARGET_YEAR, mask="violent"))
TARGETS = {"reliable": t_reliable, "violent": t_violent}

# ---- recipes (all built from 2024) ----------------------------------------------------------------
v24 = rate(per_npa(crime, SCORE_YEAR, mask="violent"))
p24 = rate(per_npa(crime, SCORE_YEAR, mask="property"))
recipes = {
    "Pin map: every report, raw count (Citizen, SpotCrime, crime maps)":
        per_npa(raw, SCORE_YEAR),                                   # incl. non-criminal and unfounded: pins don't vanish
    "All crimes per resident (NeighborhoodScout-style)":
        rate(per_npa(crime, SCORE_YEAR)),
    "Cost-weighted per resident (CrimeGrade-style)":
        rate(per_npa(crime, SCORE_YEAR, col="cost")),
    "65% violent / 35% property per resident (AreaVibes-style)":
        0.65 * v24 / v24.mean() + 0.35 * p24 / p24.mean(),
}
pred = pd.read_csv(D3 / "results/predictions_test2025.csv").set_index("npa").reindex(ctx.index)
recipes["Our model: Poisson GLM (D3 M2)"] = pred["M2 Poisson GLM"]
recipes["Our simple fix: smoothed reliable rate (D3 M1)"] = pred["M1 Empirical-Bayes rate"]
vpred = pd.read_csv(D3 / "results/violent/predictions_test2025.csv").set_index("npa").reindex(ctx.index)
recipes["Our violent model: Poisson GLM (evaluate_violent.py)"] = vpred["M2 Poisson GLM (violent)"]

decoy_path = HERE / "decoy_npa_scores_2025.csv"
decoy = pd.read_csv(decoy_path).set_index("npa").reindex(ctx.index)
DECOY = "Decoy: predicted % of reports left unsolved (clearance Random Forest, AUC 0.86)"
recipes[DECOY] = decoy.pred_unsolved_pct  # same-year 2025 predictions: generous to the decoy

KIND = {k: ("ours" if k.startswith("Our") else "decoy" if k.startswith("Decoy") else "app") for k in recipes}

# ---- scoring ----------------------------------------------------------------------------------------
def top_set(s):
    s = s.dropna()
    return set(s.sort_values(ascending=False).index[: int(round(TOP * len(ctx)))])

def rank(s, npa):  # 1 = rated most dangerous
    return int(s.rank(ascending=False, method="min")[npa])

rows = []
for name, s in recipes.items():
    r = {"recipe": name, "kind": KIND[name], "n_npa_scored": int(s.notna().sum())}
    for tname, t in TARGETS.items():
        ok = s.notna()
        r[f"spearman_{tname}"] = spearmanr(s[ok], t[ok]).statistic
        r[f"top10_hit_{tname}"] = len(top_set(s) & top_set(t)) / len(top_set(t))
    flagged = ctx.loc[list(top_set(s))]
    r["flagged_share_of_large_pop_npas"] = (flagged.pop_tercile == "large").sum() / (ctx.pop_tercile == "large").sum()
    r["flagged_share_of_low_income_npas"] = (flagged.income_tercile == "low").sum() / (ctx.income_tercile == "low").sum()
    r["rank_sugar_creek_west_138"] = rank(s, SUGAR)
    r["rank_myers_park_392"] = rank(s, MYERS)
    rows.append(r)

actual = ctx.loc[list(top_set(t_reliable))]
rows.append({"recipe": "Actual 2025 reliably-reported crime (the answer key)", "kind": "actual", "n_npa_scored": len(ctx),
             "flagged_share_of_large_pop_npas": (actual.pop_tercile == "large").sum() / (ctx.pop_tercile == "large").sum(),
             "flagged_share_of_low_income_npas": (actual.income_tercile == "low").sum() / (ctx.income_tercile == "low").sum(),
             "rank_sugar_creek_west_138": rank(t_reliable, SUGAR), "rank_myers_park_392": rank(t_reliable, MYERS)})
res = pd.DataFrame(rows)
(HERE / "results").mkdir(exist_ok=True)
res.round(3).to_csv(HERE / "results/app_recipe_backtest.csv", index=False)
json.dump({"score_year": SCORE_YEAR, "target_year": TARGET_YEAR, "n_npa": len(ctx), "top_tier_size": int(round(TOP * len(ctx))),
           "chance_top10_hit": TOP, "violent_rank_sugar_138": rank(t_violent, SUGAR), "violent_rank_myers_392": rank(t_violent, MYERS),
           "rows": res.round(3).replace({np.nan: None}).to_dict("records")},
          open(HERE / "results/app_recipe_backtest.json", "w"), indent=1)
pd.set_option("display.width", 220, "display.max_colwidth", 60)
print(res.round(3).to_string(index=False))

# ---- figure: small multiples, one per outcome --------------------------------------------------------
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

SURF, INK, INK2, GRID = "#fcfcfb", "#0b0b0b", "#52514e", "#e4e3df"
COLOR = {"app": "#b8b6ae", "ours": "#2a78d6", "decoy": "#eb6834"}
SHORT = {k: k.split(" (")[0] if KIND[k] != "app" else k for k in recipes}
SHORT[DECOY] = "Decoy: % of reports predicted unsolved\n(clearance Random Forest, AUC 0.86)"
plot = res[res.kind != "actual"].iloc[::-1]
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10.5, "axes.edgecolor": GRID})
fig, axes = plt.subplots(1, 2, figsize=(13, 5.4), sharey=True, facecolor=SURF)
for ax, (t, title) in zip(axes, [("reliable", "Vehicle theft, burglary, robbery"), ("violent", "Serious violent crime")]):
    ax.set_facecolor(SURF)
    v = plot[f"top10_hit_{t}"] * 100
    ax.barh(range(len(plot)), v, color=[COLOR[k] for k in plot.kind], height=0.62, edgecolor=SURF, linewidth=2)
    for i, x in enumerate(v):
        ax.text(x + 1.2, i, f"{x:.0f}%", va="center", color=INK, fontsize=10)
    ax.axvline(10, color=INK2, lw=1, ls=(0, (3, 3)))
    ax.text(10.8, -0.75, "random guess (10%)", color=INK2, fontsize=9, va="center")
    ax.set_xlim(0, 100); ax.set_ylim(-1.1, len(plot) - 0.5)
    ax.set_title(title, loc="left", color=INK, fontsize=12, fontweight="bold")
    ax.grid(axis="x", color=GRID, lw=0.8); ax.set_axisbelow(True)
    ax.spines[["top", "right", "left"]].set_visible(False); ax.tick_params(colors=INK2, length=0)
axes[0].set_yticks(range(len(plot)), [SHORT[k] for k in plot.recipe], color=INK)
from matplotlib.patches import Patch
fig.legend(handles=[Patch(color=COLOR[k], label=l) for k, l in
                    [("app", "App-style recipe"), ("ours", "Our model"), ("decoy", "Good-on-paper decoy")]],
           loc="upper right", bbox_to_anchor=(0.995, 0.985), ncol=3, frameon=False, fontsize=10)
fig.suptitle("Which neighborhood scores actually find next year's crime?", x=0.01, y=0.975, ha="left", fontsize=14,
             fontweight="bold", color=INK)
fig.supxlabel("Share of the 45 highest-crime NPAs in 2025 that each score flagged (scores built from 2024 reports; "
              "decoy uses its 2025 predictions)", color=INK2, fontsize=9.5, x=0.6)
fig.tight_layout(rect=(0, 0, 1, 0.95))
(HERE / "figs").mkdir(exist_ok=True)
fig.savefig(HERE / "figs/app_recipe_backtest.png", dpi=200, facecolor=SURF)
print("wrote results/app_recipe_backtest.{csv,json} and figs/app_recipe_backtest.png")
