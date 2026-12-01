"use client";

import { useCallback, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Sparkles } from "lucide-react";
import {
  FORECAST_YEAR, LATEST_YEAR, METHODS, N, NPAS, NPA_BY_ID, TOP_TIER, fmtValue, label, rankMap, ranking, tierChanges, tierSet,
  type Method, type Scope,
} from "@/lib/data";
import { cn } from "@/lib/utils";
import { ChapterOpener } from "./chrome";
import { Step, StepCard } from "./scrolly";
import { KindTag, Segmented, useNarrow } from "./primitives";
import { NpaMap } from "./npa-map";
import { useStory } from "./state";

const H = 720, TOP = 80, BOT = 34;
// Wide canvas on desktop; on phones a narrower canvas with larger type so labels stay readable.
const GEOM = { wide: { W: 1200, xs: [330, 720, 1090], fs: 1 }, narrow: { W: 680, xs: [250, 460, 630], fs: 1.5 } };
const COLS_BASE: { m: Method; title: string; sub: string }[] = [
  { m: "raw", title: "Raw count", sub: `Reported, ${LATEST_YEAR}` },
  { m: "rate", title: "Per resident", sub: `Reported, ${LATEST_YEAR}` },
  { m: "forecast", title: "Model forecast", sub: `Predicted, ${FORECAST_YEAR}` },
];
const y = (rank: number) => TOP + ((rank - 1) / (N - 1)) * (H - TOP - BOT);
const LEAVES = "#7C6CC4", ENTERS = "#BC6438", STAY = "#171717", BG = "#D3D3C9";

type Seg = { id: number; d: string; kind: "stay" | "leave" | "enter" | "bg"; delay: number };

type Col = (typeof COLS_BASE)[number] & { x: number };
function segments(from: Col, to: Col): Seg[] {
  const ra = rankMap(from.m), rb = rankMap(to.m);
  const ta = tierSet(from.m), tb = tierSet(to.m);
  const mx = (from.x + to.x) / 2;
  return NPAS.map((n) => {
    const a = ra.get(n.npa)!, b = rb.get(n.npa)!;
    const inA = ta.has(n.npa), inB = tb.has(n.npa);
    const kind = inA && inB ? "stay" : inA ? "leave" : inB ? "enter" : "bg";
    return {
      id: n.npa,
      d: `M${from.x},${y(a)} C${mx},${y(a)} ${mx},${y(b)} ${to.x},${y(b)}`,
      kind,
      delay: Math.round((Math.min(a, b) / N) * 90) / 100,
    } as Seg;
  }).sort((p, q) => (p.kind === "bg" ? -1 : 0) - (q.kind === "bg" ? -1 : 0));
}

