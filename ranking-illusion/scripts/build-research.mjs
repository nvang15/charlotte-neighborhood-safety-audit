// Build the research data for the Label Lottery, app comparison, backtest, decoy and violent-crime chapters.
//
//   node scripts/build-research.mjs
//
// Everything is either copied from the team's result files or RECOMPUTED here from the raw CMPD
// aggregates and then checked against those files. Every check is printed and saved to
// src/data/verification.json; the script exits non-zero if a check fails.
//
// Sources (read-only):
//   d3_modeling/data/cmpd_npa_year_offense.csv, npa_context.csv
//   d3_modeling/multiverse.py rules  -> results/recipes.csv, npa_lottery.csv, lottery_summary.json
//   app_comparison/backtest_app_recipes.py rules -> results/app_recipe_backtest.json
//   app_comparison/crime_apps.json, decoy_npa_scores_2025.csv
//   d3_modeling/results/violent/*, d3_modeling/results/predictions_test2025.csv

import fs from "node:fs";
import path from "node:path";
import {
  OUT, GROUPS, YEARS, checker, isSeriousViolent, lower, median, num, offenseGroup, rankDesc, readCSV, readJSON, spearman, topK,
} from "./lib.mjs";

const V = checker();
const TOP = 0.1;

// ---------------- context (same 453 NPAs and order as D3)
const ctx = readCSV("d3_modeling/data/npa_context.csv").filter((r) => num(r.population) >= 500);
const IDS = ctx.map((r) => Number(r.npa));
const POS = new Map(IDS.map((id, i) => [id, i]));
const N = IDS.length;
const K = Math.round(N * TOP);
const pop = ctx.map((r) => num(r.population));
const jobs = ctx.map((r) => num(r.jobs));
V.eq("NPAs with >= 500 residents", N, 453);

// terciles as computed by D3 (pd.qcut); income tercile is blank where income is missing
const terc = new Map(readCSV("d3_modeling/results/predictions_test2025.csv").map((r) => [Number(r.npa), r]));
const popT = IDS.map((id) => terc.get(id).pop_tercile);
const incT = IDS.map((id) => terc.get(id).income_tercile || null);

// ---------------- one pass over the incident aggregates
const raw = readCSV("d3_modeling/data/cmpd_npa_year_offense.csv").filter((r) => Number(r.npa) > 0);
const zeros = () => new Map(YEARS.map((y) => [y, new Array(N).fill(0)]));
const grp = { keep: Object.fromEntries(GROUPS.map((g) => [g, zeros()])), drop: Object.fromEntries(GROUPS.map((g) => [g, zeros()])) };
const pins = zeros();       // every record incl. non-criminal and unfounded (pin-map recipe)
const sv = zeros();         // serious violent, unfounded + non-criminal removed
const ucrProp = zeros();    // UCR property (backtest/AreaVibes), excluding serious violent
const costSum = zeros();    // cost-weighted (CrimeGrade-style)
const allCrime = zeros();   // all criminal, unfounded removed

const UCR_PROPERTY = [/burglary/, /breaking/, /motor vehicle theft/, /theft/, /shoplifting/, /purse/, /pocket/];
// McCollister, French & Fang (2010) weights, as in backtest_app_recipes.py
const COST = [[[/murder/, /homicide/, /manslaughter/], 8_982_907], [[/rape/, /sodomy/, /fondling/, /sexual/], 240_776],
  [[/aggravated assault/], 107_020], [[/robbery/], 42_310], [[/arson/], 21_103], [[/motor vehicle theft/], 10_772],
  [[/stolen property/], 7_974], [[/burglary/, /breaking/], 6_462], [[/embezzlement/], 5_480], [[/forgery/, /counterfeit/], 5_265],
  [[/fraud/, /swindle/, /false pretenses/], 5_032], [[/vandalism/, /damage/], 4_860], [[/theft/, /shoplifting/, /purse/, /pocket/], 3_532]];
const cost = (d) => { const s = lower(d); for (const [p, c] of COST) if (p.some((x) => x.test(s))) return c; return 3_532; };

