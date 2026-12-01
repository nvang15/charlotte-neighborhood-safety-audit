"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { Search, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { NPAS, NPA_BY_ID, label, type Npa } from "@/lib/data";

export function SectionHeader({
  eyebrow, title, children, dark = false, id,
}: { eyebrow: string; title: React.ReactNode; children?: React.ReactNode; dark?: boolean; id?: string }) {
  return (
    <div id={id} className="max-w-3xl">
      <p className={cn("text-xs font-semibold uppercase tracking-[0.18em]", dark ? "text-lime" : "text-forest")}>
        {eyebrow}
      </p>
      <h2 className={cn("font-display mt-3 text-4xl leading-[1.05] sm:text-5xl", dark ? "text-white" : "text-ink-2")}>
        {title}
      </h2>
      {children && (
        <div className={cn("mt-4 text-base leading-relaxed sm:text-lg", dark ? "text-mist/80" : "text-muted-foreground")}>
          {children}
        </div>
      )}
    </div>
  );
}

/** Pill segmented control with a sliding highlight. */
export function Segmented<T extends string>({
  value, onChange, options, size = "md", dark = false, className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; disabled?: boolean; title?: string }[];
  size?: "sm" | "md";
  dark?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      className={cn(
        "inline-flex rounded-full p-1",
        dark ? "bg-white/10 ring-1 ring-white/15" : "bg-secondary ring-1 ring-border",
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            disabled={o.disabled}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative rounded-full font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
              size === "sm" ? "px-3 py-1 text-xs" : "px-4 py-1.5 text-sm",
              active
                ? dark ? "text-ink-2" : "text-white"
                : dark ? "text-mist/80 hover:text-white" : "text-ink-3/70 hover:text-ink-2",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className={cn("absolute inset-0 rounded-full shadow-sm", dark ? "bg-white" : "bg-ink-3")}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative z-10 whitespace-nowrap">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Data provenance tag: makes it obvious whether a number is observed history or a forecast. */
export function KindTag({ kind, children, className }: { kind: "historical" | "forecast" | "whatif" | "live"; children?: React.ReactNode; className?: string }) {
  const styles = {
    historical: "bg-ink text-paper",
    forecast: "bg-forest-soft/50 text-ink ring-1 ring-forest/50",
    whatif: "bg-lavender-soft text-[#4B3C93] ring-1 ring-lavender/50",
    live: "bg-lime text-ink",
  }[kind];
  const text = { historical: "Historical", forecast: "Forecast", whatif: "What-if scenario", live: "Live API" }[kind];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide", styles, className)}>
      {kind === "live" && <span className="size-1.5 animate-pulse rounded-full bg-ink motion-reduce:animate-none" />}
      {children ?? text}
    </span>
  );
}

/** Searchable neighborhood picker. */
export function NpaPicker({
  value, onChange, accent = "blue", className,
}: { value: number; onChange: (id: number) => void; accent?: "blue" | "amber"; className?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const current = NPA_BY_ID.get(value)!;

  const results = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^npa\s*/, "");
    const list: Npa[] = s
      ? NPAS.filter((n) => String(n.npa).startsWith(s) || (n.name ?? "").toLowerCase().includes(s))
      : [...NPAS.filter((n) => n.name), ...NPAS.filter((n) => !n.name)];
    return list.slice(0, 60);
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);

  const pick = (id: number) => { onChange(id); setOpen(false); };

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        onClick={() => { setQ(""); setHi(0); setOpen((o) => !o); }}
        className="flex w-full items-center gap-3 rounded-xl border border-input bg-white px-3.5 py-2.5 text-left shadow-sm transition hover:border-lime"
      >
        <span className={cn("size-3 shrink-0 rounded-full", accent === "blue" ? "bg-forest" : "bg-lavender")} />
        <span className="min-w-0 flex-1 truncate font-medium text-ink-2">{label(current)}</span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </button>
      {open && (
        <div className="absolute z-40 mt-2 w-full min-w-64 overflow-hidden rounded-xl border bg-white shadow-xl">
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="size-4 text-muted-foreground" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => { setQ(e.target.value); setHi(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, results.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
                if (e.key === "Enter" && results[hi]) pick(results[hi].npa);
                if (e.key === "Escape") setOpen(false);
              }}
              placeholder="Search NPA number or name…"
              className="h-10 w-full bg-transparent text-sm outline-none"
            />
          </div>
          <ul className="max-h-72 overflow-y-auto py-1">
            {results.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No matching NPA</li>}
            {results.map((n, i) => (
              <li key={n.npa}>
                <button
                  onMouseEnter={() => setHi(i)}
                  onClick={() => pick(n.npa)}
                  className={cn(
                    "flex w-full items-center justify-between px-3 py-1.5 text-left text-sm",
                    i === hi && "bg-paper-2",
                    n.npa === value && "font-semibold text-forest",
                  )}
                >
                  <span>{label(n)}</span>
                  <span className="tabular text-xs text-muted-foreground">{n.population.toLocaleString()} residents</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="border-t bg-muted px-3 py-1.5 text-[11px] text-muted-foreground">
            NPAs are identified by number; only four have names in the project data.
          </p>
        </div>
      )}
    </div>
  );
}

export function Stat({ label, value, sub, className }: { label: string; value: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-xl border bg-white p-4", className)}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="tabular mt-1 text-2xl font-semibold tracking-tight text-ink-2">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Counts up to a value the first time it scrolls into view; shows the final value at once under reduced motion. */
export function CountUp({ to, decimals = 0, className }: { to: number; decimals?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView || reduce) return;
    const c = animate(0, to, { duration: 1.4, ease: [0.2, 0.7, 0.2, 1], onUpdate: setV });
    return () => c.stop();
  }, [inView, reduce, to]);
  const shown = reduce ? to : v;
  return <span ref={ref} className={className}>{shown.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</span>;
}

/** True below the md breakpoint. Server render assumes a wide screen; the client corrects after hydration. */
export function useNarrow() {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia("(max-width: 767px)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => false,
  );
}
