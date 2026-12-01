"use client";

import { useCallback, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { B0, EVAL, M2, TOP_TIER, fmt } from "@/lib/data";
import { cn } from "@/lib/utils";
import { ChapterOpener, Prose } from "./chrome";
import { Step, StepCard } from "./scrolly";
import { CountUp } from "./primitives";

// dark-surface variants, validated against #171717
const NAIVE = "#8F7EE0", OURS = "#86A81C"; // naive = lavender, ours = deep lime (dark-surface variants, validated)
const test = (m: string) => EVAL.test2025.find((r) => r.model === m)!;
const cv = (m: string) => EVAL.cv.find((r) => r.model === m)!;

export function ModelChapter() {
  const [step, setStep] = useState(0);
  const onEnter = useCallback((i: number) => setStep(i), []);
  const b0 = test(B0), m2 = test(M2);
  const hitsB0 = Math.round(b0.top10 * TOP_TIER), hitsM2 = Math.round(m2.top10 * TOP_TIER);

  const steps = [
    <>Each dot is a neighborhood. Across: its actual {2025} rate. Up: the <b style={{ color: NAIVE }}>naive guess</b>. Dots on the diagonal are perfect guesses. The naive guess misses by <b>{fmt(b0.mae, 1)}</b> crimes per 1,000 residents on average.</>,
    <>Now the same neighborhoods, predicted by <b style={{ color: OURS }}>our model</b>. The dots pull toward the line. The average miss drops to <b>{fmt(m2.mae, 1)}</b>, about {Math.round((1 - m2.mae / b0.mae) * 100)}% smaller.</>,
    <>The question that matters for a &ldquo;worst 10%&rdquo; label: did each method flag the right {TOP_TIER} neighborhoods? The naive guess got <b style={{ color: NAIVE }}>{hitsB0}</b> right. Our model got <b style={{ color: OURS }}>{hitsM2}</b>.</>,
    <>And whom does each method wrongly flag? Over four earlier test years, the naive guess labeled <b>large</b> neighborhoods far more often than they actually landed in the worst 10%, and missed <b>small</b> ones. The model&apos;s labels sit close to reality.</>,
  ];

  return (
    <section id="ch-model" className="relative bg-ink text-white">
      <ChapterOpener dark n="05" kicker="Can a model do better?" title={<>A fairer guess<br /><em className="italic text-lime">about next year.</em></>}>
        A crime ranking is really a prediction. It says, &ldquo;expect more trouble here.&rdquo; So we tested predictions
        directly: which method best anticipates next year&apos;s vehicle thefts, burglaries and robberies per resident? Those are crimes victims almost always report, so they are the least distorted by policing.
      </ChapterOpener>

      {/* contestants */}
      <div className="mx-auto grid max-w-5xl gap-10 px-5 pb-16 sm:px-8 md:grid-cols-2">
        {[
          { c: NAIVE, t: "The naive guess", d: "Assume next year looks like last year's raw count. It adjusts for nothing. This is the logic behind a simple crime-count map." },
          { c: OURS, t: "Our model", d: "A Poisson regression that weighs last year's reports by type, how many people live there, how many people work there, and how densely it's built. It uses only information available before the year it predicts." },
        ].map((x, i) => (
          <motion.div key={x.t} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.15, duration: 0.8 }}>
            <div className="h-1 w-16 rounded-full" style={{ background: x.c }} />
            <p className="font-display mt-5 text-4xl">{x.t}</p>
            <p className="font-serif-body mt-3 text-lg leading-relaxed text-mist/75">{x.d}</p>
          </motion.div>
        ))}
      </div>

      <FairTest />

      {/* scrolly */}
      <div className="relative">
        <div className="sticky top-0 flex h-[100svh] items-start pt-20 md:items-center md:pt-0">
          <div className="wrap-wide px-3 sm:px-8 md:pl-[34%] lg:pl-[30%]">
            <AnimatePresence mode="wait">
              {step <= 1 && <motion.div key="scatter" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Scatter which={step === 0 ? "b0" : "m2"} /></motion.div>}
              {step === 2 && <motion.div key="hits" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Hits b0={hitsB0} m2={hitsM2} /></motion.div>}
              {step >= 3 && <motion.div key="who" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><WhoGetsFlagged /></motion.div>}
            </AnimatePresence>
          </div>
        </div>
        <div className="relative z-10 -mt-[100svh] wrap-wide px-4 sm:px-8">
          {steps.map((s, i) => (
            <Step key={i} index={i} onEnter={onEnter} last={i === steps.length - 1} className="items-end pb-10 md:items-center md:pb-0">
              <StepCard dark className="md:max-w-[15rem] lg:max-w-[18rem] xl:max-w-sm">{s}</StepCard>
            </Step>
          ))}
        </div>
      </div>

      <Caveats />
    </section>
  );
}

