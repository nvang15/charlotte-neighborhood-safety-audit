"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Scrollytelling step: reports when it crosses the middle band of the viewport.
 * The parent keeps the active index and renders a sticky graphic beside the steps.
 */
export function Step({
  index, onEnter, children, className, last = false,
}: { index: number; onEnter: (i: number) => void; children: React.ReactNode; className?: string; last?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) onEnter(index); },
      { rootMargin: "-35% 0px -35% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [index, onEnter]);
  return (
    <div data-step={index} className={cn("flex items-center", last ? "min-h-[80vh]" : "min-h-[95vh]", className)}>
      <div ref={ref}>{children}</div>
    </div>
  );
}

/** Small text panel that floats over / beside the sticky graphic. */
export function StepCard({ children, dark = false, className }: { children: React.ReactNode; dark?: boolean; className?: string }) {
  return (
    <div
      className={cn(
        "font-serif-body max-w-md rounded-2xl p-6 text-lg leading-relaxed shadow-2xl backdrop-blur-md md:p-5 md:text-lg lg:p-7 lg:text-xl",
        dark ? "bg-ink/80 text-paper-2 ring-1 ring-white/10" : "bg-white/90 text-ink-2 ring-1 ring-ink-2/5",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function useActiveStep(initial = 0) {
  const [active, setActive] = useState(initial);
  return [active, setActive] as const;
}