export function Illusion() {
  const [step, setStep] = useState(0);
  const onEnter = useCallback((i: number) => setStep(i), []);
  const [hover, setHover] = useState<number | null>(null);
  const { pair } = useStory();

  const narrow = useNarrow();
  const g = narrow ? GEOM.narrow : GEOM.wide;
  const W = g.W;
  const COLS: Col[] = useMemo(() => COLS_BASE.map((c, i) => ({ ...c, x: g.xs[i] })), [g]);
  const seg1 = useMemo(() => segments(COLS[0], COLS[1]), [COLS]);
  const seg2 = useMemo(() => segments(COLS[1], COLS[2]), [COLS]);
  const changed1 = tierChanges("raw", "rate");
  const changed2 = tierChanges("rate", "forecast");
  const changed02 = tierChanges("raw", "forecast");

  const movers = useMemo(() => {
    const ra = rankMap("raw"), rr = rankMap("rate");
    return [...NPAS]
      .filter((n) => tierSet("raw").has(n.npa) || tierSet("rate").has(n.npa))
      .sort((a, b) => Math.abs(rr.get(b.npa)! - ra.get(b.npa)!) - Math.abs(rr.get(a.npa)! - ra.get(a.npa)!))
      .slice(0, 3).map((n) => n.npa);
  }, []);
  const highlight = new Set(step >= 3 ? [...movers, ...pair] : []);
  if (hover) highlight.add(hover);

  const color = (k: Seg["kind"]) => (k === "stay" ? STAY : k === "leave" ? LEAVES : k === "enter" ? ENTERS : BG);

  const steps = [
    <>Rank all {N} neighborhoods by raw count. A map that paints the &ldquo;worst 10%&rdquo; red would flag these <b>{TOP_TIER}</b>.</>,
    <>
      Now rank the same reports per resident. <b style={{ color: LEAVES }}>{changed1} of the {TOP_TIER}</b> drop out of the worst 10%, and{" "}
      <b style={{ color: ENTERS }}>{changed1} new ones</b> take their place. Nearly half the labels change, and not one crime report was added or removed.
    </>,
    <>
      Our model&apos;s {FORECAST_YEAR} forecast lands much closer to the per-resident view: only <b>{changed2}</b> changes. Compared with raw counts,{" "}
      <b>{changed02}</b> of the {TOP_TIER} would differ.
    </>,
    <>Some neighborhoods move hundreds of places. The ones you met in Chapter 1 are traced here too. Hover or tap any line to follow a neighborhood.</>,
  ];

  return (
    <section id="ch-illusion" className="relative bg-[#F4F4EE] text-ink">
      <div className="h-32 bg-gradient-to-b from-ink to-[#F4F4EE]" />
      <ChapterOpener n="03" kicker="The ranking illusion" title={<>Who gets called<br /><em className="italic text-forest">&ldquo;the worst&rdquo;?</em></>}>
        Rankings feel objective. A neighborhood is #3 or #300. But the rank depends on the measurement you choose, and
        each choice puts a different set of neighborhoods at the top.
      </ChapterOpener>

      <div className="relative">
        <div className="sticky top-0 flex h-[100svh] items-start pt-20 md:items-center md:pt-24">
          <div className="wrap-wide px-2 sm:px-8 md:pl-[30%] lg:pl-[26%]">
            <svg viewBox={`0 0 ${W} ${H}`} className="max-h-[76svh] w-full" onMouseLeave={() => setHover(null)} role="img"
              aria-label="Bump chart: each line is one neighborhood's rank under raw count, per resident, and model forecast">
              {/* top-10% band */}
              <rect x={60} y={TOP - 8} width={W - 120} height={y(TOP_TIER) - TOP + 12} fill="#7C6CC4" fillOpacity={0.07} rx={8} />
              <text x={64} y={TOP - 14} fontSize={13 * g.fs} fill="#4B3C93" fontWeight={600} letterSpacing="0.12em">WORST 10% · {TOP_TIER} NEIGHBORHOODS</text>
              <text x={64} y={H - 8} fontSize={13 * g.fs} fill="#6B6B63">#{N} · least reported</text>

              {[seg1, seg2].map((segs, si) => (
                <g key={si}>
                  {segs.map((s) => {
                    const on = step >= si + 1;
                    const hl = highlight.has(s.id);
                    const dim = highlight.size > 0 && !hl;
                    return (
                      <path
                        key={s.id} d={s.d} pathLength={1} fill="none"
                        stroke={hl ? STAY : color(s.kind)}
                        strokeWidth={hl ? 2.6 : s.kind === "bg" ? 0.6 : 1.4}
                        strokeOpacity={dim ? 0.12 : s.kind === "bg" ? 0.55 : 0.9}
                        style={{
                          strokeDasharray: 1, strokeDashoffset: on ? 0 : 1,
                          transition: `stroke-dashoffset 1.4s cubic-bezier(.6,.1,.2,1) ${on ? s.delay : 0}s, stroke-opacity .3s, stroke-width .3s`,
                        }}
                      />
                    );
                  })}
                  {/* fat invisible hit targets */}
                  {step >= si + 1 && segs.map((s) => (
                    <path key={`h${s.id}`} d={s.d} fill="none" stroke="transparent" strokeWidth={6} onMouseEnter={() => setHover(s.id)} onClick={() => setHover(s.id)} className="cursor-pointer" />
                  ))}
                </g>
              ))}

              {COLS.map((c, ci) => {
                const visible = step >= ci;
                const rm = rankMap(c.m), tier = tierSet(c.m);
                return (
                  <g key={c.m} style={{ opacity: visible ? 1 : 0, transition: "opacity .6s" }}>
                    <text x={c.x} y={30} textAnchor="middle" fontSize={28 * g.fs} fill="#171717" fontFamily="var(--font-instrument-serif)">{c.title}</text>
                    <text x={c.x} y={50} textAnchor="middle" fontSize={14 * g.fs} fill={c.m === "forecast" ? "#2D7A4F" : "#6B6B63"} fontWeight={c.m === "forecast" ? 600 : 400}>{c.sub}</text>
                    {NPAS.map((n) => {
                      const r = rm.get(n.npa)!;
                      return <rect key={n.npa} x={c.x - 9} y={y(r) - 0.6} width={18} height={1.2} fill={tier.has(n.npa) ? "#171717" : "#A3A39A"} />;
                    })}
                    {[...highlight].map((id) => {
                      const r = rm.get(id)!;
                      const left = ci === 0;
                      return (
                        <g key={id}>
                          <circle cx={c.x} cy={y(r)} r={4.5} fill={STAY} stroke="#F4F4EE" strokeWidth={2} />
                          {(ci === 0 || ci === 2) && (
                            <text x={left ? c.x - 14 : c.x + 14} y={y(r) + 4} textAnchor={left ? "end" : "start"} fontSize={15 * g.fs} fontWeight={600} fill="#171717">
                              {left && !narrow ? `${label(NPA_BY_ID.get(id)!, true)} #${r}` : `#${r}`}
                            </text>
                          )}
                          {ci === 1 && <text x={c.x + 12} y={y(r) - 6} fontSize={14 * g.fs} fill="#171717">#{r}</text>}
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </svg>
            <div className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-1 text-[13px] text-ink-3/70 lg:justify-end">
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-5" style={{ background: STAY }} />Stays in worst 10%</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-5" style={{ background: LEAVES }} />Leaves it</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-5" style={{ background: ENTERS }} />Enters it</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-5" style={{ background: BG }} />Never in it</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 -mt-[100svh] wrap-wide px-4 sm:px-8">
          {steps.map((s, i) => (
            <Step key={i} index={i} onEnter={onEnter} last={i === steps.length - 1} className="items-end pb-10 md:items-center md:pb-0">
              <StepCard className="md:max-w-[14rem] lg:max-w-[17rem] xl:max-w-xs">{s}</StepCard>
            </Step>
          ))}
        </div>
      </div>

      <Playground />
    </section>
  );
}

/** Free exploration: switch methods, watch the top of the list reshuffle, see it on the map. */
function Playground() {
  const [method, setMethod] = useState<Method>("raw");
  const [scope, setScope] = useState<Scope>("reliable");
  const [prev, setPrev] = useState<Method | null>(null);
  const { explorerA, setExplorerA } = useStory();
  const eff: Scope = method === "forecast" ? "reliable" : scope;
  const rows = ranking(method, eff).slice(0, 12);
  const prevRanks = prev ? rankMap(prev, prev === "forecast" ? "reliable" : scope) : null;
  const max = rows[0].value;
  const kind = METHODS[method].kind;

  const switchTo = (m: Method) => { setPrev(method); setMethod(m); };
  const open = (id: number) => { setExplorerA(id); document.getElementById("ch-explorer")?.scrollIntoView({ behavior: "smooth" }); };

  return (
    <div className="bg-ink py-28 text-white">
      <div className="wrap-wide px-5 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-lime">Try it yourself</p>
        <h3 className="font-display mt-4 max-w-3xl text-4xl leading-tight sm:text-6xl">Flip the switch. Watch the city rearrange itself.</h3>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Segmented dark value={method} onChange={switchTo} options={[
            { value: "raw", label: "Raw count" },
            { value: "rate", label: "Per resident" },
            { value: "forecast", label: <span className="flex items-center gap-1.5"><Sparkles className="size-3.5" />Model forecast</span> },
          ]} />
          <Segmented dark size="sm" value={eff} onChange={(s) => { setPrev(method); setScope(s); }} options={[
            { value: "reliable", label: "Theft, burglary, robbery" },
            { value: "all", label: "All offenses", disabled: method === "forecast", title: method === "forecast" ? "The model only forecasts vehicle theft, burglary and robbery" : undefined },
          ]} />
          <KindTag kind={kind} className={kind === "historical" ? "bg-white/15" : ""}>
            {kind === "forecast" ? `Forecast · ${FORECAST_YEAR}` : `Historical · ${LATEST_YEAR}`}
          </KindTag>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-[1fr_1.15fr] xl:gap-20 [&>*]:min-w-0">
          <div>
            <div className="flex justify-between border-b border-white/10 pb-3 text-[11px] uppercase tracking-[0.2em] text-mist/50">
              <span>The 12 &ldquo;worst&rdquo; of {N}</span><span>{METHODS[method].unit}</span>
            </div>
            <ol>
              <AnimatePresence initial={false}>
                {rows.map((r) => {
                  const before = prevRanks?.get(r.npa.npa);
                  const moved = before ? before - r.rank : 0;
                  return (
                    <motion.li
                      layout key={r.npa.npa}
                      initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30, transition: { duration: 0.2 } }}
                      transition={{ type: "spring", stiffness: 200, damping: 28 }}
                    >
                      <button onClick={() => open(r.npa.npa)} className={cn(
                        "group grid w-full grid-cols-[2.5rem_1fr_auto] items-center gap-4 border-b border-white/5 py-3 text-left transition hover:bg-white/[0.04]",
                        r.npa.npa === explorerA && "bg-white/[0.06]",
                      )}>
                        <span className="tabular font-display text-3xl text-lime">{r.rank}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{label(r.npa)}</span>
                          <span className="mt-1.5 block h-1 rounded-full bg-white/10">
                            <motion.span
                              className="block h-full rounded-full"
                              style={{ background: kind === "forecast" ? "repeating-linear-gradient(135deg,#A9CDB7 0 3px,#86A81C 3px 6px)" : "#ECECE3" }}
                              initial={false} animate={{ width: `${(r.value / max) * 100}%` }} transition={{ duration: 0.6 }}
                            />
                          </span>
                        </span>
                        <span className="text-right">
                          <span className="tabular block font-semibold">{fmtValue(r.value, method)}</span>
                          <span className={cn("tabular block text-[11px]", moved > 0 ? "text-[#D7F75B]" : "text-mist/40")}>
                            {before ? (moved === 0 ? "no change" : moved > 0 ? `▲ from #${before}` : `▼ from #${before}`) : " "}
                          </span>
                        </span>
                      </button>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ol>
            <p className="mt-4 text-xs text-mist/50">Click a neighborhood to open it in Chapter 07.</p>
          </div>
          <div className="rounded-[2rem] bg-[#F4F4EE] p-4 text-ink-2 sm:p-6">
            <NpaMap method={method} scope={eff} selectedA={explorerA} onSelect={open} />
          </div>
        </div>
      </div>
    </div>
  );
}

