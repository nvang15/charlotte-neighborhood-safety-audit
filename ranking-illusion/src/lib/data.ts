import npaJson from "@/data/npas.json";
import evalJson from "@/data/eval.json";

/** Counts per year are [reliable, property_other, violent_other, discretionary]. */
export type Counts4 = [number, number, number, number];

export type Npa = {
  npa: number;
  name: string | null;
  population: number;
  jobs: number;
  area_acres: number;
  median_income: number | null;
  pop_tercile: string | null;
  jobs_tercile: string | null;
  income_tercile: string | null;
  counts: Record<string, Counts4>;
  forecast: { rate: number; expected_count: number; percentile: number; out_of_range: string[] };
};

export const META = npaJson.meta;
export const NPAS = npaJson.npas as unknown as Npa[];
export const NPA_BY_ID = new Map(NPAS.map((n) => [n.npa, n]));
export const YEARS = META.years as number[];
export const LATEST_YEAR = 2025;
export const FORECAST_YEAR = META.forecast.target_year as number;

export const GROUP_LABELS = {
  reliable: "Reliably reported",
  property_other: "Other property",
  violent_other: "Other violent",
  discretionary: "Enforcement-driven",
} as const;

export const GROUP_HELP = {
  reliable: "Motor vehicle theft, burglary / B&E, robbery: crimes victims almost always report.",
  property_other: "Larceny, vandalism, fraud and other property offenses.",
  violent_other: "Assaults and other violent offenses (reporting rates vary widely).",
  discretionary: "Drugs, weapons, trespass, DUI and similar: driven by police activity, not victim reports.",
} as const;

export function label(n: Pick<Npa, "npa" | "name">, short = false) {
  if (n.name) return short ? n.name : `${n.name} · NPA ${n.npa}`;
  return `NPA ${n.npa}`;
}

export type Method = "raw" | "rate" | "forecast";
export type Scope = "reliable" | "all";

export const METHODS: Record<Method, { label: string; short: string; unit: string; when: string; kind: "historical" | "forecast" }> = {
  raw: { label: "Raw reported count", short: "Raw count", unit: "reports", when: `${LATEST_YEAR}`, kind: "historical" },
  rate: { label: "Rate per 1,000 residents", short: "Per resident", unit: "per 1,000 residents", when: `${LATEST_YEAR}`, kind: "historical" },
  forecast: { label: "Model forecast", short: "ML forecast", unit: "per 1,000 residents (predicted)", when: `${FORECAST_YEAR}`, kind: "forecast" },
};

export const total = (c: Counts4) => c[0] + c[1] + c[2] + c[3];
export const countFor = (n: Npa, year: number, scope: Scope) => {
  const c = n.counts[String(year)];
  return scope === "reliable" ? c[0] : total(c);
};
export const rateFor = (n: Npa, year: number, scope: Scope) => (countFor(n, year, scope) / n.population) * 1000;

export function valueFor(n: Npa, method: Method, scope: Scope) {
  if (method === "raw") return countFor(n, LATEST_YEAR, scope);
  if (method === "rate") return rateFor(n, LATEST_YEAR, scope);
  return n.forecast.rate; // reliable-only by construction
}

export type Ranked = { npa: Npa; value: number; rank: number };

const rankCache = new Map<string, Ranked[]>();
/** Rank 1 = most reported crime under the method. Ties broken by NPA id. */
export function ranking(method: Method, scope: Scope): Ranked[] {
  const s: Scope = method === "forecast" ? "reliable" : scope;
  const key = `${method}:${s}`;
  const hit = rankCache.get(key);
  if (hit) return hit;
  const r = NPAS.map((npa) => ({ npa, value: valueFor(npa, method, s), rank: 0 }))
    .sort((a, b) => b.value - a.value || a.npa.npa - b.npa.npa)
    .map((x, i) => ({ ...x, rank: i + 1 }));
  rankCache.set(key, r);
  return r;
}

