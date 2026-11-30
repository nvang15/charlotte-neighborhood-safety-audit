"""Violent-crime companion to evaluate.py. Same unit, same validation, same selection rule; new target.

Unit: one NPA in one year t. Features use year <= t only. Target: serious violent crime in year t+1
(FBI UCR definition: murder, forcible rape, robbery, aggravated assault) per 1,000 residents.

Why: the D3 model targets reliably-reported property crime and robbery. In the app-recipe backtest
(app_comparison/), an AreaVibes-style 65/35 violent/property recipe found more of 2025's high-violence
NPAs than the D3 model did, so a safety score needs a violent-crime model too.

Validation: rolling-origin temporal CV over target years 2021-2024 (fit only on rows whose target year is
earlier). Selection: lowest mean CV Poisson deviance among M1-M3, the D3 rule, fixed before scoring 2025.
The 2025 target year is scored once. Note: 2025 violent outcomes were already looked at in the app-recipe
backtest, so 2025 is not fully blind for this target; nothing below was tuned on it.

Run: cd d3_modeling && ../.venv/bin/python evaluate_violent.py
"""
import json, re, warnings
from pathlib import Path
import numpy as np
import pandas as pd
import statsmodels.api as sm
from scipy.stats import spearmanr
from sklearn.ensemble import HistGradientBoostingRegressor
from features import build_panel, DATA
from offense_groups import is_serious_violent, offense_group
from evaluate import poisson_dev, topset

warnings.filterwarnings("ignore")
OUT = Path(__file__).parent / "results/violent"
OUT.mkdir(parents=True, exist_ok=True)
CV_TARGET_YEARS, TEST_TARGET_YEAR = [2021, 2022, 2023, 2024], 2025
SUGAR, MYERS = 138, 392
PROPERTY = re.compile(r"burglary|breaking|motor vehicle theft|theft|shoplifting|purse|pocket")


def build_violent_panel():
    raw = pd.read_csv(DATA / "cmpd_npa_year_offense.csv")
    raw = raw[(raw.npa > 0) & (raw.clearance_status != "Unfounded")]
    raw = raw[raw.nibrs_desc.map(offense_group) != "noncriminal"]
    raw["sv"] = raw.nibrs_desc.map(is_serious_violent)
    raw["prop"] = raw.nibrs_desc.str.lower().str.contains(PROPERTY, na=False) & ~raw.sv
    extra = pd.DataFrame({"sv": raw[raw.sv].groupby(["npa", "year"]).n.sum(),
                          "ucr_property": raw[raw.prop].groupby(["npa", "year"]).n.sum()}).fillna(0)
    p = build_panel().merge(extra.reset_index(), on=["npa", "year"], how="left").fillna({"sv": 0, "ucr_property": 0})
    p = p.sort_values(["npa", "year"])
    p["sv_rate"] = p.sv / p.population * 1000
    p["target_count"] = p.groupby("npa").sv.shift(-1)       # overrides D3's reliable target
    p["target_rate"] = p.groupby("npa").sv_rate.shift(-1)
    p["sv_rate_prev"] = p.groupby("npa").sv_rate.shift(1)
    p["sv_prev"] = p.groupby("npa").sv.shift(1)
    return p


FEATURES = ["sv", "sv_prev", "reliable", "property_other", "violent_other", "discretionary", "disc_share",
            "log_pop", "log_jobs_per_res", "log_density"]
LOGS = ["sv", "sv_prev", "reliable", "property_other", "violent_other", "discretionary"]


class Naive:
    name = "B0 Naive raw count"

    def fit(self, tr):
        self.k = np.median(tr.target_rate / tr.total.clip(lower=1)); return self

    def predict(self, te):
        return self.k * te.total.values


class AreaVibesStyle:
    """Best app recipe in the backtest: 65% violent + 35% property rate, each relative to that year's
    city mean. Rescaled to a rate by one train-fit constant so MAE is comparable. Not a selection candidate."""
    name = "A1 AreaVibes-style recipe"

    @staticmethod
    def _s(d):
        v, pr = d.sv / d.population, d.ucr_property / d.population
        return (0.65 * v / v.groupby(d.year).transform("mean") + 0.35 * pr / pr.groupby(d.year).transform("mean")).values

    def fit(self, tr):
        self.k = np.median(tr.target_rate / np.clip(self._s(tr), 1e-6, None)); return self

    def predict(self, te):
        return self.k * self._s(te)


