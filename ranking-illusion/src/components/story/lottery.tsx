"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Dices } from "lucide-react";
import { LATEST_YEAR, NPA_BY_ID, RESEARCH, fmt, label, lotteryFor } from "@/lib/data";
import { cityPaths } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { ChapterOpener } from "./chrome";
import { CountUp, Segmented } from "./primitives";
import { useStory } from "./state";

const L = RESEARCH.lottery;
const S = L.summary;
type Dim = keyof typeof L.dims;
type Recipe = Record<Dim, string>;

const CHOICES: { dim: Dim; q: string; help: string; labels: Record<string, string> }[] = [
  { dim: "denominator", q: "What do we divide by?", help: "Raw counts grow with size. Residents miss commuters and visitors; jobs are a rough stand-in for them.",
    labels: { none: "Nothing", residents: "Residents", "residents + jobs": "Residents + jobs", "residents + half of jobs": "Residents + ½ jobs" } },
  { dim: "offenses", q: "Which crimes count?", help: "Enforcement-driven offenses (drugs, weapons, trespass) rise with police activity, not victim reports.",
    labels: { "all offenses": "All", "excluding enforcement-driven": "No enforcement-driven", "reliably-reported only": "Reliably reported only" } },
  { dim: "unfounded", q: "Keep reports police later ruled unfounded?", help: "Unfounded means police concluded no crime happened.",
    labels: { "keep unfounded": "Keep", "drop unfounded": "Remove" } },
  { dim: "window", q: "One year or three?", help: "A three-year average is steadier but slower to reflect change.",
    labels: { "1 year": `${LATEST_YEAR} only`, "3 years": `${LATEST_YEAR - 2}–${String(LATEST_YEAR).slice(2)} average` } },
  { dim: "smoothing", q: "Pull small neighborhoods toward the city average?", help: "Smoothing tames the wild swings of areas with few residents. It needs a denominator.",
    labels: { raw: "No", "shrunk toward city rate": "Yes" } },
];

const W = 520, H = 560;
const ODDS_RAMP = ["#ECECE4", "#D3D3C8", "#B0B0A3", "#87877A", "#5A5A50", "#2B2B28"];

function findRecipe(r: Recipe) {
  return L.recipes.findIndex((x) => (Object.keys(r) as Dim[]).every((d) => x[d] === r[d]));
}

