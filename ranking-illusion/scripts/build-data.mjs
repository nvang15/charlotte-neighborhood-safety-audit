// Build the prototype's static data from the project repository (read-only).
//
//   node scripts/build-data.mjs            # uses cached API outlooks if present
//   node scripts/build-data.mjs --refresh  # re-queries the live D4 API for every NPA
//
// Inputs (never modified):
//   d3_modeling/data/cmpd_npa_year_offense.csv   CMPD reports by NPA x year x offense x clearance
//   d3_modeling/data/npa_context.csv             QOL population / jobs / area / income
//   d3_modeling/data/npa.geojson                 NPA boundaries
//   d3_modeling/results/*.csv                    D3 evaluation results (B0..M3)
//   api/artifacts/npa_latest.csv                 D4 latest-year model inputs (used as a cross-check)
//   live D4 API  GET /npas/{npa}/outlook         M2 Poisson GLM next-year forecast
//
// The offense grouping is a direct port of d3_modeling/offense_groups.py and the
// filtering mirrors d3_modeling/features.py (drop NPA<=0, non-criminal, Unfounded; NPAs >= 500 residents).

import fs from "node:fs";
import path from "node:path";
import { geoArea, geoBounds, geoCentroid, geoContains } from "d3-geo";
import { HERE, OUT, REPO, GROUPS, YEARS, num, offenseGroup, readCSV } from "./lib.mjs";

const CACHE = path.join(HERE, ".cache");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

const API = "https://jconrad8--charlotte-npa-crime-rate-api-serve.us-east.modal.run";
const REFRESH = process.argv.includes("--refresh");

// ---------- context
const ctxRows = readCSV("d3_modeling/data/npa_context.csv").filter((r) => num(r.population) >= 500);
const ctx = new Map(ctxRows.map((r) => [Number(r.npa), r]));

// terciles exactly as D3 computed them
const terc = new Map(readCSV("d3_modeling/results/predictions_test2025.csv").map((r) => [Number(r.npa), r]));

// ---------- counts
const counts = new Map(); // npa -> year -> [4]
for (const r of readCSV("d3_modeling/data/cmpd_npa_year_offense.csv")) {
  const npa = Number(r.npa), year = Number(r.year);
  if (!(npa > 0) || !ctx.has(npa) || !YEARS.includes(year)) continue;
  if (r.clearance_status === "Unfounded") continue;
  const g = offenseGroup(r.nibrs_desc);
  if (g === "noncriminal") continue;
  if (!counts.has(npa)) counts.set(npa, new Map(YEARS.map((y) => [y, [0, 0, 0, 0]])));
  counts.get(npa).get(year)[GROUPS.indexOf(g)] += Number(r.n);
}

// ---------- cross-check against the API's own latest-year inputs
const latest = readCSV("api/artifacts/npa_latest.csv");
let mismatches = 0;
for (const r of latest) {
  const c = counts.get(Number(r.npa));
  const got = c ? [...c.get(2025), c.get(2024)[0]] : [0, 0, 0, 0, 0];
  const want = [r.reliable, r.property_other, r.violent_other, r.discretionary, r.reliable_prev].map(Number);
  if (got.some((v, i) => v !== want[i])) { mismatches++; if (mismatches < 5) console.warn("mismatch", r.npa, got, want); }
}
console.log(`cross-check vs api/artifacts/npa_latest.csv: ${latest.length - mismatches}/${latest.length} NPAs match exactly`);
if (mismatches) throw new Error("Counts do not reproduce the API inputs; aborting.");

