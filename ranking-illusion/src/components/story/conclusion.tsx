"use client";

import { motion } from "motion/react";
import { ArrowUp } from "lucide-react";
import { B0, EVAL, LATEST_YEAR, M2, META, N, NPA_BY_ID, RESEARCH, TOP_TIER, YEARS, fmt, label, rankMap, tierChanges } from "@/lib/data";
import { ChapterOpener } from "./chrome";

const LIMITS: [string, string][] = [
  ["Reported crime is not safety.", "Reports reflect policing, patrol intensity and people's willingness to call police, not just crime. Nothing here labels any neighborhood safe or unsafe."],
  ["There is no ground truth.", "A model that predicts reported crime well doesn't prove a score is “correct.” We show how rankings depend on method, not which places are dangerous."],
  ["Population and jobs are snapshots.", "Residents come from a single 2020 estimate and jobs from a single 2022 estimate, applied to every year. Shoppers, students and visitors aren't counted."],
  ["Small places are noisy.", "Areas under 500 residents are left out, and rates in small areas can still swing a lot on a handful of incidents."],
  ["The model has blind spots.", "It misses most in lower-income and job-heavy areas. That is a limit of the method, not a statement about those neighborhoods."],
  ["The crime groups are approximate.", "Which crimes count as “reliably reported” follows national survey patterns. Charlotte may differ, and boundary vintages weren't verified."],
  ["We never saw any app's real scores.", "Our app recipes are reconstructions of what each company says publicly, applied to Charlotte's neighborhoods. Formulas are proprietary, and we didn't look up the apps' actual Charlotte ratings."],
  ["Violent-crime results are offline.", "The violent-crime model was evaluated offline and isn't in the live prediction service. Its 2025 outcomes had already been looked at during the app backtest, so that test isn't perfectly blind."],
  ["The decoy comes from another project.", "Its accuracy figures are its authors'. We tested its neighborhood scores, not the model itself."],
  ["A forecast is not destiny.", "Predictions describe patterns in past reports, not causes, and not what will happen to anyone who lives there."],
];

