"use client";

import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { LATEST_YEAR, N, NPA_BY_ID, count25, fmt, label, rankMap, rate25, type Npa } from "@/lib/data";
import { shapePath } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { ChapterOpener } from "./chrome";
import { Step, StepCard } from "./scrolly";
import { SIDE } from "./challenge";
import { useStory } from "./state";

export function Reveal() {
  const { pair, choice } = useStory();
  const [step, setStep] = useState(0);
  const onEnter = useCallback((i: number) => setStep(i), []);
  const A = NPA_BY_ID.get(pair[0])!, B = NPA_BY_ID.get(pair[1])!;
  const rA = rate25(A), rB = rate25(B), cA = count25(A), cB = count25(B);
  const flips = rB > rA; // the curated pairs always flip; a random matchup may not
  const rawA = rankMap("raw").get(A.npa)!, rawB = rankMap("raw").get(B.npa)!;
  const rateA = rankMap("rate").get(A.npa)!, rateB = rankMap("rate").get(B.npa)!;
  const higherRate = rA === rB ? null : flips ? "B" : "A";
  // rank 1 = most reported, so a larger rank number means the neighborhood moved down the list
  const move = (from: number, to: number) => (to > from ? <>falls from <b>#{from}</b> to <b>#{to}</b></> : to < from ? <>climbs from <b>#{from}</b> to <b>#{to}</b></> : <>stays at <b>#{from}</b></>);
  const Aname = <b style={{ color: SIDE.A.dark }}>A</b>, Bname = <b style={{ color: SIDE.B.dark }}>B</b>;
  // "4.7× A's" when the rates differ clearly; both numbers when they are nearly equal; plain words when one is zero
  const times = (hi: number, lo: number, loName: string) =>
    lo === 0 ? <><b>higher</b>; {loName}&apos;s is zero</>
      : fmt(hi / lo, 1) === "1.0" ? <>only slightly higher (<b>{fmt(hi, 1)}</b> vs <b>{fmt(lo, 1)}</b> per 1,000 residents)</>
        : <><b>{fmt(hi / lo, 1)}×</b> {loName}&apos;s</>;

  const steps: React.ReactNode[] = [
    <>
      Here&apos;s what you saw. {Aname} had <b>{cA}</b> reported crimes.{" "}
      {Bname} had <b>{cB}</b>.{" "}
      {cB === 0 ? <>By that count, B had none at all.</> : cA === cB ? <>By that count, they look the same.</> : <>By that count, A looks about {fmt(cA / cB, 1)} times worse.</>}
      {choice && <> You picked <b style={{ color: SIDE[choice].dark }}>{choice}</b>.</>}
    </>,
    <>
      Now meet the people who live there. Each dot is <b>100 residents</b>. Neighborhood A is home to{" "}
      <b>{fmt(A.population)}</b> people. Neighborhood B has <b>{fmt(B.population)}</b>.
    </>,
    <>
      A <em>rate</em> asks how often crime is reported for every 1,000 residents.{" "}
      {cA === cB && rA !== rB ? (
        <>Divide, and they separate: {flips ? "B" : "A"}&apos;s rate is {flips ? times(rB, rA, "A") : times(rA, rB, "B")}. Same count, different number of residents.{" "}</>
      ) : flips ? (
        <>Divide, and the picture flips: B&apos;s rate is {times(rB, rA, "A")}.{" "}</>
      ) : rA === rB ? (
        <>Divide, and they come out the same: <b>{fmt(rA, 1)}</b> per 1,000 residents each.{" "}</>
      ) : (
        <>Divide, and this time the order holds: A&apos;s rate is {times(rA, rB, "B")}. Raw counts don&apos;t always mislead, but the count alone can&apos;t tell you when.{" "}</>
      )}
      {cA !== cB && flips && choice === "A" && <>If you picked A, the raw count steered you there. That&apos;s the trap.</>}
      {cA !== cB && flips && choice === "B" && <>You picked B. Good instinct: per resident, B is the one with more reported crime.</>}
      {cA !== cB && !flips && higherRate === "A" && choice === "A" && <>You picked A, and per resident A also has more reported crime.</>}
      {cA !== cB && !flips && higherRate === "A" && choice === "B" && <>You picked B, but per resident A has more reported crime too.</>}
      {cA === cB && higherRate && choice && <>You picked {choice}; per resident, {higherRate} has more reported crime.</>}
    </>,
    <>
      Across all {N} Charlotte neighborhoods, <b style={{ color: SIDE.A.dark }}>{label(A, true)}</b> {move(rawA, rateA)}.{" "}
      <b style={{ color: SIDE.B.dark }}>{label(B, true)}</b> {move(rawB, rateB)}.{" "}
      {rawA === rateA && rawB === rateB ? <>Same reports, same order this time.</> : <>Same reports. Different story.</>}
    </>,
    <>
      But per resident isn&apos;t the whole truth either. A has <b>{fmt(A.jobs)}</b> jobs. B has <b>{fmt(B.jobs)}</b>.
      Workers, shoppers and visitors are there too, and they don&apos;t count as residents. So which measurement is
      right? Let&apos;s look at the whole city.
    </>,
  ];

  return (
    <section id="ch-reveal" className="relative bg-ink text-white">
      <div className="h-32 bg-gradient-to-b from-[#F4F4EE] to-ink" />
      <ChapterOpener dark n="02" kicker="The missing number" title={<>Crime needs<br /><em className="italic text-lime">a denominator.</em></>}>
        A count tells you how many crimes were reported. It doesn&apos;t tell you how many people they happened among.
      </ChapterOpener>

      <div className="relative">
        {/* sticky graphic */}
        <div className="sticky top-0 flex h-[100svh] items-start pt-20 md:items-center md:pt-0">
          <div className="wrap-wide px-4 sm:px-8 md:pl-[34%] lg:pl-[30%]">
            <div className="grid grid-cols-2 gap-3 sm:gap-6 xl:gap-10">
              <Panel side="A" n={A} step={step} max={{ count: Math.max(count25(A), count25(B)), rate: Math.max(rate25(A), rate25(B)) }} raw={rawA} rate={rateA} />
              <Panel side="B" n={B} step={step} max={{ count: Math.max(count25(A), count25(B)), rate: Math.max(rate25(A), rate25(B)) }} raw={rawB} rate={rateB} />
            </div>
          </div>
        </div>

        {/* steps */}
        <div className="relative z-10 -mt-[100svh] wrap-wide px-4 sm:px-8">
          {steps.map((s, i) => (
            <Step key={i} index={i} onEnter={onEnter} last={i === steps.length - 1} className="items-end pb-10 md:items-center md:pb-0">
              <StepCard dark className="md:max-w-[15rem] lg:max-w-[18rem] xl:max-w-sm">{s}</StepCard>
            </Step>
          ))}
        </div>
      </div>
      <div className="h-24" />
    </section>
  );
}

function Panel({
  side, n, step, max, raw, rate,
}: { side: "A" | "B"; n: Npa; step: number; max: { count: number; rate: number }; raw: number; rate: number }) {
  const color = SIDE[side].dark; // dark-surface variant (validated against the ink background)
  const showRate = step >= 2;
  const value = showRate ? rate25(n) : step === 1 ? n.population : count25(n);
  const unit = showRate ? "reported per 1,000 residents" : step === 1 ? "residents" : `reported crimes, ${LATEST_YEAR}`;
  const denom = showRate ? max.rate : max.count;
  const barPct = denom > 0 ? (showRate ? rate25(n) : count25(n)) / denom : 0; // 0/0 when both have no reports
  const dots = Math.max(1, Math.round(n.population / 100));
  const named = step >= 3;

  return (
    <div className="rounded-[1.25rem] bg-white/[0.04] p-4 ring-1 ring-white/10 sm:p-7 xl:p-10">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-mist/50">Neighborhood</p>
          <AnimatePresence mode="wait">
            <motion.p
              key={named ? "n" : "a"}
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              className="mt-1 truncate text-sm font-medium text-white sm:text-base"
            >
              {named ? label(n) : `Neighborhood ${side}`}
            </motion.p>
          </AnimatePresence>
        </div>
        <svg viewBox="0 0 60 60" className="hidden size-10 shrink-0 sm:block sm:size-12" aria-hidden>
          <path d={shapePath(n.npa, 60)} fill={color} fillOpacity={0.15} stroke={color} strokeWidth={1.2} />
        </svg>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step >= 2 ? "rate" : step}
          initial={{ opacity: 0, y: 16, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -16, filter: "blur(6px)" }} transition={{ duration: 0.45 }}
          className="mt-5"
        >
          <p className="tabular font-display text-5xl leading-none sm:text-7xl xl:text-8xl" style={{ color }}>
            {showRate ? fmt(value, 1) : fmt(value)}
          </p>
          <p className="mt-2 text-xs text-mist/60 sm:text-sm">{unit}</p>
        </motion.div>
      </AnimatePresence>

      {/* bar: count or rate, shared scale across the two neighborhoods */}
      <div className={cn("mt-5 h-2 rounded-full bg-white/10 transition-opacity", step === 1 && "opacity-30")}>
        <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${barPct * 100}%` }} transition={{ type: "spring", stiffness: 80, damping: 18 }} />
      </div>

      {/* residents as dots */}
      <div className="mt-5 min-h-[7.5rem] sm:min-h-[9rem]">
        <AnimatePresence>
          {step >= 1 && step < 3 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-wrap gap-[3px] sm:gap-1">
              {Array.from({ length: dots }).map((_, i) => (
                <motion.span
                  key={i}
                  initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: i * 0.006, type: "spring", stiffness: 300, damping: 20 }}
                  className="size-[6px] rounded-full bg-mist/70 sm:size-2 xl:size-2.5"
                />
              ))}
            </motion.div>
          )}
          {step >= 3 && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-mist/50">Citywide rank · #1 = most reported</p>
              <div className="relative mt-6 h-1.5 rounded-full bg-white/10">
                <span className="absolute -top-5 left-0 text-[10px] text-mist/40">#1</span>
                <span className="absolute -top-5 right-0 text-[10px] text-mist/40">#{N}</span>
                <motion.span
                  className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ring-ink"
                  style={{ background: color }}
                  initial={{ left: `${(raw / N) * 100}%` }} animate={{ left: `${(rate / N) * 100}%` }}
                  transition={{ delay: 0.4, duration: 1.6, ease: [0.6, 0, 0.2, 1] }}
                />
                <span className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/40" style={{ left: `${(raw / N) * 100}%` }} />
              </div>
              <p className="tabular mt-4 text-sm text-mist/80">
                <span className="text-mist/50">#{raw} by count</span> → <b className="text-white">#{rate} per resident</b>
              </p>
              {step >= 4 && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="tabular mt-3 text-sm text-mist/80">
                  {fmt(n.jobs)} jobs · {fmt(n.jobs / n.population, 1)} per resident
                </motion.p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {step >= 1 && step < 3 && <p className="mt-2 text-[10px] text-mist/40">● = 100 residents</p>}
    </div>
  );
}