// ---------- live API outlooks (M2 Poisson GLM, 2025 inputs -> 2026 forecast)
const cacheFile = path.join(CACHE, "outlooks.json");
let outlooks = !REFRESH && fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, "utf8")) : null;
if (!outlooks) {
  outlooks = { fetched_at_utc: new Date().toISOString(), api: API, results: {} };
  const ids = latest.map((r) => Number(r.npa));
  let i = 0;
  async function worker() {
    while (i < ids.length) {
      const id = ids[i++];
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const res = await fetch(`${API}/npas/${id}/outlook`);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          outlooks.results[id] = await res.json();
          break;
        } catch (e) {
          if (attempt === 3) throw new Error(`NPA ${id}: ${e.message}`);
          await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        }
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  const h = await (await fetch(`${API}/health`)).json();
  outlooks.model_sha256 = h.model_sha256;
  fs.writeFileSync(cacheFile, JSON.stringify(outlooks));
  console.log(`fetched ${Object.keys(outlooks.results).length} outlooks from live API`);
}

// ---------- names (only the four NPAs the project itself has named, in game/data/game_data.json)
const names = {};
try {
  const gd = JSON.parse(fs.readFileSync(path.join(REPO, "game/data/game_data.json"), "utf8"));
  for (const n of gd.neighborhoods) names[n.npa] = n.name.replace(/\s*\(NPA \d+\)\s*$/, "");
} catch { /* optional */ }
// The newer research (app_comparison/, d3_modeling/violent_model_note.md) consistently calls NPA 138
// "Sugar Creek West" (also the game's id, `sugar-creek-west`), while the game's display name is
// "Sugar Creek Rd / I-85". Use the research name so the page matches the notes it cites.
if (names[138]) names[138] = "Sugar Creek West";

// ---------- assemble NPAs
const npas = [];
for (const [npa, c] of ctx) {
  const yc = counts.get(npa) ?? new Map(YEARS.map((y) => [y, [0, 0, 0, 0]]));
  const o = outlooks.results[npa];
  if (!o) throw new Error(`no outlook for NPA ${npa}`);
  const t = terc.get(npa) ?? {};
  npas.push({
    npa,
    name: names[npa] ?? null,
    population: num(c.population),
    jobs: num(c.jobs),
    area_acres: Math.round(num(c.area_acres) * 10) / 10,
    median_income: num(c.median_income) > 0 ? num(c.median_income) : null,
    pop_tercile: t.pop_tercile ?? null,
    jobs_tercile: t.jobs_tercile ?? null,
    income_tercile: t.income_tercile ?? null,
    counts: Object.fromEntries(YEARS.map((y) => [y, yc.get(y)])),
    forecast: {
      rate: o.predicted_rate_per_1000,
      expected_count: o.expected_count,
      percentile: o.percentile_among_npas,
      out_of_range: o.out_of_range_features,
    },
  });
}
npas.sort((a, b) => a.npa - b.npa);
fs.writeFileSync(path.join(OUT, "npas.json"), JSON.stringify({
  meta: {
    years: YEARS,
    groups: GROUPS,
    n_npas: npas.length,
    forecast: {
      source: "live D4 API GET /npas/{npa}/outlook (M2 Poisson GLM)",
      api: API,
      fetched_at_utc: outlooks.fetched_at_utc,
      model_sha256: outlooks.model_sha256 ?? null,
      feature_year: 2025,
      target_year: 2026,
    },
  },
  npas,
}));
console.log(`wrote src/data/npas.json (${npas.length} NPAs)`);

// ---------- evaluation
const metric = (r) => ({
  model: r.model,
  mae: num(r.mae_rate), dev: num(r.poisson_dev), spearman: num(r.spearman_vs_actual),
  top10: num(r.top10_precision), spearman_vs_naive: num(r.spearman_vs_naive),
  top10_changed_vs_naive: num(r.top10_entered_vs_naive),
});
const preds = readCSV("d3_modeling/results/predictions_test2025.csv").map((r) => ({
  npa: Number(r.npa), actual: num(r.target_rate), b0: num(r["B0 Naive raw count"]), m2: num(r["M2 Poisson GLM"]),
  pop_tercile: r.pop_tercile,
}));
const evalData = {
  cv: readCSV("d3_modeling/results/metrics_cv.csv").map(metric),
  test2025: readCSV("d3_modeling/results/metrics_test2025.csv").map(metric),
  folds: readCSV("d3_modeling/results/metrics_cv_by_fold.csv").map((r) => ({ year: Number(r.target_year), ...metric(r) })),
  by_group_cv: readCSV("d3_modeling/results/errors_by_group_cv.csv").map((r) => ({
    group: r.group, level: r.level, model: r.model, n: Number(r.n), mae: num(r.mae_rate), bias: num(r.mean_error_pred_minus_actual),
  })),
  tier_flags_cv: readCSV("d3_modeling/results/tier_flags_by_group_cv.csv"),
  predictions_2025: preds,
  selected: JSON.parse(fs.readFileSync(path.join(REPO, "d3_modeling/results/selected_model.json"), "utf8")),
};
fs.writeFileSync(path.join(OUT, "eval.json"), JSON.stringify(evalData));
console.log("wrote src/data/eval.json");

// ---------- simplified map
function rdp(pts, eps) {
  if (pts.length < 4) return pts;
  const [fx, fy] = pts[0], [lx, ly] = pts[pts.length - 1];
  if (fx === lx && fy === ly) {
    // closed ring: split at the point farthest from the start so neither half has a zero-length baseline
    let far = 1, best = -1;
    for (let i = 1; i < pts.length - 1; i++) { const d = Math.hypot(pts[i][0] - fx, pts[i][1] - fy); if (d > best) { best = d; far = i; } }
    const a = rdpOpen(pts.slice(0, far + 1), eps), b = rdpOpen(pts.slice(far), eps);
    return [...a, ...b.slice(1)];
  }
  return rdpOpen(pts, eps);
}
function rdpOpen(pts, eps) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-12;
    let maxD = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
// Simplify each ring, then let d3-geo decide the winding: of the two orientations, keep the one whose
// spherical area is tiny (an NPA), not the one that covers the rest of the globe. If simplification made a
// ring self-intersect, retry with a finer tolerance, and finally fall back to the original coordinates.
const round = (r) => r.map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]);
const geo = JSON.parse(fs.readFileSync(path.join(REPO, "d3_modeling/data/npa.geojson"), "utf8"));
const mapRings = (g, fn) => (g.type === "Polygon" ? g.coordinates.map(fn) : g.coordinates.map((pp) => pp.map(fn)));
let fallbacks = 0;
const features = geo.features.map((f) => {
  for (const eps of [0.00025, 0.00008, 0]) {
    const simp = mapRings(f.geometry, (r) => (eps ? round(rdp(r, eps)) : r));
    for (const flip of [false, true]) {
      const coordinates = flip ? (f.geometry.type === "Polygon" ? simp.map((r) => [...r].reverse()) : simp.map((pp) => pp.map((r) => [...r].reverse()))) : simp;
      const feat = { type: "Feature", properties: { npa: f.properties.npa }, geometry: { type: f.geometry.type, coordinates } };
      if (geoArea(feat) < 0.001) { if (eps !== 0.00025) fallbacks++; return feat; }
    }
  }
  throw new Error(`NPA ${f.properties.npa}: could not orient geometry`);
});
if (fallbacks) console.log(`map: ${fallbacks} NPAs needed a finer simplification tolerance`);
fs.writeFileSync(path.join(OUT, "map.json"), JSON.stringify({ type: "FeatureCollection", features }));
console.log(`wrote src/data/map.json (${(fs.statSync(path.join(OUT, "map.json")).size / 1024).toFixed(0)} KB)`);