export function rankOf(id: number, method: Method, scope: Scope) {
  return ranking(method, scope).find((r) => r.npa.npa === id)!.rank;
}

export const N = NPAS.length;
export const TOP_TIER = Math.round(N * 0.1); // 45, the D3 "top-10%" tier

// ---------- evaluation
export type Metric = {
  model: string; mae: number; dev: number; spearman: number; top10: number;
  spearman_vs_naive: number; top10_changed_vs_naive: number; year?: number;
};
export const EVAL = evalJson as unknown as {
  cv: Metric[];
  test2025: Metric[];
  folds: Metric[];
  by_group_cv: { group: string; level: string; model: string; n: number; mae: number; bias: number }[];
  tier_flags_cv: { model: string; group: string; level: string; n: string; flagged: string; actually_top: string; flag_rate: string; actual_rate: string }[];
  predictions_2025: { npa: number; actual: number; b0: number; m2: number; pop_tercile: string }[];
  selected: { selected: string; rule: string };
};
export const B0 = "B0 Naive raw count";
export const M2 = "M2 Poisson GLM";

// ---------- formatting
export const fmt = (v: number, d = 0) =>
  v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtValue = (v: number, method: Method) => (method === "raw" ? fmt(v) : fmt(v, 1));
export const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

/** Raw API inputs for the D4 /predict endpoint, auto-populated from the NPA's latest observed year. */
export function modelInputs(n: Npa) {
  const c = n.counts[String(LATEST_YEAR)];
  return {
    reliable: c[0],
    property_other: c[1],
    violent_other: c[2],
    discretionary: c[3],
    population: n.population,
    jobs: n.jobs,
    area_acres: n.area_acres,
    reliable_prev: n.counts[String(LATEST_YEAR - 1)][0],
  };
}
export type ModelInputs = ReturnType<typeof modelInputs>;

// ---------- story helpers
const rankMapCache = new Map<string, Map<number, number>>();
export function rankMap(method: Method, scope: Scope = "reliable") {
  const key = `${method}:${method === "forecast" ? "reliable" : scope}`;
  let m = rankMapCache.get(key);
  if (!m) {
    m = new Map(ranking(method, scope).map((r) => [r.npa.npa, r.rank]));
    rankMapCache.set(key, m);
  }
  return m;
}

/** Top-10% tier under a method (reliably reported crime). */
export const tierSet = (method: Method) => new Set(ranking(method, "reliable").slice(0, TOP_TIER).map((r) => r.npa.npa));
export const tierChanges = (from: Method, to: Method) => {
  const a = tierSet(from), b = tierSet(to);
  return [...b].filter((id) => !a.has(id)).length;
};

/**
 * Challenge pairs: in each pair, A has MORE reliably reported crimes than B in 2025,
 * but B has the higher rate per resident. Chosen from the real data so the reveal is honest.
 */
export const CHALLENGE_PAIRS: [number, number][] = [
  [3, 138],
  [371, 141],
  [234, 366],
];

export const rate25 = (n: Npa) => (n.counts[String(LATEST_YEAR)][0] / n.population) * 1000;
export const count25 = (n: Npa) => n.counts[String(LATEST_YEAR)][0];

// ---------- research (Label Lottery, app comparison, backtest, decoy, violent model)
// Generated and verified by scripts/build-research.mjs from the team's result files.
import researchJson from "@/data/research.json";
import verificationJson from "@/data/verification.json";

export type LotteryRecipe = {
  id: string; denominator: string; offenses: string; unfounded: string; window: string; smoothing: string; spearman: number; top10: number;
};
export type BacktestRow = {
  recipe: string; kind: "app" | "ours" | "decoy" | "actual"; n_npa_scored: number;
  spearman_reliable: number | null; top10_hit_reliable: number | null; spearman_violent: number | null; top10_hit_violent: number | null;
  flagged_share_of_large_pop_npas: number; flagged_share_of_low_income_npas: number; rank_sugar_creek_west_138: number; rank_myers_park_392: number;
};
export type ScoringApp = {
  name: string; output: string; denominator: string; offenses: string; geography: string; peer_group: string;
  fills_gaps_with_model: boolean | null; validation_claim: string; disclaimer: string; closest_our_recipe: string; verified_from: string;
};
export type VMetric = { model: string; year?: number; mae: number; dev: number; spearman: number; top10: number };