for (const r of raw) {
  const i = POS.get(Number(r.npa)), y = Number(r.year), n = Number(r.n);
  if (i === undefined || !YEARS.includes(y)) continue;
  pins.get(y)[i] += n;
  const g = offenseGroup(r.nibrs_desc);
  if (g === "noncriminal") continue;
  grp.keep[g].get(y)[i] += n;
  if (r.clearance_status === "Unfounded") continue;
  grp.drop[g].get(y)[i] += n;
  allCrime.get(y)[i] += n;
  costSum.get(y)[i] += cost(r.nibrs_desc) * n;
  const isV = isSeriousViolent(r.nibrs_desc);
  if (isV) sv.get(y)[i] += n;
  if (!isV && UCR_PROPERTY.some((p) => p.test(lower(r.nibrs_desc)))) ucrProp.get(y)[i] += n;
}
const rate = (arr) => arr.map((v, i) => (v / pop[i]) * 1000);
const reliable25 = rate(grp.drop.reliable.get(2025));
const sv25 = rate(sv.get(2025));

// cross-check outcomes against the team's prediction files
{
  const d3 = readCSV("d3_modeling/results/predictions_test2025.csv");
  const bad = d3.filter((r) => Math.abs(reliable25[POS.get(Number(r.npa))] - num(r.target_rate)) > 1e-9).length;
  V.add("2025 reliable rate equals D3 target_rate for every NPA", bad === 0, `${N - bad}/${N}`);
  const vp = readCSV("d3_modeling/results/violent/predictions_test2025.csv");
  const badV = vp.filter((r) => Math.abs(sv25[POS.get(Number(r.npa))] - num(r.target_rate)) > 1e-9).length;
  V.add("2025 serious-violent rate equals violent target_rate for every NPA", badV === 0, `${N - badV}/${N}`);
}