class EmpiricalBayes:
    name = "M1 Empirical-Bayes violent rate"

    def fit(self, tr):
        self.mu = tr.target_count.sum() / (tr.population.sum() / 1000)
        grid = [0.25, 0.5, 1, 2, 4, 8, 16, 32, 64]
        self.a = grid[int(np.argmin([np.mean(np.abs(self._p(tr, a) - tr.target_rate)) for a in grid]))]
        return self

    def _p(self, d, a):
        # two years pooled: violent counts are small, so one year is noisy
        expo = 2 * d.population.values / 1000
        return (d.sv.values + d.sv_prev.values + a * self.mu) / (expo + a)

    def predict(self, te):
        return self._p(te, self.a)


class PoissonGLM:
    name = "M2 Poisson GLM (violent)"

    def _x(self, d):
        x = d[FEATURES].copy()
        x[LOGS] = np.log1p(x[LOGS])
        return x

    def fit(self, tr):
        x = self._x(tr)
        self.m, self.s = x.mean(), x.std().replace(0, 1)
        self.res = sm.GLM(tr.target_count.values, sm.add_constant((x - self.m) / self.s), family=sm.families.Poisson(),
                          offset=np.log(tr.population.values / 1000)).fit(alpha=1e-3, method="IRLS", maxiter=200)
        return self

    def predict(self, te):
        X = sm.add_constant((self._x(te) - self.m) / self.s, has_constant="add")
        return np.exp(X.values @ self.res.params.values)


class GBM:
    name = "M3 Gradient boosting (violent)"

    def fit(self, tr):
        last = tr.year.max()
        itr, iva = tr[tr.year < last], tr[tr.year == last]
        best, self.cfg = np.inf, (0.1, 2)
        for lr in (0.03, 0.1):
            for depth in (2, 3):
                if len(itr) == 0 or len(iva) == 0:
                    continue
                m = self._mk(lr, depth).fit(itr[FEATURES], itr.target_rate, sample_weight=itr.population / 1000)
                e = np.mean(np.abs(m.predict(iva[FEATURES]) - iva.target_rate))
                if e < best:
                    best, self.cfg = e, (lr, depth)
        self.m = self._mk(*self.cfg).fit(tr[FEATURES], tr.target_rate, sample_weight=tr.population / 1000)
        return self

    @staticmethod
    def _mk(lr, depth):
        return HistGradientBoostingRegressor(loss="poisson", learning_rate=lr, max_depth=depth, max_iter=150,
                                             min_samples_leaf=20, l2_regularization=1.0, random_state=0)

    def predict(self, te):
        return self.m.predict(te[FEATURES])


MODELS = [Naive, AreaVibesStyle, EmpiricalBayes, PoissonGLM, GBM]
CANDIDATES = [EmpiricalBayes.name, PoissonGLM.name, GBM.name]


def split(panel, target_year):
    d = panel.dropna(subset=["target_rate", "sv_prev"])
    tr, te = d[d.year + 1 < target_year], d[d.year + 1 == target_year]
    assert tr.year.max() + 1 < target_year and (te.year + 1 == target_year).all()  # no leakage
    return tr, te


def metrics(te, pred):
    y = te.target_rate.values
    hit = len(topset(y) & topset(pred))
    return {"mae_rate": float(np.mean(np.abs(pred - y))),
            "poisson_dev": poisson_dev(te.target_count.values, pred * te.population.values / 1000),
            "spearman_vs_actual": float(spearmanr(pred, y).correlation),
            "top10_hit": hit / len(topset(y))}