// ---------- Street View starting points
// For every NPA: its geographic centroid (full-resolution boundary, correctly wound). If the centroid falls
// outside a non-convex NPA, use the interior grid point nearest to it instead. Designated starting points
// for specific NPAs live in src/lib/streetview-config.ts and take precedence in the browser.
const points = {};
let interiorFallbacks = 0;
for (const f of geo.features) {
  const id = f.properties.npa;
  // orient the full-resolution geometry the same way as the simplified one (d3 needs clockwise exteriors)
  let g = f;
  if (geoArea(g) > 2 * Math.PI) {
    const rev = (r) => [...r].reverse();
    g = { ...f, geometry: { ...f.geometry, coordinates: f.geometry.type === "Polygon" ? f.geometry.coordinates.map(rev) : f.geometry.coordinates.map((p) => p.map(rev)) } };
  }
  const [lng, lat] = geoCentroid(g);
  if (geoContains(g, [lng, lat])) { points[id] = { lat: +lat.toFixed(6), lng: +lng.toFixed(6), source: "centroid" }; continue; }
  const [[x0, y0], [x1, y1]] = geoBounds(g);
  let best = null;
  for (let i = 0; i <= 60; i++) for (let j = 0; j <= 60; j++) {
    const p = [x0 + ((x1 - x0) * i) / 60, y0 + ((y1 - y0) * j) / 60];
    if (!geoContains(g, p)) continue;
    const d = Math.hypot(p[0] - lng, p[1] - lat);
    if (!best || d < best.d) best = { p, d };
  }
  if (!best) throw new Error(`NPA ${id}: no interior point found`);
  interiorFallbacks++;
  points[id] = { lat: +best.p[1].toFixed(6), lng: +best.p[0].toFixed(6), source: "interior point nearest the centroid" };
}
fs.writeFileSync(path.join(OUT, "points.json"), JSON.stringify(points));
console.log(`wrote src/data/points.json (${Object.keys(points).length} NPAs; ${interiorFallbacks} centroids fell outside their NPA and use the nearest interior point)`);