// ================= LABEL LOTTERY (port of d3_modeling/multiverse.py) =================
const DIMS = {
  denominator: ["none", "residents", "residents + jobs", "residents + half of jobs"],
  offenses: ["all offenses", "excluding enforcement-driven", "reliably-reported only"],
  unfounded: ["keep unfounded", "drop unfounded"],
  window: ["1 year", "3 years"],
  smoothing: ["raw", "shrunk toward city rate"],
};
const OFFENSE_SETS = { "all offenses": GROUPS, "excluding enforcement-driven": ["reliable", "property_other", "violent_other"], "reliably-reported only": ["reliable"] };
const EB = 4.0;
const recipes = [];
for (const d of DIMS.denominator) for (const o of DIMS.offenses) for (const u of DIMS.unfounded) for (const w of DIMS.window) for (const s of DIMS.smoothing) {
  if (d === "none" && s !== "raw") continue;
  recipes.push({ denominator: d, offenses: o, unfounded: u, window: w, smoothing: s });
}
function score(r, year) {
  const c = grp[r.unfounded === "keep unfounded" ? "keep" : "drop"];
  const years = r.window === "1 year" ? [year] : [year - 2, year - 1, year];
  const cc = IDS.map((_, i) => years.reduce((acc, y) => acc + OFFENSE_SETS[r.offenses].reduce((a, g) => a + c[g].get(y)[i], 0), 0) / years.length);
  if (r.denominator === "none") return cc;
  const den = IDS.map((_, i) => (r.denominator === "residents" ? pop[i] : r.denominator === "residents + jobs" ? pop[i] + jobs[i] : pop[i] + 0.5 * jobs[i]) / 1000);
  if (r.smoothing === "raw") return cc.map((v, i) => v / den[i]);
  const mu = cc.reduce((a, b) => a + b, 0) / den.reduce((a, b) => a + b, 0);
  return cc.map((v, i) => (v + EB * mu) / (den[i] + EB));
}
const topAct = topK(reliable25, K);
const R = recipes.map((r) => rankDesc(score(r, 2025), "first"));
const recipeRows = recipes.map((r, j) => {
  const s = score(r, 2024);
  const t = topK(s, K);
  return { id: `R${String(j).padStart(2, "0")}`, ...r, spearman: spearman(s, reliable25), top10: [...t].filter((i) => topAct.has(i)).length / K };
});
{
  const file = readCSV("d3_modeling/results/recipes.csv");
  V.eq("Lottery recipe count", recipeRows.length, file.length);
  let worstS = 0, worstT = 0;
  file.forEach((f, j) => {
    const r = recipeRows[j];
    const same = Object.keys(DIMS).every((k) => r[k] === f[k]);
    if (!same) worstS = Infinity;
    worstS = Math.max(worstS, Math.abs(r.spearman - num(f.spearman_vs_2025_reliable_rate)));
    worstT = Math.max(worstT, Math.abs(r.top10 - num(f.top10_overlap_with_2025_reliable_top10)));
  });
  V.add("Lottery recipes: levers, Spearman and top-10% overlap match recipes.csv", worstS < 1e-9 && worstT < 1e-9, `max diff ${worstS.toExponential(1)} / ${worstT}`);
}
const perNpa = IDS.map((id, i) => {
  const ranks = R.map((rk) => rk[i]);
  const inTop = ranks.filter((x) => x <= K).length;
  return { npa: id, p: inTop / R.length, best: Math.min(...ranks), median: median(ranks), worst: Math.max(...ranks), ever: inTop > 0, always: inTop === R.length };
});
// most influential choice: mean |rank difference| between recipes that differ only in that choice
{
  const dims = Object.keys(DIMS);
  const infl = dims.map((dim) => {
    const others = dims.filter((d) => d !== dim);
    const groups = new Map();
    recipes.forEach((r, j) => { const key = others.map((o) => r[o]).join("|"); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(j); });
    const sum = new Array(N).fill(0); let cnt = 0;
    for (const ids of groups.values()) for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
      cnt++; for (let i = 0; i < N; i++) sum[i] += Math.abs(R[ids[a]][i] - R[ids[b]][i]);
    }
    return sum.map((s) => s / Math.max(cnt, 1));
  });
  perNpa.forEach((p, i) => {
    let bi = 0; dims.forEach((_, k) => { if (infl[k][i] > infl[bi][i]) bi = k; });
    p.influence = dims[bi]; p.influence_points = infl[bi][i];
  });
}
{
  const file = new Map(readCSV("d3_modeling/results/npa_lottery.csv").map((r) => [Number(r.npa), r]));
  let bad = 0, badInfl = 0;
  for (const p of perNpa) {
    const f = file.get(p.npa);
    if (Math.abs(p.p - num(f.p_worst10)) > 1e-9 || p.best !== num(f.rank_best) || p.median !== num(f.rank_median) || p.worst !== num(f.rank_worst)) bad++;
    if (p.influence !== f.most_influential_choice || Math.abs(p.influence_points - num(f.influence_rank_points)) > 1e-6) badInfl++;
  }
  V.add("Lottery per-NPA odds and best/median/worst rank match npa_lottery.csv", bad === 0, `${N - bad}/${N}`);
  V.add("Lottery most-influential choice matches npa_lottery.csv", badInfl === 0, `${N - badInfl}/${N}`);
  const S = readJSON("d3_modeling/results/lottery_summary.json");
  V.eq("Lottery: NPAs ever in worst 10%", perNpa.filter((p) => p.ever).length, S.ever_worst10);
  V.eq("Lottery: NPAs always in worst 10%", perNpa.filter((p) => p.always).length, S.always_worst10);
  V.eq("Lottery: flip-flop NPAs", perNpa.filter((p) => p.ever && !p.always).length, S.flip_flop);
  V.eq("Lottery: median rank range", median(perNpa.map((p) => p.worst - p.best)), S.median_rank_range);
  V.close("Lottery: min recipe Spearman vs 2025", Math.min(...recipeRows.map((r) => r.spearman)), S.recipe_spearman_vs_2025_min, 1e-9);
  V.close("Lottery: max recipe Spearman vs 2025", Math.max(...recipeRows.map((r) => r.spearman)), S.recipe_spearman_vs_2025_max, 1e-9);
}

