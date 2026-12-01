"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Check, FlaskConical, Minus, X } from "lucide-react";
import { N, NPA_BY_ID, OUTCOMES, RESEARCH, fmt, label, type BacktestRow, type Outcome } from "@/lib/data";
import { cn } from "@/lib/utils";
import { ChapterOpener } from "./chrome";
import { KindTag, Segmented } from "./primitives";

const BT = RESEARCH.backtest;
const APPS = RESEARCH.apps;
const K = BT.top_tier_size;
const KIND_COLOR = { app: "#8E8E84", ours: "#2D7A4F", decoy: "#A8841C", actual: "#171717" } as const;
const row = (key: string) => BT.rows[BT.keys.indexOf(key)];
const DECOY_PTS = RESEARCH.decoy.filter((d) => d.reliable_rate != null);

/** Data sources as summarised in app_comparison/crime_app_comparison.md (section 1 and sources). */
const DATA_SOURCE: Record<string, string> = {
  NeighborhoodScout: "Agency-level crime data, estimated down to neighborhoods with “80 proprietary formulas”",
  CrimeGrade: "Not stated in our notes; a model fills reporting gaps using demographic, geographic and historical patterns",
  AreaVibes: "Not stated in our notes",
  Niche: "FBI crime data, CDC health data and resident surveys",
  SafeWise: "FBI crime data; cities with incomplete reports are dropped",
};

/** How each app-style recipe was rebuilt for the backtest (app_comparison/backtest_app_recipes.py). */
const RECON: Record<string, { key: string; how: string; caveat?: string }> = {
  NeighborhoodScout: { key: "NeighborhoodScout", how: "All criminal reports in 2024, per 1,000 residents, for each of Charlotte's 453 neighborhood areas." },
  CrimeGrade: { key: "CrimeGrade", how: "2024 reports weighted by the estimated cost of each crime, per 1,000 residents.", caveat: "CrimeGrade doesn't publish its weights. We used published cost-of-crime estimates (McCollister, French & Fang, 2010) as a stand-in." },
  AreaVibes: { key: "AreaVibes", how: "65% serious violent rate + 35% property rate, each compared with the citywide average, 2024.", caveat: "The real AreaVibes score is city-level, so every Charlotte neighborhood gets the same grade. We applied its weighting to each neighborhood." },
};

export function Apps() {
  return (
    <section id="ch-apps" className="relative bg-[#FBFBF7] text-ink">
      <ChapterOpener n="06" kicker="How the apps score you" title={<>The same choices,<br /><em className="italic text-forest">made behind closed doors.</em></>}>
        Popular crime apps and rating sites make the same kinds of choices as our lottery: what to count, what to divide
        by, how big an area is, and what to compare it with. Here is what each one says publicly, and what happened when we
        rebuilt their recipes and tested them on Charlotte.
      </ChapterOpener>
      <RecipeCards />
      <FeedApps />
      <Backtest />
      <Decoy />
      <Violent />
    </section>
  );
}

