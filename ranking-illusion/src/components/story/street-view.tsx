"use client";

/**
 * Real Google Street View for an NPA, using ONLY the official Maps JavaScript API
 * (StreetViewService + StreetViewPanorama via @googlemaps/js-api-loader).
 *
 * Starting point: the designated point from src/lib/streetview-config.ts if the project defines one,
 * otherwise the NPA's geographic centroid (src/data/points.json). We search outward from it and only
 * accept a panorama whose location is inside the NPA (checked against the simplified boundary, so a
 * panorama within ~25 m of an edge may be judged slightly generously). Otherwise we say so honestly.
 *
 * Google's attribution (logo, copyright, terms) is drawn by the API at the bottom of the panorama;
 * nothing of ours is placed over that area.
 */
import { useEffect, useRef, useState } from "react";
import { geoContains } from "d3-geo";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { ImageOff, KeyRound, Loader2, MapPinOff, Navigation } from "lucide-react";
import pointsJson from "@/data/points.json";
import { FEATURE_BY_ID, cityPaths } from "@/lib/geo";
import { DESIGNATED_START_POINTS, type StartPoint } from "@/lib/streetview-config";
import { cn } from "@/lib/utils";

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
const POINTS = pointsJson as Record<string, { lat: number; lng: number; source: string }>;
const RADII = [50, 150, 400, 1000];

export const STREETVIEW_CAPTION = "Imagery shows what a place looks like, not how safe it is.";

// ---- one shared loader + auth-failure signal for the whole page
let libPromise: Promise<google.maps.StreetViewLibrary> | null = null;
let authFailed = false;
const authListeners = new Set<() => void>();
function loadStreetView() {
  if (!libPromise) {
    setOptions({ key: KEY!, v: "weekly" });
    // Called by the Maps API when the key is invalid, restricted or billing is off.
    (window as unknown as { gm_authFailure: () => void }).gm_authFailure = () => {
      authFailed = true;
      authListeners.forEach((f) => f());
    };
    libPromise = importLibrary("streetView");
  }
  return libPromise;
}

/**
 * Starting point for an NPA:
 *   1. its designated point, when src/lib/streetview-config.ts provides one (override);
 *   2. otherwise its geographic centroid (src/data/points.json).
 * `designatedMissing` is true for NPAs that are SUPPOSED to have a designated point (NPAs 138, 21, 392, 315)
 * but don't yet: they temporarily use the centroid, exactly like every other NPA, until the coordinates arrive.
 */
export function startPointFor(npa: number): { point: StartPoint | null; designatedMissing: boolean } {
  const designated = DESIGNATED_START_POINTS[npa];
  if (designated) return { point: designated, designatedMissing: false };
  const p = POINTS[String(npa)];
  const point = p ? { lat: p.lat, lng: p.lng, source: `NPA ${p.source}` } : null;
  return { point, designatedMissing: npa in DESIGNATED_START_POINTS };
}

/**
 * The outdoor panorama for an NPA whose location lies inside the NPA's boundary, or null if there is none.
 * Cached per NPA for the page's lifetime, so the random-matchup pre-check and the panel that then shows the
 * same neighborhood share one lookup. Load/API failures reject and are not cached.
 */
const panoCache = new Map<number, Promise<google.maps.StreetViewPanoramaData | null>>();
export const STREETVIEW_ENABLED = Boolean(KEY);
export function findPanorama(npa: number): Promise<google.maps.StreetViewPanoramaData | null> {
  let p = panoCache.get(npa);
  if (!p) {
    p = (async () => {
      const { point } = startPointFor(npa);
      if (!point) return null;
      const lib = await loadStreetView();
      if (authFailed) throw new Error("the Google Maps key was rejected");
      const svc = new lib.StreetViewService();
      const feature = FEATURE_BY_ID.get(npa);
      for (const radius of RADII) {
        try {
          const { data } = await svc.getPanorama({
            location: { lat: point.lat, lng: point.lng }, radius,
            source: lib.StreetViewSource.OUTDOOR, preference: lib.StreetViewPreference.NEAREST,
          });
          const ll = data.location?.latLng;
          if (data.location?.pano && ll && (!feature || geoContains(feature, [ll.lng(), ll.lat()]))) return data;
        } catch { /* ZERO_RESULTS at this radius: widen the search */ }
      }
      return null;
    })();
    p.catch(() => panoCache.delete(npa));
    panoCache.set(npa, p);
  }
  return p;
}

