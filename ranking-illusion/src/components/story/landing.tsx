"use client";

import { useMemo } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowDown } from "lucide-react";
import { cityPaths } from "@/lib/geo";
import { LATEST_YEAR, N, NPA_BY_ID, YEARS } from "@/lib/data";

const W = 900, H = 980;

export function Landing() {
  const paths = useMemo(() => cityPaths(W, H, 20), []);
  const { scrollY } = useScroll();
  const mapY = useTransform(scrollY, [0, 900], [0, 160]);
  const mapScale = useTransform(scrollY, [0, 900], [1, 1.12]);
  const textY = useTransform(scrollY, [0, 900], [0, -120]);
  const fade = useTransform(scrollY, [0, 600], [1, 0]);

  // ripple the drawing outward from the centre of the city
  const [cx, cy] = [W * 0.5, H * 0.5];
  const maxR = Math.hypot(cx, cy);
  const lights = useMemo(() => {
    const max = Math.max(...paths.map((p) => NPA_BY_ID.get(p.id)?.counts[String(LATEST_YEAR)][0] ?? 0));
    return paths
      .map((p) => ({ ...p, v: NPA_BY_ID.get(p.id)?.counts[String(LATEST_YEAR)][0] ?? 0 }))
      .filter((p) => p.v > 0 && Number.isFinite(p.c[0]))
      .map((p) => ({ ...p, r: 1.2 + Math.sqrt(p.v / max) * 7 }));
  }, [paths]);

  return (
    <section id="top" className="relative h-[100svh] min-h-[640px] overflow-hidden bg-ink text-white">
      {/* the city */}
      <motion.div style={{ y: mapY, scale: mapScale }} className="absolute inset-0 flex items-center justify-center lg:justify-end">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-[118%] w-auto max-w-none opacity-90 lg:mr-[-4vw] lg:h-[112%]"
          aria-label="Outline map of Charlotte's Neighborhood Profile Areas"
          role="img"
        >
          <defs>
            <radialGradient id="glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#D7F75B" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#D7F75B" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g fill="none" stroke="#ECECE3" strokeWidth="0.9" strokeLinejoin="round">
            {paths.map((p) => {
              const dist = Number.isFinite(p.c[0]) ? Math.hypot(p.c[0] - cx, p.c[1] - cy) / maxR : 1;
              return (
                <path
                  key={p.id} d={p.d} pathLength={1} className="draw-path"
                  style={{ animationDelay: `${(0.2 + dist * 1.8).toFixed(2)}s`, strokeOpacity: 0.55 }}
                />
              );
            })}
          </g>
          <g>
            {lights.map((p) => {
              const dist = Math.hypot(p.c[0] - cx, p.c[1] - cy) / maxR;
              return (
                <circle
                  key={p.id} cx={+p.c[0].toFixed(2)} cy={+p.c[1].toFixed(2)} r={+p.r.toFixed(2)} fill="url(#glow)"
                  style={{ opacity: 0, animation: `rise .01s ${(2.6 + dist * 1.6).toFixed(2)}s forwards, pulse-soft ${3 + (p.id % 5)}s ${(3 + dist * 2).toFixed(2)}s ease-in-out infinite` }}
                />
              );
            })}
          </g>
        </svg>
      </motion.div>

      {/* vignette for legibility */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_50%,rgba(23,23,23,0.96)_0%,rgba(23,23,23,0.75)_45%,rgba(23,23,23,0.2)_80%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />

      <motion.div style={{ y: textY, opacity: fade }} className="relative wrap-wide flex h-full flex-col justify-center px-5 sm:px-8">
        <motion.p
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3, duration: 1 }}
          className="text-xs font-semibold uppercase tracking-[0.3em] text-lime"
        >
          Charlotte, North Carolina · {N} neighborhoods · {YEARS[0]}–{LATEST_YEAR}
        </motion.p>
        <h1 className="font-display mt-6 text-[3.6rem] leading-[0.92] sm:text-8xl lg:text-[8.5rem]">
          {["Same city.", "Same data.", "Different story."].map((l, i) => (
            <motion.span
              key={l} className={i === 2 ? "block italic text-lime" : "block"}
              initial={{ opacity: 0, y: 40, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ delay: 0.5 + i * 0.35, duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }}
            >
              {l}
            </motion.span>
          ))}
        </h1>
        <motion.p
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.8, duration: 1 }}
          className="font-serif-body mt-10 max-w-xl text-xl leading-relaxed text-mist/85 sm:text-2xl"
        >
          When a website calls a neighborhood <em>dangerous</em>, what is it actually counting, and who does that
          number fail?
        </motion.p>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.4, duration: 1 }} className="mt-12">
          <a
            href="#ch-challenge"
            className="group inline-flex items-center gap-4 rounded-full bg-white py-3 pl-7 pr-3 text-base font-semibold text-ink shadow-[0_0_60px_rgba(215,247,91,0.35)] transition hover:shadow-[0_0_80px_rgba(215,247,91,0.55)]"
          >
            Begin the investigation
            <span className="flex size-9 items-center justify-center rounded-full bg-ink text-white transition group-hover:translate-y-0.5">
              <ArrowDown className="size-4" />
            </span>
          </a>
        </motion.div>
      </motion.div>

      <motion.p
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 4 }}
        className="absolute bottom-6 right-5 max-w-[16rem] text-right text-[11px] leading-snug text-mist/40 sm:right-8"
      >
        Each glow is one neighborhood area, sized by its reported vehicle thefts, burglaries and robberies in {LATEST_YEAR}.
      </motion.p>
    </section>
  );
}