function FairTest() {
  const years = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
  return (
    <div className="wrap px-5 py-16 sm:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-lime">The fair test</p>
      <p className="font-display mt-4 max-w-3xl text-3xl leading-snug sm:text-4xl">
        We locked 2025 away. Each method learned only from the past, then predicted a year it had never seen.
      </p>
      <div className="mt-10 grid grid-cols-8 gap-1.5 sm:gap-3">
        {years.map((y, i) => {
          const held = y === 2025;
          return (
            <motion.div
              key={y} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
              className="text-center"
            >
              <div className={cn("h-16 rounded-lg sm:h-24", held ? "border-2 border-dashed border-lime bg-lime/10" : y >= 2021 ? "bg-white/25" : "bg-white/10")} />
              <p className={cn("tabular mt-2 text-[10px] sm:text-xs", held ? "font-semibold text-lime" : "text-mist/60")}>{y}</p>
            </motion.div>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-mist/60">
        <span className="flex items-center gap-2"><span className="size-3 rounded bg-white/25" />2021–2024: practice rounds, each predicted using only earlier years (used to pick the model)</span>
        <span className="flex items-center gap-2"><span className="size-3 rounded border-2 border-dashed border-lime" />2025: held out, scored once after the model was chosen</span>
      </div>
    </div>
  );
}

function Scatter({ which }: { which: "b0" | "m2" }) {
  const S = 520, P = 44, MAXV = 100;
  const pts = EVAL.predictions_2025;
  const sx = (v: number) => P + (Math.min(v, MAXV) / MAXV) * (S - P - 12);
  const sy = (v: number) => S - P - (Math.min(v, MAXV) / MAXV) * (S - P - 12);
  const col = which === "b0" ? NAIVE : OURS;
  return (
    <div>
      <svg viewBox={`0 0 ${S} ${S}`} className="mx-auto max-h-[80svh] w-full max-w-[860px]" role="img" aria-label="Predicted versus actual 2025 rate per 1,000 residents">
        {[0, 25, 50, 75, 100].map((t) => (
          <g key={t}>
            <line x1={sx(t)} x2={sx(t)} y1={sy(0)} y2={sy(MAXV)} stroke="white" strokeOpacity={0.06} />
            <line y1={sy(t)} y2={sy(t)} x1={sx(0)} x2={sx(MAXV)} stroke="white" strokeOpacity={0.06} />
            <text x={sx(t)} y={S - P + 18} fontSize={11} textAnchor="middle" fill="#A3A39A">{t}</text>
            <text x={P - 10} y={sy(t) + 4} fontSize={11} textAnchor="end" fill="#A3A39A">{t}</text>
          </g>
        ))}
        <line x1={sx(0)} y1={sy(0)} x2={sx(MAXV)} y2={sy(MAXV)} stroke="white" strokeOpacity={0.5} strokeDasharray="4 5" />
        <text x={sx(MAXV) - 4} y={sy(MAXV) + 16} textAnchor="end" fontSize={11} fill="white" fillOpacity={0.6}>perfect guess</text>
        <text x={(S + P) / 2} y={S - 6} textAnchor="middle" fontSize={11} fill="#ECECE3">Actual 2025 vehicle theft, burglary & robbery per 1,000 residents</text>
        <text transform={`translate(12 ${(S - P) / 2}) rotate(-90)`} textAnchor="middle" fontSize={11} fill="#ECECE3">Predicted</text>
        {pts.map((p) => {
          const v = which === "b0" ? p.b0 : p.m2;
          return (
            <circle
              key={p.npa} r={3.6} cx={0} cy={0} fill={col} fillOpacity={0.75} stroke="#171717" strokeWidth={0.8}
              style={{ transform: `translate(${sx(p.actual)}px, ${sy(v)}px)`, transition: `transform 1.2s cubic-bezier(.6,.1,.2,1) ${(p.npa % 40) * 0.012}s, fill .6s` }}
            />
          );
        })}
      </svg>
      <p className="mt-2 text-center text-[11px] text-mist/50">
        Held-out 2025 results from the D3 evaluation. Axes capped at 100 for readability; a few higher-rate neighborhoods sit on the edge.
      </p>
    </div>
  );
}

function Hits({ b0, m2 }: { b0: number; m2: number }) {
  return (
    <div className="mx-auto grid max-w-4xl gap-14 sm:grid-cols-2">
      {[{ t: "Naive guess", n: b0, c: NAIVE }, { t: "Our model", n: m2, c: OURS }].map((x) => (
        <div key={x.t}>
          <p className="font-display text-3xl">{x.t}</p>
          <p className="tabular mt-1 text-sm text-mist/60"><b className="font-display text-6xl" style={{ color: x.c }}><CountUp to={x.n} /></b> of {TOP_TIER} correct</p>
          <div className="mt-5 grid grid-cols-9 gap-1.5">
            {Array.from({ length: TOP_TIER }).map((_, i) => (
              <motion.span
                key={i} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.02 }}
                className="aspect-square rounded-[4px]"
                style={i < x.n ? { background: x.c } : { boxShadow: "inset 0 0 0 1.5px rgba(221,232,247,.3)" }}
              />
            ))}
          </div>
        </div>
      ))}
      <p className="text-[11px] text-mist/50 sm:col-span-2">
        Filled = a neighborhood the method put in the worst 10% that really was in the worst 10% of 2025 (held-out test).
      </p>
    </div>
  );
}

function WhoGetsFlagged() {
  const rows = useMemo(() => ["small", "mid", "large"].map((lv) => {
    const f = (m: string) => EVAL.tier_flags_cv.find((t) => t.model === m && t.group === "pop_tercile" && t.level === lv)!;
    return { lv, actual: Number(f(M2).actual_rate) * 100, b0: Number(f(B0).flag_rate) * 100, m2: Number(f(M2).flag_rate) * 100 };
  }), []);
  const X = (v: number) => `${(v / 25) * 100}%`;
  return (
    <div className="mx-auto max-w-4xl">
      <p className="font-display text-3xl sm:text-5xl">Share of each group labeled &ldquo;worst 10%&rdquo;</p>
      <p className="mt-2 text-sm text-mist/60">Neighborhoods split into thirds by population · 2021–2024 practice rounds</p>
      <div className="mt-10 space-y-10">
        {rows.map((r, i) => (
          <div key={r.lv}>
            <p className="text-sm font-medium capitalize">{r.lv} population</p>
            <div className="relative mt-4 h-8">
              <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
              {[
                { v: r.actual, c: "transparent", ring: "#ffffff", l: "Actual" },
                { v: r.b0, c: NAIVE, ring: NAIVE, l: "Naive" },
                { v: r.m2, c: OURS, ring: OURS, l: "Model" },
              ].map((p, k) => (
                <motion.div
                  key={p.l}
                  initial={{ left: 0, opacity: 0 }} animate={{ left: X(p.v), opacity: 1 }} transition={{ delay: 0.2 + i * 0.15 + k * 0.1, duration: 1, ease: [0.6, 0, 0.2, 1] }}
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                >
                  <span className="block size-4 rounded-full ring-2" style={{ background: p.c, ["--tw-ring-color" as string]: p.ring }} />
                  <span className={cn("tabular absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px]", k === 0 ? "-top-5 text-white" : k === 1 ? "top-5 text-[#B4A7F0]" : "top-9 text-[#A3A39A]")}>
                    {p.l} {fmt(p.v, 1)}%
                  </span>
                </motion.div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-14 flex justify-between text-[10px] text-mist/40"><span>0%</span><span>25%</span></div>
    </div>
  );
}

function Caveats() {
  const g = (group: string, level: string) => EVAL.by_group_cv.find((r) => r.group === group && r.level === level && r.model === M2)!;
  const lowInc = g("income_tercile", "low"), highInc = g("income_tercile", "high");
  const jobHeavy = g("jobs_tercile", "job-heavy"), resid = g("jobs_tercile", "residential");
  const rows = [B0, "M1 Empirical-Bayes rate", M2, "M3 Gradient boosting (Poisson)"];
  return (
    <div className="pb-32">
      <Prose dark className="pt-24">
        <p className="dropcap">
          Better is not the same as fair. Our model is still least accurate where scores matter most. In low-income
          neighborhoods its average miss is <b className="text-white">{fmt(lowInc.mae, 1)}</b> per 1,000 residents, against{" "}
          <b className="text-white">{fmt(highInc.mae, 1)}</b> in high-income ones. Areas full of jobs, where commuters and visitors
          aren&apos;t counted, are missed by <b className="text-white">{fmt(jobHeavy.mae, 1)}</b>, versus <b className="text-white">{fmt(resid.mae, 1)}</b> in mostly residential areas.
        </p>
        <p className="mt-6">
          This model predicts vehicle theft, burglary and robbery only. Serious violent crime behaves differently, and gets its own model in Chapter 06. We also tried two other corrected methods. All three beat the naive guess by a wide margin, but they were close
          to each other, so we don&apos;t claim ours is decisively the best. It had the best score on the practice rounds, and we
          chose it before looking at 2025.
        </p>
      </Prose>
      <details className="group mx-auto mt-12 max-w-3xl px-5 sm:px-0">
        <summary className="cursor-pointer list-none text-center text-sm font-semibold text-lime hover:text-white">
          <span className="group-open:hidden">Show the full results table ↓</span><span className="hidden group-open:inline">Hide the full results table ↑</span>
        </summary>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-[11px] uppercase tracking-wider text-mist/50">
              <tr><th className="py-2 text-left font-medium">Method</th><th className="text-right font-medium">Avg. miss<br />2021–24 · 2025</th><th className="text-right font-medium">Rank agreement<br />2021–24 · 2025</th><th className="text-right font-medium">Worst-10% hits<br />2021–24 · 2025</th></tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m} className={cn("border-t border-white/10", m === M2 && "text-white")}>
                  <td className="py-3">{m}{m === M2 && <span className="ml-2 rounded-full bg-lime/20 px-2 py-0.5 text-[10px] text-mist">selected</span>}</td>
                  <td className="tabular text-right">{fmt(cv(m).mae, 2)} · {fmt(test(m).mae, 2)}</td>
                  <td className="tabular text-right">{fmt(cv(m).spearman, 3)} · {fmt(test(m).spearman, 3)}</td>
                  <td className="tabular text-right">{Math.round(cv(m).top10 * 100)}% · {Math.round(test(m).top10 * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-mist/50">
            Avg. miss: mean absolute error, reported crimes per 1,000 residents. Rank agreement: Spearman correlation with actual. 2021–24 = mean of four
            rolling practice rounds; 2025 = held-out test. Selection rule: lowest practice-round Poisson deviance. Source: <code>d3_modeling/results/</code>.
            The naive guess is last year&apos;s total count, rescaled by one fitted constant.
          </p>
        </div>
      </details>
    </div>
  );
}