export function Lottery() {
  const { explorerA, setExplorerA } = useStory();
  const [recipe, setRecipe] = useState<Recipe>({ denominator: "none", offenses: "all offenses", unfounded: "keep unfounded", window: "1 year", smoothing: "raw" });
  const [view, setView] = useState<"recipe" | "odds">("recipe");
  const [spinning, setSpinning] = useState(false);
  const [focus, setFocus] = useState<number>(explorerA);
  const ri = findRecipe(recipe);
  const R = L.recipes[ri];
  const ranks = L.ranks[ri];
  const K = S.tier_size;

  const set = (dim: Dim, v: string) => {
    const next = { ...recipe, [dim]: v };
    if (next.denominator === "none") next.smoothing = "raw";
    setRecipe(next); setView("recipe");
  };
  const spin = () => {
    setSpinning(true); setView("recipe");
    let n = 0;
    const t = setInterval(() => {
      const r = L.recipes[Math.floor(Math.random() * L.recipes.length)];
      setRecipe({ denominator: r.denominator, offenses: r.offenses, unfounded: r.unfounded, window: r.window, smoothing: r.smoothing });
      if (++n > 9) { clearInterval(t); setSpinning(false); }
    }, 110);
  };

  const paths = useMemo(() => cityPaths(W, H, 6), []);
  const idx = useMemo(() => new Map(L.npa_order.map((id, i) => [id, i])), []);
  const flagged = useMemo(() => new Set(L.npa_order.filter((_, i) => ranks[i] <= K)), [ranks, K]);
  const contested = [...flagged].filter((id) => lotteryFor(id).p < 0.5).length;

  const fill = (id: number) => {
    const i = idx.get(id);
    if (i === undefined) return "url(#lot-excl)";
    if (view === "odds") {
      const p = L.per_npa[i].p;
      return p === 0 ? "#EFEFE8" : ODDS_RAMP[Math.min(5, Math.floor(p * 6))];
    }
    return ranks[i] <= K ? "#2B2B28" : "#E2E2DA";
  };

  const f = lotteryFor(focus);
  const fn = NPA_BY_ID.get(focus)!;
  const influenceLabel = CHOICES.find((c) => c.dim === f.influence)?.q.replace("?", "").toLowerCase() ?? f.influence;

  return (
    <section id="ch-lottery" className="relative bg-[#F4F4EE] text-ink">
      <ChapterOpener n="04" kicker="The label lottery" title={<>Five honest choices.<br /><em className="italic text-forest">{S.n_recipes} recipes.</em></>}>
        Anyone who builds a crime score has to make choices, and none of the ones below are wrong. So we tried every
        reasonable combination: {S.n_recipes} recipes, each ranking the same {S.n_npa} neighborhoods from the same reports.
      </ChapterOpener>

      {/* the headline numbers, as prose */}
      <div className="wrap px-5 pb-20 sm:px-8">
        <div className="grid gap-10 border-y border-ink-2/15 py-12 md:grid-cols-3">
          {[
            [S.ever_worst10, `neighborhoods land in the “worst 10%” under at least one recipe.`],
            [S.always_worst10, `land there under every one of the ${S.n_recipes}.`],
            [S.median_rank_range, "places: how far a typical neighborhood's rank moves between its best and worst recipe."],
          ].map(([n, t], i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.12 }}>
              <p className="tabular font-display text-8xl leading-none text-forest xl:text-9xl"><CountUp to={n as number} /></p>
              <p className="font-serif-body mt-3 text-lg leading-snug text-ink-2/80">{t}</p>
            </motion.div>
          ))}
        </div>
        <p className="mt-4 text-xs text-ink-3/55">
          The “worst 10%” is the {K} neighborhoods with the highest score under a recipe ({LATEST_YEAR} reports). It is a label a rating site
          might show, not a finding that a place is dangerous. Source: the project&apos;s Label Lottery (<code>d3_modeling/multiverse.py</code>), recomputed and checked for this page.
        </p>
      </div>

      {/* recipe builder */}
      <div className="wrap-wide px-5 pb-28 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-forest">Build a recipe</p>
            <p className="font-display mt-3 max-w-2xl text-4xl leading-tight sm:text-5xl">Make the choices yourself, or spin.</p>
          </div>
          <button
            onClick={spin} disabled={spinning}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-ink-3 disabled:opacity-70"
          >
            <motion.span animate={spinning ? { rotate: 360 } : { rotate: 0 }} transition={spinning ? { repeat: Infinity, duration: 0.5, ease: "linear" } : {}}>
              <Dices className="size-4" />
            </motion.span>
            Spin the lottery
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.4fr)] xl:gap-20 [&>*]:min-w-0">
          <div className="space-y-7">
            {CHOICES.map((c) => (
              <div key={c.dim}>
                <p className="font-serif-body text-xl text-ink">{c.q}</p>
                <Segmented
                  size="sm" className="mt-3 flex-wrap" value={recipe[c.dim]} onChange={(v) => set(c.dim, v)}
                  options={L.dims[c.dim].map((v) => ({ value: v, label: c.labels[v], disabled: c.dim === "smoothing" && v !== "raw" && recipe.denominator === "none" }))}
                />
                <p className="mt-2 text-xs text-ink-3/55">{c.help}</p>
              </div>
            ))}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Segmented size="sm" value={view} onChange={setView} options={[{ value: "recipe", label: "This recipe's “worst 10%”" }, { value: "odds", label: `Odds across all ${S.n_recipes}` }]} />
              <span className="tabular text-xs text-ink-3/55">Recipe {R.id}</span>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto mt-4 h-auto max-h-[74svh] w-full" role="img" aria-label="Map of neighborhoods flagged by the chosen recipe">
              <defs>
                <pattern id="lot-excl" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="5" height="5" fill="#F4F4EE" /><line x1="0" y1="0" x2="0" y2="5" stroke="#D3D3C9" strokeWidth="1.2" />
                </pattern>
              </defs>
              {paths.map((p) => (
                <path
                  key={p.id} d={p.d} className="npa-path cursor-pointer" fill={fill(p.id)}
                  stroke={p.id === focus ? "#171717" : "#F4F4EE"} strokeWidth={p.id === focus ? 2.5 : 0.5}
                  onClick={() => idx.has(p.id) && setFocus(p.id)}
                />
              ))}
            </svg>
            {view === "odds" ? (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-3/60">
                <span>Never labeled</span>
                <span className="h-2.5 w-6 rounded-l-full border border-ink-2/10 bg-[#EFEFE8]" />
                {ODDS_RAMP.slice(1).map((c) => <span key={c} className="h-2.5 w-6" style={{ background: c }} />)}
                <span>Labeled by every recipe</span>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div key={R.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="font-serif-body mt-3 space-y-2 text-lg text-ink-2/85">
                  <p>
                    This recipe labels {K} neighborhoods. <b className="text-ink">{contested}</b> of them are labeled by fewer than half of all recipes.
                  </p>
                  <p className="text-base text-ink-3/70">
                    Tested the same way on 2024 reports, it found <b className="text-ink">{Math.round(R.top10 * K)} of {K}</b> neighborhoods
                    with the most reliably reported crime in 2025 (rank agreement {fmt(R.spearman, 2)}).
                  </p>
                </motion.div>
              </AnimatePresence>
            )}
            <p className="mt-1 text-[11px] text-ink-3/50">Click any area to see how its label depends on the recipe.</p>

            <div className="mt-8 border-t border-ink-2/15 pt-6">
              <p className="font-display text-3xl">{label(fn)}</p>
              <p className="font-serif-body mt-2 text-lg leading-relaxed text-ink-2/85">
                Labeled “worst 10%” by <b className="text-ink">{Math.round(f.p * S.n_recipes)} of {S.n_recipes}</b> recipes.
                Its rank runs from <b className="text-ink">#{f.best}</b> to <b className="text-ink">#{f.worst}</b>
                {f.ever ? "" : ", never reaching the top tier"}. The choice that moves it most: <i>{influenceLabel}</i>.
              </p>
              <div className="relative mt-5 h-2 rounded-full bg-ink-2/10">
                <div className="absolute inset-y-0 rounded-full bg-lavender/70" style={{ left: `${(f.best / S.n_npa) * 100}%`, width: `${Math.max(((f.worst - f.best) / S.n_npa) * 100, 0.8)}%` }} />
                <div className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: `${(K / S.n_npa) * 100}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-[10px] text-ink-3/50"><span>#1</span><span>top-10% line (#{K})</span><span>#{S.n_npa}</span></div>
              <button onClick={() => { setExplorerA(focus); document.getElementById("ch-explorer")?.scrollIntoView({ behavior: "smooth" }); }} className={cn("mt-5 text-sm font-semibold text-forest hover:underline")}>
                Open {label(fn, true)} in the explorer →
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
