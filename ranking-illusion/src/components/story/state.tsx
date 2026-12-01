"use client";

import { createContext, useContext, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { CHALLENGE_PAIRS, NPAS, NPA_BY_ID, count25 } from "@/lib/data";
import { STREETVIEW_ENABLED, findPanorama } from "./street-view";

/** Round index for the random matchup (the curated rounds are 0..CHALLENGE_PAIRS.length - 1). */
export const RANDOM_ROUND = -1;

/**
 * Two different neighborhoods drawn uniformly from the 453 NPAs. A is the one with more reported crimes
 * (vehicle theft, burglary, robbery, 2025), matching the challenge's framing; ties keep the draw order.
 */
function orderPair(a: number, b: number): [number, number] {
  const [x, y] = [NPA_BY_ID.get(a)!, NPA_BY_ID.get(b)!];
  return count25(y) > count25(x) ? [b, a] : [a, b];
}

/** Most neighborhoods checked per draw: bounds the Street View requests a single click can spend. */
const MAX_CHECKS = 12;

/**
 * Like the uniform draw, but only neighborhoods with an outdoor Street View panorama inside their own boundary
 * are eligible (checked via the cached findPanorama, so the panels reuse the lookup). Ineligible neighborhoods
 * are skipped and another is drawn. Returns null if the check budget runs out. If the Maps API itself fails,
 * falls back to an unchecked draw so the panels report the real error.
 */
async function drawRandomPair(): Promise<[number, number] | null> {
  const randomNpa = (skip: Set<number>) => {
    for (;;) { const n = NPAS[Math.floor(Math.random() * NPAS.length)].npa; if (!skip.has(n)) return n; }
  };
  if (!STREETVIEW_ENABLED) { const a = randomNpa(new Set()); return orderPair(a, randomNpa(new Set([a]))); }
  const tried = new Set<number>();
  const ok: number[] = [];
  try {
    while (ok.length < 2 && tried.size < MAX_CHECKS) {
      const batch = Array.from({ length: Math.min(2 - ok.length, MAX_CHECKS - tried.size) }, () => {
        const n = randomNpa(tried); tried.add(n); return n;
      });
      const found = await Promise.all(batch.map(findPanorama));
      batch.forEach((n, k) => found[k] && ok.length < 2 && ok.push(n));
    }
  } catch {
    const a = randomNpa(new Set()); return orderPair(a, randomNpa(new Set([a])));
  }
  return ok.length === 2 ? orderPair(ok[0], ok[1]) : null;
}

type Choice = "A" | "B" | null;
type StoryState = {
  pairIndex: number;
  pair: [number, number];
  isRandom: boolean;
  newRandomPair: () => void;
  choice: Choice;
  choose: (c: Choice) => void;
  nextPair: () => void;
  setPair: (i: number) => void;
  explorerA: number;
  explorerB: number | null;
  setExplorerA: (id: number) => void;
  setExplorerB: (id: number | null) => void;
};

const Ctx = createContext<StoryState | null>(null);

export function StoryProvider({ children }: { children: React.ReactNode }) {
  const [pairIndex, setPairIndex] = useState(0);
  const [randomPair, setRandomPair] = useState<[number, number] | null>(null);
  const [choice, setChoice] = useState<Choice>(null);
  const drawing = useRef(false);
  const [explorerA, setExplorerA] = useState(3);
  const [explorerB, setExplorerB] = useState<number | null>(null);
  return (
    <Ctx.Provider
      value={{
        pairIndex,
        pair: pairIndex === RANDOM_ROUND && randomPair ? randomPair : CHALLENGE_PAIRS[Math.max(pairIndex, 0)],
        isRandom: pairIndex === RANDOM_ROUND,
        newRandomPair: () => {
          if (drawing.current) return; // ignore repeat clicks while a draw is being checked
          drawing.current = true;
          drawRandomPair()
            .then((p) => { if (p) { setRandomPair(p); setPairIndex(RANDOM_ROUND); setChoice(null); } })
            .finally(() => { drawing.current = false; });
        },
        choice,
        choose: setChoice,
        nextPair: () => { setPairIndex((i) => (i + 1) % CHALLENGE_PAIRS.length); setChoice(null); },
        setPair: (i: number) => { setPairIndex(i); setChoice(null); },
        explorerA, explorerB, setExplorerA, setExplorerB,
      }}
    >
      {/* honour the operating system's reduced-motion setting for every motion component */}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </Ctx.Provider>
  );
}

export function useStory() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStory outside StoryProvider");
  return v;
}