export const RESEARCH = researchJson as unknown as {
  meta: { n_npa: number; top_tier: number; score_year: number; target_year: number; chance_top10_hit: number };
  lottery: {
    dims: Record<"denominator" | "offenses" | "unfounded" | "window" | "smoothing", string[]>;
    recipes: LotteryRecipe[];
    npa_order: number[];
    ranks: number[][];
    per_npa: { npa: number; p: number; best: number; median: number; worst: number; ever: boolean; always: boolean; influence: string; influence_points: number }[];
    summary: { n_npa: number; n_recipes: number; tier_size: number; ever_worst10: number; always_worst10: number; flip_flop: number; median_rank_range: number };
  };
  backtest: { score_year: number; target_year: number; top_tier_size: number; chance_top10_hit: number; violent_rank_sugar_138: number; violent_rank_myers_392: number; rows: BacktestRow[]; keys: string[] };
  decoy: { npa: number; n: number; pred: number; actual: number; reliable_rate: number | null }[];
  apps: {
    as_of: string; note: string;
    scoring_apps: ScoringApp[];
    feed_apps: { name: string; source: string; implicit_recipe: string; known_issue: string }[];
    opted_out: { name: string; year: number; reason: string }[];
  };
  violent: {
    cv: VMetric[]; test2025: VMetric[]; folds: VMetric[];
    tier_flags: { model: string; group: string; level: string; flag_rate: number }[];
    cases: { ranks_2025: Record<string, { sugar_creek_west_138: number; myers_park_392: number }>; rates_per_1000: Record<string, { sugar_creek_west_138: number; myers_park_392: number }> };
    selected: { selected: string; rule: string };
    predictions_2025: Record<string, { m2: number; b0: number }>;
  };
  serious_violent_counts: Record<string, number[]>;
};
export const VERIFICATION = verificationJson as { generated_utc: string; checks: { name: string; ok: boolean; detail?: string }[] };

/** Offense definitions, exactly as the research defines them. Robbery belongs to both. */
export const OUTCOMES = {
  reliable: {
    short: "Vehicle theft, burglary & robbery",
    name: "Reliably reported crime",
    list: "motor vehicle theft, burglary / breaking and entering, robbery",
    why: "Crimes victims almost always report. This is what our main model and the live prediction service predict.",
  },
  violent: {
    short: "Serious violent crime",
    name: "Serious violent crime",
    list: "murder, forcible rape, robbery, aggravated assault (FBI definition; justifiable homicide, negligent manslaughter and statutory rape excluded)",
    why: "Evaluated offline with a separate violent-crime model. Not available in the live prediction service.",
  },
} as const;
export type Outcome = keyof typeof OUTCOMES;

export const svCount = (id: number, year: number) => RESEARCH.serious_violent_counts[String(id)][YEARS.indexOf(year)];
export const svRate = (n: Npa, year: number) => (svCount(n.npa, year) / n.population) * 1000;

export const lotteryFor = (id: number) => RESEARCH.lottery.per_npa.find((p) => p.npa === id)!;

/** 2025 serious-violent rank (1 = highest rate; ties share the lowest rank, as in the backtest). */
let svRankCache: Map<number, number> | null = null;
export function svRank(id: number) {
  if (!svRankCache) {
    const vals = NPAS.map((n) => ({ id: n.npa, v: svRate(n, LATEST_YEAR) })).sort((a, b) => b.v - a.v);
    svRankCache = new Map();
    vals.forEach((x, i) => svRankCache!.set(x.id, i > 0 && vals[i - 1].v === x.v ? svRankCache!.get(vals[i - 1].id)! : i + 1));
  }
  return svRankCache.get(id)!;
}