// ================= APP-RECIPE BACKTEST (port of app_comparison/backtest_app_recipes.py) =================
const BT = readJSON("app_comparison/results/app_recipe_backtest.json");
const v24 = rate(sv.get(2024)), p24 = rate(ucrProp.get(2024));
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const mv = mean(v24), mp = mean(p24);
const d3pred = new Map(readCSV("d3_modeling/results/predictions_test2025.csv").map((r) => [Number(r.npa), r]));
const vpred = new Map(readCSV("d3_modeling/results/violent/predictions_test2025.csv").map((r) => [Number(r.npa), r]));
const decoyRows = readCSV("app_comparison/decoy_npa_scores_2025.csv");
const decoy = new Map(decoyRows.map((r) => [Number(r.npa), r]));
const scores = {
  "Pin map": pins.get(2024),
  NeighborhoodScout: rate(allCrime.get(2024)),
  CrimeGrade: rate(costSum.get(2024)),
  AreaVibes: v24.map((v, i) => (0.65 * v) / mv + (0.35 * p24[i]) / mp),
  "Our model": IDS.map((id) => num(d3pred.get(id)["M2 Poisson GLM"])),
  "Simple fix": IDS.map((id) => num(d3pred.get(id)["M1 Empirical-Bayes rate"])),
  "Violent model": IDS.map((id) => num(vpred.get(id)["M2 Poisson GLM (violent)"])),
  Decoy: IDS.map((id) => (decoy.has(id) ? num(decoy.get(id).pred_unsolved_pct) : NaN)),
};
const btKeys = Object.keys(scores);
const topRel = topK(reliable25, K), topV = topK(sv25, K);
const nLarge = popT.filter((t) => t === "large").length, nLow = incT.filter((t) => t === "low").length;
const minRank = (vals, i) => { const ok = vals.map((v) => (Number.isNaN(v) ? -Infinity : v)); return rankDesc(ok, "min")[i]; };
const recomputed = btKeys.map((k) => {
  const s = scores[k];
  const ok = s.map((v, i) => i).filter((i) => !Number.isNaN(s[i]));
  const ts = topK(s, K);
  const flagged = [...ts];
  const sorted = ok.map((i) => s[i]).sort((a, b) => b - a);
  const boundaryTie = sorted[K - 1] === sorted[K]; // the 45th and 46th scores are equal: membership depends on tie-breaking
  return {
    boundaryTie,
    spearman_reliable: spearman(ok.map((i) => s[i]), ok.map((i) => reliable25[i])),
    top10_hit_reliable: flagged.filter((i) => topRel.has(i)).length / K,
    spearman_violent: spearman(ok.map((i) => s[i]), ok.map((i) => sv25[i])),
    top10_hit_violent: flagged.filter((i) => topV.has(i)).length / K,
    flagged_share_of_large_pop_npas: flagged.filter((i) => popT[i] === "large").length / nLarge,
    flagged_share_of_low_income_npas: flagged.filter((i) => incT[i] === "low").length / nLow,
    rank_sugar_creek_west_138: minRank(s, POS.get(138)),
    rank_myers_park_392: minRank(s, POS.get(392)),
    n_npa_scored: ok.length,
  };
});
const FIELDS = ["spearman_reliable", "top10_hit_reliable", "spearman_violent", "top10_hit_violent", "flagged_share_of_large_pop_npas",
  "flagged_share_of_low_income_npas", "rank_sugar_creek_west_138", "rank_myers_park_392", "n_npa_scored"];
const btMismatch = [];
const tieNotes = [];
BT.rows.filter((r) => r.kind !== "actual").forEach((row, j) => {
  for (const f of FIELDS) {
    const got = recomputed[j][f], want = row[f];
    let tol = f.startsWith("rank") || f === "n_npa_scored" ? 0 : 0.0015; // file is rounded to 3 decimals
    // a tie at the top-tier boundary can swap one NPA in or out: allow exactly one NPA of difference, and record it
    if (recomputed[j].boundaryTie && f.startsWith("flagged_share")) {
      const n = f.includes("large") ? nLarge : nLow;
      if (Math.abs(got - want) > tol && Math.abs(got - want) <= 1 / n + tol) {
        tieNotes.push(`${btKeys[j]} ${f}: computed ${+got.toFixed(3)} vs file ${want}; one NPA differs because two NPAs tie at the 45th place`);
        continue;
      }
    }
    if (Math.abs(got - want) > tol) btMismatch.push(`${btKeys[j]} ${f}: computed ${+got.toFixed(4)} vs file ${want}`);
  }
});
V.add("Backtest: every recipe/model/decoy metric recomputed from raw data matches app_recipe_backtest.json", btMismatch.length === 0,
  btMismatch.length ? btMismatch.join("; ") : `${btKeys.length} scores x ${FIELDS.length} fields`);
for (const t of tieNotes) V.add("Backtest tie note (not an error)", true, t);
{
  const actual = BT.rows.find((r) => r.kind === "actual");
  const flaggedA = [...topRel];
  V.close("Backtest answer key: share of large-pop NPAs in actual top tier", flaggedA.filter((i) => popT[i] === "large").length / nLarge, actual.flagged_share_of_large_pop_npas);
  V.eq("Backtest answer key: Sugar Creek West (138) actual reliable rank", rankDesc(reliable25, "min")[POS.get(138)], actual.rank_sugar_creek_west_138);
  V.eq("Backtest answer key: Myers Park (392) actual reliable rank", rankDesc(reliable25, "min")[POS.get(392)], actual.rank_myers_park_392);
  V.eq("Backtest: Sugar Creek West actual violent rank", rankDesc(sv25, "min")[POS.get(138)], BT.violent_rank_sugar_138);
  V.eq("Backtest: Myers Park actual violent rank", rankDesc(sv25, "min")[POS.get(392)], BT.violent_rank_myers_392);
  V.eq("Decoy: NPAs scored", decoyRows.length, 413);
}