def run_year(panel, target_year):
    tr, te = split(panel, target_year)
    fitted = {M.name: M().fit(tr) for M in MODELS}
    preds = {n: m.predict(te) for n, m in fitted.items()}
    rows = [{"model": n, "target_year": target_year, "n_npa": len(te), **metrics(te, p)} for n, p in preds.items()]
    pr = te[["npa", "population", "target_rate", "pop_tercile", "income_tercile", "jobs_tercile"]].copy()
    for n, p in preds.items():
        pr[n] = p
    return rows, pr, fitted


def flag_rates(pr, names):
    d = pr.reset_index(drop=True)
    d["actual_top"] = d.index.isin(topset(d.target_rate.values))
    out = []
    for n in ["actual"] + names:
        flag = d.actual_top if n == "actual" else d.index.isin(topset(d[n].values))
        for g in ["pop_tercile", "income_tercile", "jobs_tercile"]:
            for lvl, gg in d.assign(f=flag).groupby(g, observed=True):
                out.append({"model": n, "group": g, "level": lvl, "flag_rate": gg.f.mean()})
    return pd.DataFrame(out)


def main():
    panel = build_violent_panel()
    names = [M.name for M in MODELS]
    cv_rows, cv_pr = [], []
    for y in CV_TARGET_YEARS:
        r, p, _ = run_year(panel, y)
        cv_rows += r; cv_pr.append(p.assign(target_year=y))
    cv = pd.DataFrame(cv_rows)
    cv.to_csv(OUT / "metrics_cv_by_fold.csv", index=False)
    summary = cv.groupby("model").mean(numeric_only=True).drop(columns="target_year").loc[names]
    summary.to_csv(OUT / "metrics_cv.csv")
    selected = summary.loc[CANDIDATES].poisson_dev.idxmin()
    json.dump({"selected": selected, "rule": "lowest mean CV Poisson deviance among M1-M3 (same as D3)"},
              open(OUT / "selected_model.json", "w"), indent=1)
    print("CV mean metrics:\n", summary.round(3).to_string())
    print("\nSELECTED:", selected)
    print("\nCV top-10% hit by fold:\n", cv.pivot(index="model", columns="target_year", values="top10_hit").loc[names].round(2).to_string())

    r, test_pr, fitted = run_year(panel, TEST_TARGET_YEAR)
    test = pd.DataFrame(r).set_index("model").loc[names]
    test.to_csv(OUT / "metrics_test2025.csv")
    test_pr.to_csv(OUT / "predictions_test2025.csv", index=False)
    print("\nTEST 2025 metrics (scored once):\n", test.round(3).to_string())

    fl = flag_rates(test_pr, names)
    fl.to_csv(OUT / "tier_flags_by_group_test2025.csv", index=False)
    print("\nTop-tier flag rate by group (2025):\n",
          fl[fl.group.isin(["pop_tercile", "income_tercile"])].pivot_table(index="model", columns=["group", "level"], values="flag_rate", observed=True).round(3).to_string())

    glm = fitted[PoissonGLM.name].res
    pd.DataFrame({"coef_per_sd": glm.params, "se": glm.bse}).to_csv(OUT / "glm_coefficients.csv")
    t = test_pr.set_index("npa")
    rk = lambda s: s.rank(ascending=False, method="min")
    ranks = {n: {"sugar_creek_west_138": int(rk(t[n])[SUGAR]), "myers_park_392": int(rk(t[n])[MYERS])} for n in names}
    ranks["actual"] = {"sugar_creek_west_138": int(rk(t.target_rate)[SUGAR]), "myers_park_392": int(rk(t.target_rate)[MYERS])}
    rates = {"predicted_" + selected: {k: round(float(t.loc[v, selected]), 2) for k, v in (("sugar_creek_west_138", SUGAR), ("myers_park_392", MYERS))},
             "actual_2025": {k: round(float(t.loc[v, "target_rate"]), 2) for k, v in (("sugar_creek_west_138", SUGAR), ("myers_park_392", MYERS))}}
    json.dump({"ranks_2025": ranks, "rates_per_1000": rates}, open(OUT / "case_npas_2025.json", "w"), indent=1)
    print("\nRanks (1 = highest predicted violent rate):", json.dumps(ranks, indent=1))
    print("Rates per 1,000:", rates)


if __name__ == "__main__":
    main()
