import { geoMercator, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import mapJson from "@/data/map.json";

export const GEO = mapJson as unknown as FeatureCollection<Geometry, { npa: number }>;
export const FEATURE_BY_ID = new Map<number, Feature<Geometry, { npa: number }>>(GEO.features.map((f) => [f.properties.npa, f]));

const cityCache = new Map<string, { id: number; d: string; c: [number, number] }[]>();
/** All NPA outlines projected into a w x h box, with centroids. */
export function cityPaths(w: number, h: number, pad = 8) {
  const key = `${w}x${h}x${pad}`;
  const hit = cityCache.get(key);
  if (hit) return hit;
  const proj = geoMercator().fitExtent([[pad, pad], [w - pad, h - pad]], GEO);
  const path = geoPath(proj);
  const out = GEO.features.map((f) => ({ id: f.properties.npa, d: path(f) ?? "", c: path.centroid(f) as [number, number] }));
  cityCache.set(key, out);
  return out;
}

/** One NPA's outline, fitted to its own box (for silhouettes). */
export function shapePath(id: number, size: number) {
  const f = FEATURE_BY_ID.get(id);
  if (!f) return "";
  const proj = geoMercator().fitExtent([[4, 4], [size - 4, size - 4]], f);
  return geoPath(proj)(f) ?? "";
}

/** Where an NPA sits inside the city box (for a locator inset). */
export function locator(id: number, w: number, h: number) {
  return cityPaths(w, h, 4).find((p) => p.id === id);
}