const metres =(a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const R = 6371000, t = Math.PI / 180;
  const dLat = (b.lat - a.lat) * t, dLng = (b.lng - a.lng) * t;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

type Status =
  | { s: "no-key" } | { s: "no-point" } | { s: "idle" } | { s: "searching" }
  | { s: "ready"; dist: number; date?: string } | { s: "outside" } | { s: "error"; msg: string };

export function StreetView({
  npa, hideLabels = false, className, label, accent = "#D7F75B",
}: { npa: number; hideLabels?: boolean; className?: string; label?: React.ReactNode; accent?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const pano = useRef<HTMLDivElement>(null);
  const { point, designatedMissing } = startPointFor(npa);
  const initial: Status = !KEY ? { s: "no-key" } : !point ? { s: "no-point" } : { s: "idle" };
  const [status, setStatus] = useState<Status>(initial);
  const [visible, setVisible] = useState(false);

  // only spend an API request once the panel is near the viewport
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !KEY || !point) return;
    let alive = true;
    const onAuth = () => alive && setStatus({ s: "error", msg: "the Google Maps key was rejected (check its restrictions and that the Maps JavaScript API is enabled)" });
    authListeners.add(onAuth);
    (async () => {
      setStatus({ s: "searching" });
      try {
        const lib = await loadStreetView();
        if (authFailed) return onAuth();
        const found = await findPanorama(npa);
        if (!alive) return;
        if (!found || !found.location?.pano || !found.location.latLng || !pano.current) { setStatus({ s: "outside" }); return; }
        new lib.StreetViewPanorama(pano.current, {
          pano: found.location.pano,
          pov: { heading: point.heading ?? found.tiles?.centerHeading ?? 0, pitch: 0 },
          addressControl: !hideLabels,
          showRoadLabels: !hideLabels,
          motionTracking: false,
          motionTrackingControl: false,
          fullscreenControl: true,
          zoomControl: true,
          linksControl: true,
          clickToGo: true,
        });
        const ll = found.location.latLng;
        setStatus({ s: "ready", dist: metres(point, { lat: ll.lat(), lng: ll.lng() }), date: found.imageDate });
      } catch (e) {
        if (alive) setStatus({ s: "error", msg: (e as Error).message || "the Maps JavaScript API failed to load" });
      }
    })();
    return () => { alive = false; authListeners.delete(onAuth); };
  }, [visible, npa, point?.lat, point?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const fallback = status.s !== "ready" && status.s !== "searching" && status.s !== "idle";
  return (
    <div ref={host} className={cn("relative overflow-hidden bg-ink text-paper", className)}>
      <div ref={pano} className={cn("absolute inset-0", fallback && "hidden")} />

      {(status.s === "searching" || status.s === "idle") && (
        <div className="absolute inset-0 flex items-center justify-center bg-ink">
          <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-white/[0.04] to-white/[0.08] motion-reduce:animate-none" />
          <p className="relative flex items-center gap-2 text-sm text-mist/70"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> Looking for street-level imagery…</p>
        </div>
      )}

      {fallback && <Fallback npa={npa} status={status} accent={accent} />}

      {/* top overlay only: Google's attribution sits at the bottom and must stay visible */}
      {label && <div className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/60 to-transparent p-4 sm:p-5">{label}</div>}
      {status.s === "ready" && (
        <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] text-white/85 backdrop-blur">
          <Navigation className="size-3" />
          Inside {hideLabels ? "this neighborhood" : `NPA ${npa}`} · {Math.round(status.dist)} m from {designatedMissing ? "temporary start (centroid)" : "start"}{status.date ? ` · ${status.date}` : ""}
        </div>
      )}
    </div>
  );
}

function Fallback({ npa, status, accent }: { npa: number; status: Status; accent: string }) {
  const W = 300, H = 320;
  const paths = cityPaths(W, H, 6);
  const msg = {
    "no-key": { icon: KeyRound, t: "Street View isn't configured here", d: "Add a Google Maps browser key in .env.local to load real street-level imagery (see the README)." },
    "no-point": { icon: MapPinOff, t: "No starting point", d: "There is no starting point for this neighborhood in the project's boundary data." },
    outside: { icon: ImageOff, t: "No imagery inside this neighborhood", d: "Google has no outdoor Street View near the starting point that falls inside this neighborhood's boundary." },
    error: { icon: ImageOff, t: "Street View couldn't load", d: status.s === "error" ? `Reason: ${status.msg}.` : "" },
  }[status.s as "no-key" | "no-point" | "outside" | "error"];
  if (!msg) return null;
  const Icon = msg.icon;
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-ink p-6 text-center sm:flex-row sm:text-left">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-36 w-auto shrink-0 sm:h-48" aria-label="Location of this neighborhood in Charlotte" role="img">
        {paths.map((p) => (
          <path key={p.id} d={p.d} fill={p.id === npa ? accent : "#2B2B28"} stroke="#171717" strokeWidth={0.6} />
        ))}
      </svg>
      <div className="max-w-xs">
        <p className="flex items-center justify-center gap-2 font-semibold sm:justify-start"><Icon className="size-4" style={{ color: accent }} />{msg.t}</p>
        <p className="mt-2 text-sm leading-relaxed text-mist/70">{msg.d}</p>
        <p className="mt-2 text-[11px] text-mist/45">Shown instead: this neighborhood&apos;s location, from the project&apos;s boundary data.</p>
      </div>
    </div>
  );
}
