"use client";

import { useMemo, useState } from "react";
import { geoMercator, geoPath } from "d3-geo";
import type { FeatureCollection, Geometry } from "geojson";
import mapJson from "@/data/map.json";
import { METHODS, N, NPA_BY_ID, TOP_TIER, fmtValue, label, ranking, type Method, type Scope } from "@/lib/data";

const W = 560, H = 600;
// Single-hue sequential ramp (light -> navy). Bins are rank sextiles: rank 1 = most reported.
import { RAMP } from "@/lib/palette";
export { RAMP };

const geo = mapJson as unknown as FeatureCollection<Geometry, { npa: number }>;

export function NpaMap({
  method, scope, selectedA, selectedB, onSelect,
}: {
  method: Method; scope: Scope; selectedA: number; selectedB?: number; onSelect: (id: number) => void;
}) {
  const [hover, setHover] = useState<{ id: number; x: number; y: number } | null>(null);

  const paths = useMemo(() => {
    const projection = geoMercator().fitExtent([[8, 8], [W - 8, H - 8]], geo);
    const path = geoPath(projection);
    return geo.features.map((f) => ({ id: f.properties.npa, d: path(f) ?? "" }));
  }, []);

  const rankMap = useMemo(() => {
    const m = new Map<number, { rank: number; value: number }>();
    for (const r of ranking(method, scope)) m.set(r.npa.npa, { rank: r.rank, value: r.value });
    return m;
  }, [method, scope]);

  const fill = (id: number) => {
    const r = rankMap.get(id);
    if (!r) return "url(#excluded)";
    const bin = Math.min(5, Math.floor(((N - r.rank) / N) * 6));
    return RAMP[bin];
  };

  const ordered = useMemo(() => {
    // draw highlighted shapes last so their outline sits on top
    const pri = (id: number) => (id === selectedA ? 3 : id === selectedB ? 2 : (rankMap.get(id)?.rank ?? 999) <= TOP_TIER ? 1 : 0);
    return [...paths].sort((a, b) => pri(a.id) - pri(b.id));
  }, [paths, selectedA, selectedB, rankMap]);

  const h = hover ? NPA_BY_ID.get(hover.id) : null;
  const hr = hover ? rankMap.get(hover.id) : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mx-auto h-auto max-h-[76svh] w-full"
        role="img"
        aria-label={`Map of Charlotte NPAs shaded by ${METHODS[method].label}`}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <pattern id="excluded" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="5" height="5" fill="#F4F4EE" />
            <line x1="0" y1="0" x2="0" y2="5" stroke="#D3D3C9" strokeWidth="1.2" />
          </pattern>
        </defs>
        {ordered.map(({ id, d }) => {
          const isA = id === selectedA, isB = id === selectedB;
          const top = (rankMap.get(id)?.rank ?? 999) <= TOP_TIER;
          return (
            <path
              key={id}
              d={d}
              className="npa-path cursor-pointer"
              fill={fill(id)}
              stroke={isA ? "#9C3D7A" : isB ? "#4F5BA8" : top ? "#171717" : "#ffffff"}
              strokeWidth={isA || isB ? 3 : top ? 1.1 : 0.6}
              strokeLinejoin="round"
              opacity={hover && hover.id !== id ? 0.85 : 1}
              onMouseMove={(e) => {
                const box = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setHover({ id, x: e.clientX - box.left, y: e.clientY - box.top });
              }}
              onClick={() => rankMap.has(id) && onSelect(id)}
            />
          );
        })}
      </svg>

      {hover && (
        <div
          className="pointer-events-none absolute z-10 w-56 rounded-xl border bg-white/95 p-3 text-xs shadow-xl backdrop-blur"
          style={{ left: Math.min(hover.x + 14, 9999), top: hover.y + 14, transform: hover.x > 320 ? "translateX(-115%)" : undefined }}
        >
          {h && hr ? (
            <>
              <p className="font-semibold text-ink-2">{label(h)}</p>
              <p className="tabular mt-1 text-muted-foreground">
                <span className="text-base font-semibold text-ink-2">{fmtValue(hr.value, method)}</span> {METHODS[method].unit}
              </p>
              <p className="tabular text-muted-foreground">Rank #{hr.rank} of {N}{hr.rank <= TOP_TIER ? " · top 10%" : ""}</p>
              <p className="mt-1 text-[10px] text-forest">Click to open profile</p>
            </>
          ) : (
            <p className="text-muted-foreground">NPA {hover.id}: excluded (fewer than 500 residents)</p>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-2">
          <span>Fewer reported</span>
          <div className="flex">
            {RAMP.map((c) => <span key={c} className="h-2.5 w-6 first:rounded-l-full last:rounded-r-full" style={{ background: c }} />)}
          </div>
          <span>More reported</span>
        </div>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm border-[1.5px] border-ink-2" />Top 10% ({TOP_TIER} NPAs)</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: "repeating-linear-gradient(45deg,#D3D3C9 0 1px,#F4F4EE 1px 4px)" }} />Excluded (&lt;500 residents)</span>
      </div>
    </div>
  );
}