export function Conclusion() {
  const t = (m: string) => EVAL.test2025.find((r) => r.model === m)!;
  const b0 = t(B0), m2 = t(M2);
  const pm = NPA_BY_ID.get(315)!, mp = NPA_BY_ID.get(392)!;

  const L = RESEARCH.lottery.summary;
  const bt = RESEARCH.backtest;
  const decoy = bt.rows.find((r) => r.kind === "decoy")!;
  const findings = [
    { n: `${L.ever_worst10} → ${L.always_worst10}`, t: "The recipe decides the label.", d: `Across ${L.n_recipes} reasonable score recipes built from the same reports, ${L.ever_worst10} neighborhoods land in the “worst 10%” at least once, but only ${L.always_worst10} land there every time. Switching from raw counts to per-resident rates alone changes ${tierChanges("raw", "rate")} of the ${TOP_TIER} labels.` },
    { n: `${fmt(b0.mae, 1)} → ${fmt(m2.mae, 1)}`, t: "Accounting for people predicts better.", d: `On the held-out year, our model's average miss was ${fmt(m2.mae, 1)} vehicle thefts, burglaries and robberies per 1,000 residents, against ${fmt(b0.mae, 1)} for the naive guess. It found ${Math.round(m2.top10 * TOP_TIER)} of the ${TOP_TIER} neighborhoods with the most such reports, against ${Math.round(b0.top10 * TOP_TIER)}. None of the scoring apps we reviewed publishes a test like this.` },
    { n: fmt(decoy.spearman_reliable!, 2), t: "Good statistics can answer the wrong question.", d: `A model reported to reach an AUC of 0.86 at predicting whether a report gets solved had a rank agreement of just ${fmt(decoy.spearman_reliable!, 2)} with actual reported crime once it was turned into a neighborhood score. Ask what a score measures before asking how accurate it is.` },
    { n: "2", t: "Two kinds of crime need two scores.", d: "The model that best predicts vehicle theft, burglary and robbery is not the best at serious violent crime, and the reverse. Blending them into one grade hides that. Even the better models are least accurate in lower-income and job-heavy neighborhoods. Every score decides whom it serves well: rated for whom?" },
  ];

  return (
    <section id="ch-conclusion" className="relative bg-[#F4F4EE] text-ink">
      <div className="h-32 bg-gradient-to-b from-white to-[#F4F4EE]" />
      <ChapterOpener n="08" kicker="What it means" title={<>A ranking is<br /><em className="italic text-forest">a choice.</em></>}>
        Every crime score picks what to count, what to divide by and what to compare against. Those picks are
        rarely shown, but they decide which neighborhoods carry the label.
      </ChapterOpener>

      <div className="mx-auto max-w-5xl space-y-24 px-5 pb-28 sm:px-8">
        {findings.map((f, i) => (
          <motion.div
            key={f.t} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-15%" }} transition={{ duration: 0.9 }}
            className="grid gap-6 border-t border-ink-2/15 pt-10 md:grid-cols-[1fr_1.3fr]"
          >
            <p className="tabular font-display text-7xl leading-none text-forest sm:text-8xl">{f.n}</p>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ink-3/50">Finding {i + 1}</p>
              <p className="font-display mt-3 text-4xl leading-tight">{f.t}</p>
              <p className="font-serif-body mt-4 text-xl leading-relaxed text-ink-2/75">{f.d}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* places behind the numbers */}
      <div className="grid md:grid-cols-2">
        {[
          { img: "/img/plaza-midwood.jpg", n: pm, credit: "“Plaza Midwood Historic District Sign” by RoxylovesHistory, CC BY-SA 4.0, via Wikimedia Commons" },
          { img: "/img/myers-park.jpg", n: mp, credit: "“MyersPark.jpg” by Transderm, CC BY-SA 3.0, via Wikimedia Commons" },
        ].map((p) => (
          <figure key={p.img} className="relative h-[70svh] min-h-[420px] overflow-hidden bg-ink">
            <motion.img
              src={p.img} alt={label(p.n)}
              initial={{ scale: 1.15 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ duration: 2.4, ease: "easeOut" }}
              className="duotone absolute inset-0 h-full w-full object-cover opacity-70"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-forest/20 mix-blend-multiply" />
            <figcaption className="absolute inset-x-0 bottom-0 p-8 text-white sm:p-12">
              <p className="font-display text-5xl">{label(p.n, true)}</p>
              <p className="tabular mt-3 text-sm text-mist/80">
                NPA {p.n.npa} · #{rankMap("raw").get(p.n.npa)} by raw count · #{rankMap("rate").get(p.n.npa)} per resident · #{rankMap("forecast").get(p.n.npa)} by forecast
              </p>
              <p className="mt-4 max-w-md text-[10px] leading-snug text-mist/45">{p.credit}</p>
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="font-display bg-ink px-5 py-16 text-center text-3xl text-white sm:text-5xl">
        Behind every rank is a place where people live.
      </p>

      {/* limitations */}
      <div className="wrap px-5 py-28 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-forest">Limitations</p>
        <p className="font-display mt-4 max-w-3xl text-5xl leading-tight sm:text-6xl">What these numbers can&apos;t tell you.</p>
        <dl className="mt-16 grid gap-x-16 gap-y-12 md:grid-cols-2">
          {LIMITS.map(([h, d], i) => (
            <motion.div key={h} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 2) * 0.1 }}>
              <dt className="font-display text-3xl">{h}</dt>
              <dd className="font-serif-body mt-2 text-lg leading-relaxed text-ink-2/70">{d}</dd>
            </motion.div>
          ))}
        </dl>
      </div>

      <footer className="bg-ink px-5 py-20 text-mist/60 sm:px-8">
        <div className="wrap grid gap-12 md:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="font-display text-4xl text-white">Rated for Whom?</p>
            <p className="mt-2 text-sm">Auditing Neighborhood Safety Scores in Charlotte · Data Science III group project</p>
            <a href="#top" className="mt-8 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm text-white ring-1 ring-white/20 hover:bg-white/10">
              <ArrowUp className="size-4" /> Back to the beginning
            </a>
          </div>
          <div className="space-y-4 text-sm leading-relaxed [overflow-wrap:anywhere]">
            <p><b className="text-white">Data.</b> Charlotte-Mecklenburg Police Department incident reports, {YEARS[0]}–{LATEST_YEAR}, aggregated to {N} Neighborhood Profile Areas with at least 500 residents (unfounded and non-criminal records removed). Population, jobs and area from the City of Charlotte Quality of Life profiles.</p>
            <p><b className="text-white">Model.</b> Results come from the project&apos;s D3 evaluation (<code>d3_modeling/results/</code>), the violent-crime evaluation (<code>d3_modeling/results/violent/</code>) and the app backtest (<code>app_comparison/</code>), each reproduced from raw data by <code>npm run data</code> (see <code>VERIFICATION.md</code>). Forecasts come from the group&apos;s deployed prediction service (model {META.forecast.model_sha256}), saved on {new Date(META.forecast.fetched_at_utc).toLocaleDateString("en-US", { dateStyle: "medium" })} and queried live in Chapter 07.</p>
            <p><b className="text-white">Honesty notes.</b> No simulated data is used. Numbers you edit in Chapter 07 are labeled as a what-if scenario. Historical reports and forecasts are always labeled separately.</p>
            <p className="text-xs text-mist/40">Prototype for team review. Not affiliated with CMPD, the City of Charlotte or any rating website. Photos: Wikimedia Commons, CC BY-SA (credited above).</p>
          </div>
        </div>
      </footer>
    </section>
  );
}