// ================= violent model (offline evaluation files) =================
const vm = (f) => readCSV(`d3_modeling/results/violent/${f}`).map((r) => ({
  model: r.model, year: r.target_year ? Number(r.target_year) : undefined, mae: num(r.mae_rate), dev: num(r.poisson_dev), spearman: num(r.spearman_vs_actual), top10: num(r.top10_hit),
}));
const violent = {
  cv: vm("metrics_cv.csv"), test2025: vm("metrics_test2025.csv"), folds: vm("metrics_cv_by_fold.csv"),
  tier_flags: readCSV("d3_modeling/results/violent/tier_flags_by_group_test2025.csv").map((r) => ({ ...r, flag_rate: num(r.flag_rate) })),
  cases: readJSON("d3_modeling/results/violent/case_npas_2025.json"),
  selected: readJSON("d3_modeling/results/violent/selected_model.json"),
  predictions_2025: Object.fromEntries(IDS.map((id) => {
    const r = vpred.get(id);
    return [id, { m2: +num(r["M2 Poisson GLM (violent)"]).toFixed(3), b0: +num(r["B0 Naive raw count"]).toFixed(3) }];
  })),
};
{
  // the M2 2025 test hit rate in the violent note equals the backtest row
  const m2 = violent.test2025.find((r) => r.model.startsWith("M2"));
  V.close("Violent M2 2025 top-10% hit: metrics_test2025 vs backtest", m2.top10, BT.rows.find((r) => r.recipe.startsWith("Our violent")).top10_hit_violent);
  const vRank = rankDesc(IDS.map((id) => num(vpred.get(id)["M2 Poisson GLM (violent)"])), "first");
  V.eq("Violent M2 predicted rank, Sugar Creek West", vRank[POS.get(138)], violent.cases.ranks_2025["M2 Poisson GLM (violent)"].sugar_creek_west_138);
  V.eq("Violent M2 predicted rank, Myers Park", vRank[POS.get(392)], violent.cases.ranks_2025["M2 Poisson GLM (violent)"].myers_park_392);
}

// ================= write =================
const apps = readJSON("app_comparison/crime_apps.json");
const out = {
  meta: { n_npa: N, top_tier: K, score_year: BT.score_year, target_year: BT.target_year, chance_top10_hit: BT.chance_top10_hit },
  lottery: {
    dims: DIMS,
    recipes: recipeRows.map((r) => ({ ...r, spearman: +r.spearman.toFixed(4), top10: +r.top10.toFixed(4) })),
    npa_order: IDS,
    ranks: R,
    per_npa: perNpa.map((p) => ({ ...p, influence_points: +p.influence_points.toFixed(1) })),
    summary: readJSON("d3_modeling/results/lottery_summary.json"),
  },
  backtest: { ...BT, keys: btKeys },
  decoy: decoyRows.map((r) => ({ npa: Number(r.npa), n: Number(r.n_reports_2025), pred: num(r.pred_unsolved_pct), actual: num(r.actual_unsolved_pct), reliable_rate: POS.has(Number(r.npa)) ? +reliable25[POS.get(Number(r.npa))].toFixed(3) : null })),
  apps,
  violent,
  serious_violent_counts: Object.fromEntries(IDS.map((id, i) => [id, YEARS.map((y) => sv.get(y)[i])])),
};
fs.writeFileSync(path.join(OUT, "research.json"), JSON.stringify(out));
fs.writeFileSync(path.join(OUT, "verification.json"), JSON.stringify({ generated_utc: new Date().toISOString(), checks: V.checks }, null, 1));
console.log(`wrote src/data/research.json (${(fs.statSync(path.join(OUT, "research.json")).size / 1024).toFixed(0)} KB)`);
const failed = V.checks.filter((c) => !c.ok);
console.log(`${V.checks.length - failed.length}/${V.checks.length} checks passed`);
if (failed.length) process.exitCode = 1;
