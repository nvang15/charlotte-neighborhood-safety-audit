"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { AlertTriangle, Loader2, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import {
  FORECAST_YEAR, GROUP_LABELS, LATEST_YEAR, META, N, NPA_BY_ID, TOP_TIER, YEARS,
  OUTCOMES, RESEARCH, fmt, label, lotteryFor, modelInputs, rankMap, svCount, svRank, svRate, total, type ModelInputs, type Npa, type Outcome,
} from "@/lib/data";
import { cn } from "@/lib/utils";
import { ChapterOpener } from "./chrome";
import { KindTag, NpaPicker, Segmented } from "./primitives";
import { NpaMap } from "./npa-map";
import { useStory } from "./state";
import { STREETVIEW_CAPTION, StreetView } from "./street-view";
import { C } from "@/lib/palette";

const A_COLOR = "#9C3D7A", B_COLOR = "#4F5BA8";
type Unit = "rate" | "count";

export function Explorer() {
  const { explorerA: a, explorerB: b, setExplorerA, setExplorerB } = useStory();
  const A = NPA_BY_ID.get(a)!;
  const B = b ? NPA_BY_ID.get(b)! : null;

  return (
    <section id="ch-explorer" className="relative bg-[#FBFBF7] text-ink">
      <ChapterOpener n="07" kicker="Your neighborhood" title={<>Look past<br /><em className="italic text-forest">the single number.</em></>}>
        Choose any of Charlotte&apos;s {N} neighborhood areas. You&apos;ll see what was reported, how it ranks under each
        measurement, and what our model expects next. You can even change the inputs and ask the model again.
      </ChapterOpener>

      <div className="wrap-wide px-5 sm:px-8">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[1.25fr_1fr] [&>*]:min-w-0">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ink-3/50">Choose a neighborhood</p>
            <NpaPicker value={a} onChange={setExplorerA} className="mt-3 max-w-md" />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {B ? (
                <>
                  <span className="text-sm text-ink-3/60">compared with</span>
                  <NpaPicker value={B.npa} onChange={(id) => setExplorerB(id)} accent="amber" className="w-full max-w-xs" />
                  <button onClick={() => setExplorerB(null)} className="flex items-center gap-1 text-sm text-ink-3/60 hover:text-ink">
                    <X className="size-4" /> Remove
                  </button>
                </>
              ) : (
                <button onClick={() => setExplorerB(a === 138 ? 3 : 138)} className="flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-ink-2 ring-1 ring-ink-2/15 hover:bg-paper-2">
                  <Plus className="size-4" /> Compare with another neighborhood
                </button>
              )}
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={`${a}-${b}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
                <h3 className="font-display mt-12 text-6xl leading-none sm:text-8xl">{label(A, true)}</h3>
                {!A.name && <p className="mt-2 text-sm text-ink-3/50">Neighborhood Profile Area {A.npa}</p>}
                <Lede n={A} />
                {B && <Lede n={B} compare />}
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="lg:sticky lg:top-20">
            <div className="rounded-[2rem] bg-[#F4F4EE] p-4 sm:p-5">
              <NpaMap method="forecast" scope="reliable" selectedA={a} selectedB={b ?? undefined} onSelect={setExplorerA} />
            </div>
            <p className="mt-2 text-xs text-ink-3/50">Shaded by our model&apos;s {FORECAST_YEAR} forecast. Click any area to open it.</p>
          </div>
        </div>

        <div className="mt-24">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-forest">Street level</p>
          <div className={cn("mt-5 grid grid-cols-1 gap-4", B && "md:grid-cols-2")}>
            {[A, ...(B ? [B] : [])].map((n, i) => (
              <StreetView
                key={n.npa} npa={n.npa} accent={i === 0 ? C.aDark : C.bDark}
                className={cn("rounded-[1.25rem]", B ? "h-[52svh] min-h-[320px]" : "h-[64svh] min-h-[360px]")}
                label={<p className="font-display text-3xl text-white drop-shadow sm:text-4xl">{label(n, true)}</p>}
              />
            ))}
          </div>
          <p className="font-serif-body mt-4 text-lg italic text-ink/75">{STREETVIEW_CAPTION}</p>
        </div>

        <History A={A} B={B} />
        <Mix n={A} />
      </div>

      <ModelStudio key={a} npaId={a} />
    </section>
  );
}

function Lede({ n, compare = false }: { n: Npa; compare?: boolean }) {
  const c = n.counts[String(LATEST_YEAR)][0];
  const rate = (c / n.population) * 1000;
  const r = { raw: rankMap("raw").get(n.npa)!, rate: rankMap("rate").get(n.npa)!, fc: rankMap("forecast").get(n.npa)! };
  const tier = (x: number) => (x <= TOP_TIER ? " (top 10% on this measure)" : "");
  const sv = svCount(n.npa, LATEST_YEAR);
  const lot = lotteryFor(n.npa);
  return (
    <div className={cn("font-serif-body mt-8 max-w-2xl text-xl leading-[1.7] text-ink-2/85 sm:text-[1.35rem]", compare && "border-l-4 border-lavender pl-5")}>
      {compare && <p className="mb-2 text-sm font-sans font-semibold uppercase tracking-[0.2em] text-[#3E4A8F]">{label(n)}</p>}
      <p>
        In {LATEST_YEAR}, <b className="text-ink">{fmt(c)}</b> vehicle thefts, burglaries and robberies were reported here, among{" "}
        <b className="text-ink">{fmt(n.population)}</b> residents and <b className="text-ink">{fmt(n.jobs)}</b> jobs. That&apos;s{" "}
        <b className="text-ink">{fmt(rate, 1)}</b> for every 1,000 residents.
      </p>
      <p className="mt-4">
        Ranked by raw count, it is <b className="text-ink">#{r.raw}</b>{tier(r.raw)} of {N}. Per resident, <b className="text-ink">#{r.rate}</b>{tier(r.rate)}.
        By our model&apos;s {FORECAST_YEAR} forecast, <b className="text-forest">#{r.fc}</b>{tier(r.fc)}.
      </p>
      <p className="mt-4">
        Serious violent crime is counted separately: <b className="text-ink">{fmt(sv)}</b> murders, rapes, robberies and aggravated assaults were
        reported in {LATEST_YEAR}, or <b className="text-ink">{fmt(svRate(n, LATEST_YEAR), 1)}</b> per 1,000 residents (#{svRank(n.npa)} of {N}).
      </p>
      <p className="mt-4">
        Across our {RESEARCH.lottery.summary.n_recipes} Label Lottery recipes, it is labeled &ldquo;worst 10%&rdquo; by{" "}
        <b className="text-ink">{Math.round(lot.p * RESEARCH.lottery.summary.n_recipes)}</b>, with ranks from #{lot.best} to #{lot.worst}.
      </p>
    </div>
  );
}

function History({ A, B }: { A: Npa; B: Npa | null }) {
  const [unit, setUnit] = useState<Unit>("rate");
  const [outcome, setOutcome] = useState<Outcome>("reliable");
  const isV = outcome === "violent";
  const cnt = (n: Npa, y: number) => (isV ? svCount(n.npa, y) : n.counts[String(y)][0]);
  const val = (n: Npa, y: number) => (unit === "count" ? cnt(n, y) : (cnt(n, y) / n.population) * 1000);
  const fc = (n: Npa) => (unit === "count" ? n.forecast.expected_count : n.forecast.rate);

  const bars = [
    ...YEARS.map((y) => ({ year: String(y), value: val(A, y), kind: "historical" as const })),
    ...(isV ? [] : [{ year: String(FORECAST_YEAR), value: fc(A), kind: "forecast" as const }]),
  ];
  const lines: Record<string, number | string | null>[] = YEARS.map((y) => ({
    year: String(y), a: val(A, y), b: B ? val(B, y) : null, afc: !isV && y === LATEST_YEAR ? val(A, y) : null, bfc: !isV && B && y === LATEST_YEAR ? val(B, y) : null,
  }));
  if (!isV) lines.push({ year: String(FORECAST_YEAR), a: null, b: null, afc: fc(A), bfc: B ? fc(B) : null });
  const vp = RESEARCH.violent.predictions_2025[String(A.npa)];

  const axis = { tickLine: false, axisLine: false, tick: { fontSize: 14, fill: "#6B6B63" } } as const;

  return (
    <div className="mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-4xl sm:text-5xl">{isV ? "Nine years of serious violent crime" : "Nine years of reports, one forecast"}</p>
          <p className="mt-2 max-w-2xl text-sm text-ink-3/60">
            {OUTCOMES[outcome].name}: {OUTCOMES[outcome].list} · {unit === "rate" ? "per 1,000 residents" : "number of reports"} · {YEARS[0]}–{LATEST_YEAR} reported{isV ? "" : `, ${FORECAST_YEAR} predicted`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Segmented size="sm" value={outcome} onChange={setOutcome} options={[{ value: "reliable", label: OUTCOMES.reliable.short }, { value: "violent", label: OUTCOMES.violent.short }]} />
          <Segmented size="sm" value={unit} onChange={setUnit} options={[{ value: "rate", label: "Per 1,000 residents" }, { value: "count", label: "Number of reports" }]} />
        </div>
      </div>
      <div className="mt-8 h-[22rem] sm:h-[28rem] xl:h-[32rem]">
        <ResponsiveContainer width="100%" height="100%">
          {B ? (
            <LineChart data={lines} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#E2E2DA" />
              <ReferenceArea x1={String(LATEST_YEAR)} x2={String(FORECAST_YEAR)} fill="#EAEAE2" />
              <XAxis dataKey="year" {...axis} />
              <YAxis {...axis} width={44} />
              <Tooltip content={({ active, payload, label: yr }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as Record<string, number | null>;
                const f = yr === String(FORECAST_YEAR);
                return (
                  <div className="rounded-lg border bg-white px-3 py-2 text-xs shadow-lg">
                    <p className="font-semibold">{yr} · {f ? "forecast" : "reported"}</p>
                    {[[A, f ? row.afc : row.a, A_COLOR], [B, f ? row.bfc : row.b, B_COLOR]].map(([n, v, c]) => (
                      <p key={(n as Npa).npa} className="tabular mt-0.5 flex items-center gap-1.5 text-ink-3/70">
                        <span className="size-2 rounded-full" style={{ background: c as string }} />{label(n as Npa, true)}: <b className="text-ink">{v == null ? "–" : fmt(v as number, f || unit === "rate" ? 1 : 0)}</b>
                      </p>
                    ))}
                  </div>
                );
              }} />
              <Line type="linear" dataKey="a" stroke={A_COLOR} strokeWidth={2.5} dot={{ r: 3.5, fill: A_COLOR, stroke: "#fff", strokeWidth: 2 }} />
              <Line type="linear" dataKey="b" stroke={B_COLOR} strokeWidth={2.5} dot={{ r: 3.5, fill: B_COLOR, stroke: "#fff", strokeWidth: 2 }} />
              <Line type="linear" dataKey="afc" stroke={A_COLOR} strokeWidth={2} strokeDasharray="5 4" connectNulls dot={(p) => p.payload.year === String(FORECAST_YEAR) ? <circle key="a" cx={p.cx} cy={p.cy} r={5} fill="#fff" stroke={A_COLOR} strokeWidth={2.5} /> : <g key={`a${p.index}`} />} />
              <Line type="linear" dataKey="bfc" stroke={B_COLOR} strokeWidth={2} strokeDasharray="5 4" connectNulls dot={(p) => p.payload.year === String(FORECAST_YEAR) ? <circle key="b" cx={p.cx} cy={p.cy} r={5} fill="#fff" stroke={B_COLOR} strokeWidth={2.5} /> : <g key={`b${p.index}`} />} />
            </LineChart>
          ) : (
            <BarChart data={bars} margin={{ top: 26, right: 4, left: -8, bottom: 0 }} barCategoryGap="24%">
              <defs>
                <pattern id="fc-hatch2" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="6" height="6" fill="#A9CDB7" /><line x1="0" y1="0" x2="0" y2="6" stroke="#fff" strokeWidth="2.2" />
                </pattern>
              </defs>
              <CartesianGrid vertical={false} stroke="#E2E2DA" />
              <XAxis dataKey="year" {...axis} />
              <YAxis {...axis} width={44} />
              <Tooltip cursor={{ fill: "rgba(23,23,23,0.05)" }} content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as (typeof bars)[number];
                const f = p.kind === "forecast";
                return (
                  <div className="rounded-lg border bg-white px-3 py-2 text-xs shadow-lg">
                    <p className="font-semibold">{p.year} · {f ? "model forecast" : "reported"}</p>
                    <p className="tabular text-ink-3/70">{fmt(p.value, f || unit === "rate" ? 1 : 0)} {unit === "rate" ? "per 1,000 residents" : f ? "expected reports" : "reports"}</p>
                  </div>
                );
              }} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]} animationDuration={700}>
                {bars.map((x) => <Cell key={x.year} fill={x.kind === "forecast" ? "url(#fc-hatch2)" : x.year === String(LATEST_YEAR) ? "#2B2B28" : "#55554D"} />)}
                <LabelList dataKey="value" position="top" content={(p) => {
                  const { x, y, width, index } = p as { x: number; y: number; width: number; index: number };
                  const r = bars[index];
                  if (!r || (r.kind !== "forecast" && r.year !== String(LATEST_YEAR))) return null;
                  return <text x={x + width / 2} y={y - 8} textAnchor="middle" fontSize={12} fontWeight={600} fill="#171717">{fmt(r.value, r.kind === "forecast" || unit === "rate" ? 1 : 0)}</text>;
                }} />
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      <div className="mt-4 flex flex-wrap gap-5 text-xs text-ink-3/60">
        {B ? (
          <>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-5" style={{ background: A_COLOR }} />{label(A)}</span>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-5" style={{ background: B_COLOR }} />{label(B)}</span>
            {!isV && <span className="flex items-center gap-1.5"><span className="w-5 border-t-2 border-dashed border-ink-3" />{FORECAST_YEAR} forecast (hollow point)</span>}
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-[#55554D]" />Reported</span>
            {!isV && <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: "repeating-linear-gradient(45deg,#A9CDB7 0 3px,#fff 3px 5px)" }} />{FORECAST_YEAR} model forecast{unit === "count" ? " (expected reports = predicted rate × residents)" : ""}</span>}
          </>
        )}
      </div>
      {isV && (
        <div className="mt-6 max-w-3xl rounded-2xl bg-[#F4F4EE] p-5 text-sm leading-relaxed text-ink-2/80">
          <p className="flex flex-wrap items-center gap-2"><KindTag kind="whatif" className="normal-case">Offline evaluation · not live</KindTag></p>
          <p className="mt-3">
            No {FORECAST_YEAR} forecast is shown: our violent-crime model isn&apos;t in the live prediction service. In its offline test, using {LATEST_YEAR - 1} data,
            it predicted <b className="text-ink">{fmt(vp.m2, 1)}</b> serious violent crimes per 1,000 residents for {label(A, true)} in {LATEST_YEAR}; the reported rate was{" "}
            <b className="text-ink">{fmt(svRate(A, LATEST_YEAR), 1)}</b>.
          </p>
        </div>
      )}
    </div>
  );
}

function Mix({ n }: { n: Npa }) {
  const c = n.counts[String(LATEST_YEAR)];
  const t = total(c) || 1;
  const colors = ["#2B2B28", "#A9CDB7", "#CFCFC5", "#4F5BA8"];
  const help = [
    "Victims almost always report these. The model predicts this kind.",
    "Larceny, vandalism, fraud.",
    "Assaults and other violent offenses. Reporting varies.",
    "Drugs, weapons, trespass, DUI: these rise with police activity.",
  ];
  return (
    <div className="mt-24">
      <p className="font-display text-4xl sm:text-5xl">Not every report means the same thing</p>
      <p className="font-serif-body mt-3 max-w-2xl text-lg text-ink-3/70">
        All {fmt(t)} offenses reported here in {LATEST_YEAR} (unfounded and non-criminal records removed), grouped by how reliably they reach police.
      </p>
      <div className="mt-8 flex h-14 gap-[3px] overflow-hidden rounded-xl">
        {c.map((v, i) => (
          <motion.div
            key={i} initial={{ width: 0 }} whileInView={{ width: `${(v / t) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.9, delay: i * 0.08 }}
            style={{ background: colors[i] }}
          />
        ))}
      </div>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {(Object.keys(GROUP_LABELS) as (keyof typeof GROUP_LABELS)[]).map((g, i) => (
          <div key={g}>
            <p className="flex items-center gap-2 text-sm font-semibold"><span className="size-3 rounded-sm" style={{ background: colors[i] }} />{GROUP_LABELS[g]}</p>
            <p className="tabular font-display mt-1 text-4xl">{Math.round((c[i] / t) * 100)}%<span className="ml-2 font-sans text-sm text-ink-3/50">{fmt(c[i])}</span></p>
            <p className="mt-1 text-sm text-ink-3/60">{help[i]}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- live model

type PredResult = {
  predicted_rate_per_1000: number; expected_count: number; percentile_among_npas: number; out_of_range_features: string[]; model_sha256: string;
};

async function predict(body: ModelInputs): Promise<{ ok: true; data: PredResult } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/predict", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json();
    if (!res.ok) {
      const msg = Array.isArray(j.detail) ? j.detail.map((d: { loc: string[]; msg: string }) => `${d.loc.at(-1)}: ${d.msg}`).join("; ") : j.detail;
      return { ok: false, error: msg ?? `HTTP ${res.status}` };
    }
    return { ok: true, data: j };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

// plain-language names for the model features the API flags as out of range
const FEATURE_PLAIN: Record<string, string> = {
  log1p_reliable: "vehicle thefts, burglaries and robberies",
  log1p_property_other: "other property crimes",
  log1p_violent_other: "other violent crimes",
  log1p_discretionary: "enforcement-driven offenses",
  discretionary_share: "share of enforcement-driven offenses",
  log_population: "residents",
  log_jobs_per_resident: "jobs per resident",
  log_density: "residents per acre",
  log1p_reliable_rate_prev: "last year's rate",
};

const KEYS: (keyof ModelInputs)[] = ["reliable", "property_other", "violent_other", "discretionary", "population", "jobs", "area_acres", "reliable_prev"];

function ModelStudio({ npaId }: { npaId: number }) {
  const n = NPA_BY_ID.get(npaId)!;
  const observed = useMemo(() => modelInputs(n), [n]);
  const [inputs, setInputs] = useState<ModelInputs>(observed);
  const [result, setResult] = useState<PredResult | null>(null);
  const [status, setStatus] = useState<"loading" | "live" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [ranWith, setRanWith] = useState<ModelInputs>(observed);
  const differs = (x: ModelInputs, y: ModelInputs) => KEYS.some((k) => Number(x[k]) !== Number(y[k]));
  const edited = differs(inputs, observed);
  const resultIsWhatIf = differs(ranWith, observed);
  const stale = differs(inputs, ranWith);

  const apply = (r: { ok: true; data: PredResult } | { ok: false; error: string }) => {
    if (r.ok) { setResult(r.data); setStatus("live"); setError(null); }
    else { setResult(null); setError(r.error); setStatus("error"); }
  };
  function run(body: ModelInputs) { setStatus("loading"); setRanWith(body); predict(body).then(apply); }

  // auto-run with the observed inputs when a neighborhood is selected (component is keyed by NPA)
  useEffect(() => {
    let alive = true;
    predict(observed).then((r) => alive && apply(r));
    return () => { alive = false; };
  }, [observed]);

  const noResult = status === "error" && resultIsWhatIf;
  const cached = n.forecast;
  const shown = result ?? { predicted_rate_per_1000: cached.rate, expected_count: cached.expected_count, percentile_among_npas: cached.percentile, out_of_range_features: cached.out_of_range, model_sha256: META.forecast.model_sha256 ?? "" };
  const lastRate = (observed.reliable / observed.population) * 1000;

  const field = (k: keyof ModelInputs, w = "w-24") => {
    const changed = Number(inputs[k]) !== Number(observed[k]);
    return (
      <input
        key={k} type="number" min={0} aria-label={k} value={inputs[k]}
        onChange={(e) => setInputs((s) => ({ ...s, [k]: e.target.value === "" ? 0 : Number(e.target.value) }))}
        className={cn(
          "tabular mx-1 inline-block border-b-2 bg-transparent px-1 text-center font-semibold text-white outline-none transition focus:border-lime",
          w, changed ? "border-[#7C6CC4] text-[#C7BCF5]" : "border-white/30",
        )}
      />
    );
  };

  return (
    <div className="mt-28 bg-ink py-24 text-white sm:py-32">
      <div className="wrap-wide px-5 sm:px-8">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-lime"><Sparkles className="size-4" />Ask the model</p>
        <h3 className="font-display mt-4 max-w-3xl text-4xl leading-tight sm:text-6xl">What does our model expect for {label(n, true)} in {FORECAST_YEAR}?</h3>

        <div className="mt-14 grid grid-cols-1 gap-14 lg:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
          {/* the scenario, as prose */}
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-mist/50">The facts we give it · filled in from {LATEST_YEAR} data · edit any number</p>
            <div className="font-serif-body mt-5 text-xl leading-[2.3] text-mist/85 sm:text-2xl sm:leading-[2.3]">
              In {LATEST_YEAR}, {field("reliable", "w-20")} vehicle thefts, burglaries and robberies were reported, after
              {field("reliable_prev", "w-20")} the year before. Police also recorded {field("property_other", "w-20")} other
              property crimes, {field("violent_other", "w-20")} other violent crimes and {field("discretionary", "w-20")}
              enforcement-driven offenses. {field("population", "w-28")} people live here and {field("jobs", "w-28")} work
              here, across {field("area_acres", "w-28")} acres.
            </div>
            {stale && <p className="mt-6 text-sm font-medium text-[#C7BCF5]">You changed the facts. Ask the model again to update the answer.</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={() => run(inputs)} disabled={status === "loading"}
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink transition hover:bg-paper-2 disabled:opacity-60"
              >
                {status === "loading" ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} Ask the model
              </button>
              {edited && (
                <button onClick={() => { setInputs(observed); run(observed); }} className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold ring-1 ring-white/20 hover:bg-white/10">
                  <RotateCcw className="size-4" /> Back to the real numbers
                </button>
              )}
            </div>
          </div>

          {/* the answer */}
          <div className="lg:border-l lg:border-white/10 lg:pl-14">
            <div className="flex flex-wrap gap-2">
              <KindTag kind="forecast">Forecast · {FORECAST_YEAR}</KindTag>
              {status === "live" && <KindTag kind="live" />}
              {resultIsWhatIf && <KindTag kind="whatif" />}
            </div>
            <AnimatePresence mode="popLayout">
              <motion.p
                key={`${shown.predicted_rate_per_1000}-${noResult}`}
                initial={{ opacity: 0, y: 20, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -20 }}
                className="tabular font-display mt-8 text-[7rem] leading-none text-white sm:text-[9rem]"
              >
                {noResult ? "–" : fmt(shown.predicted_rate_per_1000, 1)}
              </motion.p>
            </AnimatePresence>
            <p className="font-serif-body mt-3 text-xl text-mist/80">
              predicted vehicle thefts, burglaries and robberies per 1,000 residents in {FORECAST_YEAR}
            </p>
            {!noResult && (
              <div className="mt-8 space-y-3 border-t border-white/10 pt-6 text-sm text-mist/70">
                <p className="tabular">≈ <b className="text-white">{fmt(shown.expected_count, 0)}</b> reports expected, given {fmt(Number(ranWith.population))} residents</p>
                <p className="tabular">Higher than <b className="text-white">{fmt(shown.percentile_among_npas, 0)}%</b> of Charlotte neighborhoods&apos; forecasts</p>
                {!resultIsWhatIf && <p className="tabular">Reported in {LATEST_YEAR}: <b className="text-white">{fmt(lastRate, 1)}</b> per 1,000 (historical)</p>}
              </div>
            )}
            {shown.out_of_range_features.length > 0 && !noResult && (
              <p className="mt-5 flex gap-2 rounded-xl bg-[#7C6CC4]/15 p-3 text-xs text-[#C7BCF5]">
                <AlertTriangle className="size-4 shrink-0" /> Some inputs are outside what the model was trained on ({shown.out_of_range_features.map((f) => FEATURE_PLAIN[f] ?? f).join(", ")}). Treat this with caution.
              </p>
            )}
            {status === "error" && (
              <p className="mt-5 rounded-xl bg-white/5 p-3 text-xs text-mist/70">
                The live model didn&apos;t respond ({error}).{" "}
                {resultIsWhatIf ? "There is no prediction for your edited numbers." : `Showing the forecast saved from the same model on ${new Date(META.forecast.fetched_at_utc).toLocaleDateString()}.`}
              </p>
            )}
            <p className="mt-8 text-xs leading-relaxed text-mist/45">
              Answered live by the project&apos;s deployed prediction service (selected Poisson regression model). Edited numbers create a
              hypothetical scenario, not observed data. The model predicts <i>reported</i> crime. It does not measure safety or explain causes.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