// ---------------------------------------------------------------- 1. recipe cards
function RecipeCards() {
  const [name, setName] = useState(APPS.scoring_apps[0].name);
  const app = APPS.scoring_apps.find((a) => a.name === name)!;
  const recon = RECON[name];
  const r = recon ? row(recon.key) : null;
  const yesNo = (v: boolean | null) => (v === true ? "Yes" : v === false ? "No" : "Not stated");
  const tested = app.validation_claim === "none" || app.validation_claim === "none found" ? "No published test" : app.validation_claim;
  const rows: [string, string][] = [
    ["What you see", app.output],
    ["Crimes counted & weights", app.offenses],
    ["Divided by", app.denominator],
    ["Area size", app.geography],
    ["Compared against", app.peer_group],
    ["Data source", DATA_SOURCE[name] ?? "Not stated in our notes"],
    ["Fills gaps with a model?", yesNo(app.fills_gaps_with_model)],
    ["Tested for accuracy?", tested],
    ["Limitations it discloses", app.disclaimer],
  ];

  return (
    <div className="wrap px-5 pb-24 sm:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-forest">Five scoring apps, five recipes</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {APPS.scoring_apps.map((a) => (
          <button
            key={a.name} onClick={() => setName(a.name)}
            className={cn("rounded-full px-5 py-2 text-sm font-semibold transition", a.name === name ? "bg-ink text-white" : "bg-ink/5 text-ink-2 hover:bg-ink/10")}
          >
            {a.name}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={name} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35 }}
          className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[1.3fr_1fr] [&>*]:min-w-0">
          {/* what the company says */}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-ink px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">What the company says</span>
              <span className="text-xs text-ink-3/55">Public description only · formula proprietary · checked {APPS.as_of}</span>
            </div>
            <p className="font-display mt-5 text-6xl">{name}</p>
            <dl className="mt-6 divide-y divide-ink-2/10 border-y border-ink-2/10">
              {rows.map(([k, v]) => (
                <div key={k} className="grid gap-1 py-3 sm:grid-cols-[13rem_1fr] sm:gap-6">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-3/55">{k}</dt>
                  <dd className="font-serif-body text-lg leading-snug text-ink-2">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-ink-3/55">Verified from: {app.verified_from}.{app.verified_from.includes("blocked") || app.verified_from.includes("excerpt") ? " The team flagged this row to re-check in a browser before presenting." : ""}</p>
          </div>

          {/* our reconstruction */}
          <div className="rounded-[2rem] bg-[#F4F4EE] p-7 sm:p-9">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#4B3C93] ring-1 ring-lavender/40">
              <FlaskConical className="size-3.5" /> Our reconstruction · approximate
            </span>
            {recon && r ? (
              <>
                <p className="font-serif-body mt-5 text-xl leading-relaxed">{recon.how}</p>
                {recon.caveat && <p className="mt-3 text-sm leading-relaxed text-ink-3/70">{recon.caveat}</p>}
                <p className="mt-8 text-xs font-semibold uppercase tracking-wide text-ink-3/55">When we tested it on 2025</p>
                <div className="mt-3 grid grid-cols-2 gap-6">
                  {(["reliable", "violent"] as Outcome[]).map((o) => (
                    <div key={o}>
                      <p className="tabular font-display text-6xl leading-none">{Math.round((o === "reliable" ? r.top10_hit_reliable! : r.top10_hit_violent!) * K)}<span className="text-2xl text-ink-3/50"> / {K}</span></p>
                      <p className="mt-2 text-sm text-ink-3/70">of the {K} areas with the most {o === "reliable" ? "vehicle theft, burglary & robbery" : "serious violent crime"} found</p>
                    </div>
                  ))}
                </div>
                <p className="mt-6 text-xs leading-relaxed text-ink-3/55">
                  This tests the recipe, not the real app. We never saw {name}&apos;s actual Charlotte scores.
                </p>
              </>
            ) : (
              <p className="font-serif-body mt-5 text-xl leading-relaxed text-ink-2/80">
                {name === "Niche"
                  ? "Not reconstructed. Niche doesn't state its denominator or comparison group, so there's no recipe to rebuild."
                  : "Not reconstructed in our backtest. SafeWise ranks whole cities, so every Charlotte neighborhood would get the same score."}
              </p>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------- 2. feeds and opt-outs
function FeedApps() {
  return (
    <div className="bg-ink py-24 text-white">
      <div className="wrap px-5 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-lime">No score at all</p>
        <p className="font-display mt-4 max-w-3xl text-4xl leading-tight sm:text-5xl">Feed apps don&apos;t grade neighborhoods. They show pins, and pins are a raw count.</p>
        <div className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-2">
          {APPS.feed_apps.map((a, i) => (
            <motion.div key={a.name} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 2) * 0.1 }} className="border-t border-white/15 pt-5">
              <p className="font-display text-3xl">{a.name}</p>
              <p className="mt-2 text-sm text-mist/60">Source: {a.source}</p>
              <p className="font-serif-body mt-3 text-lg leading-snug text-mist/85">{a.known_issue.charAt(0).toUpperCase() + a.known_issue.slice(1)}.</p>
              <p className="mt-2 text-xs uppercase tracking-wide text-lime">Recipe in effect: {a.implicit_recipe}</p>
            </motion.div>
          ))}
        </div>
        <div className="mt-20 grid gap-10 border-t border-white/15 pt-10 md:grid-cols-[1fr_1.4fr]">
          <p className="font-display text-4xl leading-tight">Some companies stopped showing crime data.</p>
          <div className="font-serif-body space-y-4 text-lg leading-relaxed text-mist/85">
            {APPS.opted_out.map((o) => (
              <p key={o.name}><b className="text-white">{o.name}</b> removed crime data from listings in {o.year}: {o.reason}.</p>
            ))}
            <p>
              The FBI&apos;s own guidance on its crime statistics &ldquo;strongly discourages&rdquo; ranking places by crime counts alone, because rankings
              ignore population, economic conditions and local reporting practices.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 3. backtest
type Metric = "hit" | "spearman" | "large";
function Backtest() {
  const [outcome, setOutcome] = useState<Outcome>("reliable");
  const [metric, setMetric] = useState<Metric>("hit");
  const rows = BT.rows.filter((r) => r.kind !== "actual");
  const actual = BT.rows.find((r) => r.kind === "actual")!;
  const val = (r: BacktestRow) =>
    metric === "hit" ? (outcome === "reliable" ? r.top10_hit_reliable! : r.top10_hit_violent!)
      : metric === "spearman" ? (outcome === "reliable" ? r.spearman_reliable! : r.spearman_violent!)
        : r.flagged_share_of_large_pop_npas;
  const max = metric === "large" ? 0.25 : 1;
  const fmtV = (v: number) => (metric === "spearman" ? fmt(v, 2) : `${Math.round(v * 100)}%`);
  const ref = metric === "hit" ? { v: BT.chance_top10_hit, l: "random guess (10%)" } : metric === "large" ? { v: actual.flagged_share_of_large_pop_npas, l: `actually in the top tier (${Math.round(actual.flagged_share_of_large_pop_npas * 100)}%)` } : { v: 0, l: "no relationship (0)" };

  return (
    <div className="wrap-wide px-5 py-28 sm:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-forest">The backtest</p>
      <p className="font-display mt-4 max-w-4xl text-4xl leading-tight sm:text-6xl">We gave every recipe the same exam.</p>
      <p className="font-serif-body mt-6 max-w-3xl text-xl leading-relaxed text-ink-2/80">
        Each score was built from {BT.score_year} reports, before anyone knew what {BT.target_year} would bring. Then we checked which
        neighborhoods it flagged against what police actually recorded in {BT.target_year}. A random guess would find about 1 in 10.
      </p>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <Segmented value={outcome} onChange={setOutcome} options={[{ value: "reliable", label: OUTCOMES.reliable.short }, { value: "violent", label: OUTCOMES.violent.short }]} />
        <Segmented size="sm" value={metric} onChange={setMetric} options={[
          { value: "hit", label: `Found the top ${K}` },
          { value: "spearman", label: "Rank agreement" },
          { value: "large", label: "Big neighborhoods flagged" },
        ]} />
      </div>
      <p className="mt-3 text-sm text-ink-3/60">
        {metric === "large"
          ? `Share of the largest third of neighborhoods (by residents) that each score puts in its top ${K}. Doesn't depend on the outcome.`
          : `${OUTCOMES[outcome].name}: ${OUTCOMES[outcome].list}.`}
      </p>

      <div className="relative mt-10 space-y-4">
        {rows.map((r) => {
          const v = val(r);
          return (
            <div key={r.recipe} className="group grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,22rem)_1fr] sm:items-center sm:gap-8">
              <p className={cn("text-[15px] leading-snug", r.kind === "app" ? "text-ink-3/75" : "font-semibold text-ink")}>
                {r.recipe.replace(" (evaluate_violent.py)", "")}
                {r.kind === "decoy" && <span className="block text-xs font-normal text-ink-3/55">scored on {r.n_npa_scored} neighborhoods, using its {BT.target_year} predictions</span>}
              </p>
              <div className="relative h-11 rounded-[4px] bg-ink/[0.05] transition group-hover:bg-ink/[0.09]">
                <motion.div
                  className="h-full rounded-[4px]" style={{ background: KIND_COLOR[r.kind], backgroundImage: r.kind === "decoy" ? "repeating-linear-gradient(135deg, rgba(255,255,255,.35) 0 3px, transparent 3px 7px)" : undefined }}
                  initial={false} animate={{ width: `${(Math.max(v, 0) / max) * 100}%` }} transition={{ type: "spring", stiffness: 90, damping: 20 }}
                />
                <span className="tabular absolute inset-y-0 flex items-center pl-3 text-base font-semibold text-ink" style={{ left: `${(Math.max(v, 0) / max) * 100}%` }}>
                  {fmtV(v)}
                </span>
              </div>
            </div>
          );
        })}
        <div className="pointer-events-none absolute inset-y-0 hidden sm:block" style={{ left: `calc(22rem + 2rem + (100% - 22rem - 2rem) * ${ref.v / max})` }}>
          <div className="h-full border-l-2 border-dashed border-ink/40" />
          <span className="absolute -top-6 -translate-x-1/2 whitespace-nowrap text-[11px] text-ink-3/60">{ref.l}</span>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-5 text-xs text-ink-3/65">
        <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: KIND_COLOR.app }} />App-style recipe (our reconstruction)</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: KIND_COLOR.ours }} />Our models</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: KIND_COLOR.decoy }} />Decoy</span>
      </div>

      <div className="font-serif-body mt-14 grid gap-10 text-lg leading-relaxed text-ink-2/85 md:grid-cols-3">
        <p><b className="text-ink">Dividing by residents does most of the work.</b> Every per-resident recipe beat the raw pin count at finding the neighborhoods with the most serious violent crime the next year.</p>
        <p><b className="text-ink">Raw counts over-flag big places.</b> The pin map put {Math.round(row("Pin map").flagged_share_of_large_pop_npas * 100)}% of large neighborhoods in its top tier; only {Math.round(actual.flagged_share_of_large_pop_npas * 100)}% actually belonged there.</p>
        <p><b className="text-ink">Each model is best at what it was built for.</b> Our main model led on vehicle theft, burglary and robbery. On serious violent crime, the AreaVibes-style weighting beat it, which is why we built a violent-crime model.</p>
      </div>
      <p className="mt-6 text-xs text-ink-3/55">
        Source: <code>app_comparison/results/app_recipe_backtest.json</code>, reproduced from raw data for this page. Two neighborhoods tie at the 45th place on
        raw counts, so the pin map&apos;s big-neighborhood share is {Math.round(row("Pin map").flagged_share_of_large_pop_npas * 1000) / 10}% or 20.5% depending on which one is counted. One city, one test year.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- 4. decoy
function Decoy() {
  const dec = row("Decoy");
  const actual = BT.rows.find((r) => r.kind === "actual")!;
  const cases = [
    { id: 138, act: actual.rank_sugar_creek_west_138, dec: dec.rank_sugar_creek_west_138 },
    { id: 392, act: actual.rank_myers_park_392, dec: dec.rank_myers_park_392 },
  ];
  const pts = DECOY_PTS;
  const S = 340, P = 36, MAXR = 80;
  const sx = (v: number) => P + (Math.min(v, MAXR) / MAXR) * (S - P - 8);
  const sy = (v: number) => S - P - (v / 100) * (S - P - 8);

  return (
    <div className="bg-ink py-28 text-white">
      <div className="wrap-wide px-5 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#D9B65A]">The decoy</p>
        <p className="font-display mt-4 max-w-4xl text-5xl leading-[1.02] sm:text-7xl">A model can be accurate <em className="italic text-[#D9B65A]">and still answer the wrong question.</em></p>
        <div className="font-serif-body mt-8 max-w-3xl space-y-5 text-xl leading-relaxed text-mist/85">
          <p>
            We also tested a machine-learning model from another class project. It predicts whether a police report will go
            <i> unsolved</i>, and by its authors&apos; numbers it is good at that: 80.3% accuracy, AUC 0.858. Turn it into a
            neighborhood score (the share of reports it expects to stay unsolved) and it looks like a sophisticated safety rating.
          </p>
          <p>
            It isn&apos;t. Its rank agreement with actual reported crime was <b className="text-white">{fmt(dec.spearman_reliable!, 2)}</b> for vehicle theft,
            burglary and robbery, and <b className="text-white">{fmt(dec.spearman_violent!, 2)}</b> for serious violent crime, slightly backwards. The statistics were honest. The question was swapped.
          </p>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-14 lg:grid-cols-2 [&>*]:min-w-0">
          <div className="space-y-12">
            {cases.map((c, ci) => (
              <div key={c.id}>
                <p className="font-display text-3xl">{label(NPA_BY_ID.get(c.id)!, true)}</p>
                <div className="relative mt-10 mb-8 h-1.5 rounded-full bg-white/10">
                  {ci === 1 && <span className="absolute top-12 left-0 text-[10px] text-mist/40">#1 most reported</span>}
                  {ci === 1 && <span className="absolute top-12 right-0 text-[10px] text-mist/40">#{N}</span>}
                  {[{ r: c.act, col: "#ffffff", l: `Actual ${BT.target_year}: #${c.act}` }, { r: c.dec, col: "#D9B65A", l: `Decoy: #${c.dec}` }].map((m, k) => (
                    <motion.div
                      key={k} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                      initial={{ left: "0%" }} whileInView={{ left: `${(m.r / N) * 100}%` }} viewport={{ once: true }} transition={{ duration: 1.4, delay: k * 0.3, ease: [0.6, 0, 0.2, 1] }}
                    >
                      <span className="block size-4 rounded-full ring-4 ring-ink" style={{ background: m.col }} />
                      <span className={cn("tabular absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-xs", k === 0 ? "top-6 text-white" : "-top-7 font-semibold text-[#D9B65A]")}>{m.l}</span>
                    </motion.div>
                  ))}
                </div>
              </div>
            ))}
            <p className="pt-6 text-xs text-mist/50">Ranks for vehicle theft, burglary and robbery per 1,000 residents. #1 = most reported. Not a statement about safety.</p>
          </div>
          <div>
            <svg viewBox={`0 0 ${S} ${S}`} className="mx-auto w-full max-w-2xl" role="img" aria-label="Decoy score versus actual reported crime rate">
              {[0, 20, 40, 60, 80].map((t) => (
                <g key={t}><line x1={sx(t)} x2={sx(t)} y1={sy(0)} y2={sy(100)} stroke="white" strokeOpacity={0.06} /><text x={sx(t)} y={S - P + 16} fontSize={10} textAnchor="middle" fill="#A3A39A">{t}</text></g>
              ))}
              {[0, 25, 50, 75, 100].map((t) => (
                <g key={t}><line y1={sy(t)} y2={sy(t)} x1={sx(0)} x2={sx(MAXR)} stroke="white" strokeOpacity={0.06} /><text x={P - 6} y={sy(t) + 3} fontSize={10} textAnchor="end" fill="#A3A39A">{t}%</text></g>
              ))}
              {pts.map((d) => (
                <motion.circle key={d.npa} cx={sx(d.reliable_rate!)} cy={sy(d.pred)} r={2.8} fill="#D9B65A" fillOpacity={0.6}
                  initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: (d.npa % 50) * 0.015 }} />
              ))}
              <text x={(S + P) / 2} y={S - 4} textAnchor="middle" fontSize={10} fill="#ECECE3">Actual {BT.target_year} vehicle theft, burglary & robbery per 1,000 residents</text>
              <text transform={`translate(10 ${(S - P) / 2}) rotate(-90)`} textAnchor="middle" fontSize={10} fill="#ECECE3">Decoy: % of reports predicted unsolved</text>
            </svg>
            <p className="mt-3 text-center text-[11px] text-mist/50">
              One dot per neighborhood ({pts.length} scored). If the decoy measured crime, the dots would rise to the right. Rates capped at {MAXR} for readability.
            </p>
          </div>
        </div>
        <p className="mt-12 text-xs text-mist/45">
          The decoy&apos;s accuracy and AUC come from its authors (a separate repository, <code>crime-final-project</code>); we could not re-run that model here.
          Its neighborhood scores are in <code>app_comparison/decoy_npa_scores_2025.csv</code>. It is scored on its {BT.target_year} predictions, the same year as the outcome, which favors it.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 5. violent model
function Violent() {
  const v = RESEARCH.violent;
  const names = { B0: "B0 Naive raw count", A1: "A1 AreaVibes-style recipe", M2: "M2 Poisson GLM (violent)" };
  const folds = [2021, 2022, 2023, 2024];
  const f = (m: string, y: number) => v.folds.find((x) => x.model === m && x.year === y)!.top10;
  const t = (m: string) => v.test2025.find((x) => x.model === m)!;
  const flag = (m: string, g: string, l: string) => v.tier_flags.find((x) => x.model === m && x.group === g && x.level === l)!.flag_rate;
  const d3 = row("Our model"), av = row("AreaVibes"), vm = row("Violent model");
  const matrix = [
    { l: "Our main model (vehicle theft, burglary & robbery)", r: d3, c: "#2D7A4F" },
    { l: "AreaVibes-style recipe (reconstruction)", r: av, c: "#8E8E84" },
    { l: "Our violent-crime model", r: vm, c: "#2B2B28" },
  ];
  const COLORS = { [names.B0]: "#A8841C", [names.A1]: "#8E8E84", [names.M2]: "#2B2B28" };

  return (
    <div className="wrap-wide px-5 py-28 sm:px-8">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-forest">Two outcomes, two models</p>
        <KindTag kind="whatif" className="normal-case">Offline evaluation · not in the live prediction service</KindTag>
      </div>
      <p className="font-display mt-4 max-w-4xl text-4xl leading-tight sm:text-6xl">One grade can&apos;t describe two different kinds of crime.</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {(["reliable", "violent"] as Outcome[]).map((o) => (
          <div key={o} className="border-l-4 pl-5" style={{ borderColor: o === "reliable" ? "#2D7A4F" : "#2B2B28" }}>
            <p className="font-semibold">{OUTCOMES[o].name}</p>
            <p className="font-serif-body mt-1 text-lg text-ink-2/80">{OUTCOMES[o].list}.</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-ink-3/60">Robbery appears in both definitions: it is both reliably reported and violent.</p>

      {/* matrix */}
      <div className="mt-14 overflow-x-auto">
        <div className="min-w-[560px]">
          <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-4 border-b border-ink-2/15 pb-3 text-xs font-semibold uppercase tracking-wide text-ink-3/55">
            <span>Score</span><span>Found top {K}: theft, burglary & robbery</span><span>Found top {K}: serious violent</span>
          </div>
          {matrix.map((m) => (
            <div key={m.l} className="grid grid-cols-[1.4fr_1fr_1fr] items-center gap-4 border-b border-ink-2/10 py-5">
              <span className="flex items-center gap-3 font-medium"><span className="size-3 shrink-0 rounded-full" style={{ background: m.c }} />{m.l}</span>
              {[m.r.top10_hit_reliable!, m.r.top10_hit_violent!].map((x, k) => {
                const best = Math.max(...matrix.map((q) => (k === 0 ? q.r.top10_hit_reliable! : q.r.top10_hit_violent!)));
                return (
                  <span key={k} className="flex items-center gap-3">
                    <span className={cn("tabular font-display text-4xl", x === best ? "text-ink" : "text-ink-3/45")}>{Math.round(x * 100)}%</span>
                    {x === best && <span className="rounded-full bg-paper-2 px-2 py-0.5 text-[10px] font-semibold text-forest">best</span>}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 text-xs text-ink-3/55">Same backtest as above: scores built from {BT.score_year}, checked against {BT.target_year}.</p>

      {/* folds */}
      <div className="mt-20 grid grid-cols-1 gap-12 lg:grid-cols-[1fr_1.2fr] xl:gap-20 [&>*]:min-w-0">
        <div>
          <p className="font-display text-4xl leading-tight">The violent-crime model, tested the same fair way</p>
          <div className="font-serif-body mt-5 space-y-4 text-lg leading-relaxed text-ink-2/85">
            <p>
              Same validation as our main model: each practice year predicted using only earlier years, and the model chosen by its practice-round score
              ({v.selected.selected.replace(" (violent)", "")}). It found {Math.round(Math.min(...folds.map((y) => f(names.M2, y))) * 100)}–{Math.round(Math.max(...folds.map((y) => f(names.M2, y))) * 100)}% of the top tier each year,
              against {Math.round(Math.min(...folds.map((y) => f(names.A1, y))) * 100)}–{Math.round(Math.max(...folds.map((y) => f(names.A1, y))) * 100)}% for the AreaVibes-style recipe and{" "}
              {Math.round(Math.min(...folds.map((y) => f(names.B0, y))) * 100)}–{Math.round(Math.max(...folds.map((y) => f(names.B0, y))) * 100)}% for raw counts.
            </p>
            <p>
              The edge over the best app recipe is real but modest. In {BT.target_year}, three corrected methods tied at {Math.round(t(names.M2).top10 * 100)}%, and a simpler
              smoothed rate had the lowest average error. We don&apos;t claim our model is clearly the best, only that every corrected method beats the raw count by a wide margin.
            </p>
            <p className="text-base text-ink-3/70">
              Caveat: the {BT.target_year} violent outcomes had already been looked at in the backtest before this model was built. Nothing was tuned on them, but {BT.target_year} isn&apos;t a perfectly blind test here. The practice years are.
            </p>
            <p className="text-base text-ink-3/70">
              Fairness check ({BT.target_year}): it flagged {fmt(flag(names.M2, "income_tercile", "low") * 100, 1)}% of low-income neighborhoods, against {fmt(flag("actual", "income_tercile", "low") * 100, 1)}% actually in the top tier, a slight lean.
            </p>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-3/55">Share of the top {K} found, serious violent crime</p>
          <svg viewBox="0 0 600 300" className="mt-4 w-full" role="img" aria-label="Top-tier hit rate by year for three scores">
            {[0.25, 0.5, 0.75, 1].map((g) => (
              <g key={g}><line x1={40} x2={470} y1={260 - g * 230} y2={260 - g * 230} stroke="#E2E2DA" /><text x={34} y={264 - g * 230} fontSize={10} textAnchor="end" fill="#6B6B63">{g * 100}%</text></g>
            ))}
            {[...folds, 2025].map((y, i) => (
              <text key={y} x={70 + i * 95} y={282} fontSize={11} textAnchor="middle" fill={y === 2025 ? "#171717" : "#6B6B63"} fontWeight={y === 2025 ? 600 : 400}>{y === 2025 ? "2025 test" : y}</text>
            ))}
            <line x1={70 + 3.5 * 95} x2={70 + 3.5 * 95} y1={20} y2={265} stroke="#D3D3C9" strokeDasharray="3 4" />
            {[names.B0, names.A1, names.M2].map((m) => {
              const ys = [...folds.map((y) => f(m, y)), t(m).top10];
              return (
                <g key={m}>
                  <motion.polyline
                    fill="none" stroke={COLORS[m]} strokeWidth={2.2}
                    points={ys.map((v2, i) => `${70 + i * 95},${260 - v2 * 230}`).join(" ")}
                    initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.4 }}
                  />
                  {ys.map((v2, i) => <circle key={i} cx={70 + i * 95} cy={260 - v2 * 230} r={4} fill={COLORS[m]} stroke="#fff" strokeWidth={1.5} />)}
                  <text x={70 + 4 * 95 + 10} y={260 - ys[4] * 230 + 4 + (m === names.A1 ? 10 : m === names.M2 ? -6 : 0)} fontSize={11} fill="#171717">
                    {m === names.B0 ? "Raw count" : m === names.A1 ? "AreaVibes-style" : "Our violent model"}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="mt-2 text-xs text-ink-3/55">Source: <code>d3_modeling/results/violent/</code>. 2021–2024 are practice rounds; 2025 is the final test.</p>
          <div className="mt-8 rounded-2xl bg-[#F4F4EE] p-5 text-sm text-ink-2/80">
            <p className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#A8841C]" />
              This model has not been added to the deployed prediction service, so the live predictions in Chapter 07 cover vehicle theft, burglary and robbery only.
              Violent results on this page are precomputed from the offline evaluation.
            </p>
          </div>
        </div>
      </div>
      <Legend />
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-16 flex flex-wrap items-center gap-6 border-t border-ink-2/10 pt-6 text-xs text-ink-3/60">
      <span className="flex items-center gap-1.5"><Check className="size-3.5" /> Numbers on this page are read from the team&apos;s result files and re-checked from raw data.</span>
      <span className="flex items-center gap-1.5"><Minus className="size-3.5" /> “Not stated” means the company&apos;s public pages don&apos;t say.</span>
      <span className="flex items-center gap-1.5"><X className="size-3.5" /> We never saw any app&apos;s actual Charlotte scores.</span>
    </div>
  );
}
