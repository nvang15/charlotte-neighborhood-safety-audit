"use client";

import { createContext, useContext, useState } from "react";
import { MotionConfig } from "motion/react";
import { CHALLENGE_PAIRS, NPAS, count25 } from "@/lib/data";

/** Round index for the random matchup (the curated rounds are 0..CHALLENGE_PAIRS.length - 1). */
export const RANDOM_ROUND = -1;

/**
 * Two different neighborhoods drawn uniformly from the 453 NPAs. A is the one with more reported crimes
 * (vehicle theft, burglary, robbery, 2025), matching the challenge's framing; ties keep the draw order.
 */
function drawRandomPair(): [number, number] {
  const i = Math.floor(Math.random() * NPAS.length);
  let j = Math.floor(Math.random() * (NPAS.length - 1));
  if (j >= i) j += 1;
  const [x, y] = [NPAS[i], NPAS[j]];
  return count25(y) > count25(x) ? [y.npa, x.npa] : [x.npa, y.npa];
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
  const [explorerA, setExplorerA] = useState(3);
  const [explorerB, setExplorerB] = useState<number | null>(null);
  return (
    <Ctx.Provider
      value={{
        pairIndex,
        pair: pairIndex === RANDOM_ROUND && randomPair ? randomPair : CHALLENGE_PAIRS[Math.max(pairIndex, 0)],
        isRandom: pairIndex === RANDOM_ROUND,
        newRandomPair: () => { setRandomPair(drawRandomPair()); setPairIndex(RANDOM_ROUND); setChoice(null); },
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
