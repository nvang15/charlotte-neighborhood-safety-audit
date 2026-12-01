"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

export const CHAPTERS = [
  { id: "ch-challenge", n: "01", title: "The first impression" },
  { id: "ch-reveal", n: "02", title: "The missing number" },
  { id: "ch-illusion", n: "03", title: "The ranking illusion" },
  { id: "ch-lottery", n: "04", title: "The label lottery" },
  { id: "ch-model", n: "05", title: "Can a model do better?" },
  { id: "ch-apps", n: "06", title: "How the apps score you" },
  { id: "ch-explorer", n: "07", title: "Your neighborhood" },
  { id: "ch-conclusion", n: "08", title: "What it means" },
] as const;

/**
 * Chapter progress: one segment per chapter that fills as you read it, plus the current chapter's name.
 * Hidden over the landing screen. Segments are links, so the bar doubles as navigation.
 */
export function StoryChrome() {
  const [fill, setFill] = useState<number[]>(() => CHAPTERS.map(() => 0));
  const [current, setCurrent] = useState(-1);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const mid = window.innerHeight * 0.35;
      const els = CHAPTERS.map((ch) => document.getElementById(ch.id));
      let cur = -1;
      const f = els.map((el, i) => {
        if (!el) return 0;
        const r = el.getBoundingClientRect();
        if (r.top <= mid) cur = i;
        return Math.min(1, Math.max(0, (mid - r.top) / Math.max(r.height, 1)));
      });
      setFill(f);
      setCurrent(cur);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);

  const cur = current >= 0 ? CHAPTERS[current] : null;
  return (
    <AnimatePresence>
      {cur && (
        <motion.header
          initial={{ y: -48, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -48, opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}
          className="fixed inset-x-0 top-0 z-50"
        >
          <nav aria-label="Chapters" className="flex h-1.5 gap-[3px] bg-ink/70 backdrop-blur-sm">
            {CHAPTERS.map((ch, i) => (
              <a key={ch.id} href={`#${ch.id}`} title={`${ch.n} · ${ch.title}`} className="group relative h-full flex-1 bg-white/15">
                <span className="absolute inset-y-0 left-0 bg-lime transition-[width] duration-150 ease-out" style={{ width: `${fill[i] * 100}%` }} />
                <span className="absolute inset-0 bg-white/0 transition group-hover:bg-white/30" />
              </a>
            ))}
          </nav>
          <div className="wrap-wide flex items-center justify-between gap-3 px-4 pt-3 sm:px-6">
            <a href="#top" className="font-display whitespace-nowrap rounded-full bg-ink/85 px-4 py-1.5 text-base text-paper ring-1 ring-white/10 backdrop-blur-md transition hover:bg-ink">
              Rated for Whom?
            </a>
            <div className="relative">
              <button
                onClick={() => setOpen((o) => !o)} aria-expanded={open}
                className="flex max-w-[62vw] items-center gap-2.5 whitespace-nowrap rounded-full bg-ink/85 py-1.5 pl-2 pr-4 text-xs text-mist ring-1 ring-white/10 backdrop-blur-md transition hover:bg-ink"
              >
                <span className="tabular rounded-full bg-lime px-2 py-0.5 text-[11px] font-semibold text-ink">{cur.n} / {String(CHAPTERS.length).padStart(2, "0")}</span>
                <AnimatePresence mode="wait">
                  <motion.span className="truncate" key={cur.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}>
                    {cur.title}
                  </motion.span>
                </AnimatePresence>
              </button>
              <AnimatePresence>
                {open && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                    className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl bg-ink/95 p-2 text-sm text-mist ring-1 ring-white/10 backdrop-blur-lg"
                  >
                    {CHAPTERS.map((ch, i) => (
                      <a
                        key={ch.id} href={`#${ch.id}`} onClick={() => setOpen(false)}
                        className={cn("flex items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-white/10", i === current && "bg-white/10 text-white")}
                      >
                        <span className="tabular w-6 text-lime">{ch.n}</span>
                        <span className="flex-1">{ch.title}</span>
                        <span className="h-1 w-10 overflow-hidden rounded-full bg-white/15"><span className="block h-full bg-lime" style={{ width: `${fill[i] * 100}%` }} /></span>
                      </a>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.header>
      )}
    </AnimatePresence>
  );
}

/** Full-width chapter opener. */
export function ChapterOpener({
  n, kicker, title, children, dark = false,
}: { n: string; kicker: string; title: React.ReactNode; children?: React.ReactNode; dark?: boolean }) {
  return (
    <div className="mx-auto max-w-5xl px-5 pt-32 pb-16 sm:px-8 sm:pt-40">
      <motion.div
        initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-15%" }}
        transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
      >
        <p className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold uppercase tracking-[0.28em]", dark ? "text-lime" : "text-forest")}>
          <span className="tabular whitespace-nowrap">Chapter {n}</span>
          <span className={cn("hidden h-px w-12 sm:block", dark ? "bg-lime/40" : "bg-forest/30")} />
          <span className="whitespace-nowrap">{kicker}</span>
        </p>
        <h2 className={cn("font-display mt-6 text-5xl leading-[0.98] sm:text-7xl lg:text-8xl", dark ? "text-white" : "text-ink")}>
          {title}
        </h2>
        {children && (
          <div className={cn("font-serif-body mt-8 max-w-2xl text-xl leading-relaxed sm:text-2xl", dark ? "text-mist/80" : "text-ink-3/80")}>
            {children}
          </div>
        )}
      </motion.div>
    </div>
  );
}

/** Paragraph that fades up as it enters. */
export function Prose({ children, dark = false, className }: { children: React.ReactNode; dark?: boolean; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 0.8 }}
      className={cn("font-serif-body mx-auto max-w-2xl px-5 text-xl leading-[1.7] sm:px-0 sm:text-[1.4rem]", dark ? "text-mist/85" : "text-ink-2/85", className)}
    >
      {children}
    </motion.div>
  );
}
