"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowRight, Check, Shuffle } from "lucide-react";
import { CHALLENGE_PAIRS, LATEST_YEAR, NPA_BY_ID, count25 } from "@/lib/data";
import { C } from "@/lib/palette";
import { cn } from "@/lib/utils";
import { ChapterOpener } from "./chrome";
import { STREETVIEW_CAPTION, StreetView } from "./street-view";
import { useStory } from "./state";

/** Neighborhood identity colours (always paired with the letters A and B). */
export const SIDE = {
  A: { color: C.a, dark: C.aDark },
  B: { color: C.b, dark: C.bDark },
} as const;

export function Challenge() {
  const { pair, choice, choose, setPair, pairIndex, isRandom, newRandomPair } = useStory();

  return (
    <section id="ch-challenge" className="relative bg-paper text-ink">
      <ChapterOpener n="01" kicker="The first impression" title={<>Two neighborhoods.<br /><em className="italic text-forest">One number each.</em></>}>
        Most crime maps show you one thing: how many crimes were reported. So let&apos;s start there. Here are two real
        Charlotte neighborhoods, as you&apos;d see them from the street, and the number of vehicle thefts, burglaries and
        robberies reported in each during {LATEST_YEAR}.
      </ChapterOpener>

      <div className="wrap-wide px-3 pb-10 sm:px-8">
        {/* rounds */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {CHALLENGE_PAIRS.map((_, i) => (
              <button
                key={i} onClick={() => setPair(i)} aria-pressed={i === pairIndex}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-semibold transition",
                  i === pairIndex ? "bg-ink text-paper" : "text-ink/60 ring-1 ring-ink/15 hover:bg-ink/5 hover:text-ink",
                )}
              >
                Round {i + 1}
              </button>
            ))}
            <button
              onClick={newRandomPair} aria-pressed={isRandom}
              title={isRandom ? "Draw two different neighborhoods" : "Two neighborhoods drawn at random from all 453"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition",
                isRandom ? "bg-ink text-paper hover:bg-ink-3" : "text-ink/60 ring-1 ring-ink/15 hover:bg-ink/5 hover:text-ink",
              )}
            >
              <Shuffle className="size-3.5" />
              {isRandom ? "New matchup" : "Random matchup"}
            </button>
          </div>
          <p className="text-xs text-ink/55">{isRandom ? "Two of Charlotte's 453 neighborhoods, drawn at random. A is the one with more reported crimes. " : ""}Street names are hidden until the reveal. Drag to look around.</p>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={`${pairIndex}-${pair[0]}-${pair[1]}`}
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
            className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5"
          >
            {(["A", "B"] as const).map((side, i) => {
              const n = NPA_BY_ID.get(pair[i])!;
              const picked = choice === side;
              const other = choice !== null && !picked;
              return (
                <div key={side} className={cn("transition-opacity duration-500", other && "opacity-55")}>
                  <div className="rounded-[1.25rem] transition-[outline-color] duration-300" style={{ outline: `4px solid ${picked ? SIDE[side].color : "transparent"}`, outlineOffset: 4 }}>
                  <StreetView
                    npa={n.npa} hideLabels accent={SIDE[side].dark}
                    className="h-[48svh] min-h-[320px] rounded-[1.25rem] md:h-[62svh]"
                    label={
                      <div className="flex items-start justify-between gap-4 text-white">
                        <span className="font-display text-6xl leading-none sm:text-7xl" style={{ color: SIDE[side].dark }}>{side}</span>
                        <div className="text-right">
                          <p className="tabular font-display text-6xl leading-none drop-shadow sm:text-8xl">{count25(n)}</p>
                          <p className="mt-1 text-xs text-white/80 sm:text-sm">reported crimes, {LATEST_YEAR}</p>
                        </div>
                      </div>
                    }
                  />
                  </div>
                  <motion.button
                    onClick={() => choose(side)} whileTap={{ scale: 0.98 }} aria-pressed={picked}
                    className={cn(
                      "mt-3 flex w-full items-center justify-between gap-3 rounded-full px-6 py-4 text-left text-base font-semibold transition",
                      picked ? "text-white" : "bg-ink/[0.06] text-ink hover:bg-ink hover:text-paper",
                    )}
                    style={picked ? { background: SIDE[side].color } : undefined}
                  >
                    <span>{picked ? `You picked ${side}` : `${side} has the higher crime rate`}</span>
                    {picked ? <Check className="size-5" /> : <ArrowRight className="size-5" />}
                  </motion.button>
                </div>
              );
            })}
          </motion.div>
        </AnimatePresence>
        <p className="font-serif-body mt-6 text-center text-lg italic text-ink/75">{STREETVIEW_CAPTION}</p>
        <p className="mt-2 text-center text-xs text-ink/50">
          Crimes counted: vehicle theft, burglary and robbery, the offenses victims almost always report to police. Street View imagery © Google.
        </p>
      </div>

      <div className="wrap-text px-5 pb-28 pt-10 text-center sm:px-8">
        <p className="font-display text-4xl leading-tight sm:text-6xl">
          {choice ? <>Hold that thought.</> : <>Which one has the higher <em className="italic">crime rate</em>?</>}
        </p>
        <AnimatePresence>
          {choice && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-6">
              <p className="font-serif-body text-xl text-ink/75">
                You picked <b style={{ color: SIDE[choice].color }}>Neighborhood {choice}</b>. There&apos;s one number missing,
                and it {isRandom ? "may change" : "changes"} the answer.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <a href="#ch-reveal" className="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-semibold text-paper transition hover:gap-3">
                  Reveal the missing number <ArrowDown className="size-4" />
                </a>
                <button onClick={newRandomPair} className="inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-ink ring-1 ring-ink/15 transition hover:bg-ink/5">
                  <Shuffle className="size-4" /> {isRandom ? "Another random matchup" : "Try a random matchup"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
