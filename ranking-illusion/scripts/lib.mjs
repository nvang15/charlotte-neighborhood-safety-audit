// Shared helpers for the data build scripts. Ports of the project's Python rules; nothing here reads the API.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const APP = path.resolve(HERE, "..");
export const REPO = path.resolve(APP, "..");
export const OUT = path.join(APP, "src", "data");

export function parseCSV(text) {
  const rows = [];
  let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, j) => [h, r[j]])));
}
export const readCSV = (p) => parseCSV(fs.readFileSync(path.join(REPO, p), "utf8"));
export const readJSON = (p) => JSON.parse(fs.readFileSync(path.join(REPO, p), "utf8"));
export const num = (v) => (v === "" || v == null ? null : Number(v));

// ---- d3_modeling/offense_groups.py ---------------------------------------------------------------
const RELIABLE = [/motor vehicle theft/, /burglary/, /breaking/, /robbery/];
const DISCRETIONARY = [/drug/, /narcotic/, /driving under/, /weapon/, /disorderly/, /liquor/, /trespass/,
  /all other offenses/, /curfew/, /drunkenness/, /prostitution/, /gambling/, /pornography/, /loitering/];
const NONCRIMINAL = [/non-criminal/, /noncriminal/, /missing person/, /sudden\/natural/, /overdose/, /suicide/,
  /vehicle recovery/, /public accident/, /fire \(accidental/, /gas leak/, /dog bite/];
const VIOLENT = [/assault/, /homicide/, /murder/, /rape/, /sex/, /kidnap/, /intimidation/, /manslaughter/,
  /fondling/, /sodomy/, /incest/, /trafficking/, /peeping/, /indecent exposure/, /affray/];
// FBI UCR "violent crime": murder, forcible rape, robbery, aggravated assault (offense_groups.is_serious_violent)
const SERIOUS_VIOLENT = [/^murder/, /forcible rape/, /^rape/, /robbery/, /aggravated assault/];
const m = (d, pats) => pats.some((p) => p.test(d));
export const lower = (desc) => (desc || "").toLowerCase();

export function offenseGroup(desc) {
  const d = lower(desc);
  if (m(d, NONCRIMINAL)) return "noncriminal";
  if (m(d, RELIABLE)) return "reliable";
  if (m(d, DISCRETIONARY)) return "discretionary";
  if (m(d, VIOLENT)) return "violent_other";
  return "property_other";
}
export const isSeriousViolent = (desc) => m(lower(desc), SERIOUS_VIOLENT);
export const GROUPS = ["reliable", "property_other", "violent_other", "discretionary"];
export const YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];

// ---- statistics matching pandas / scipy --------------------------------------------------------
/** pandas Series.rank(ascending=False, method=...) over `vals` (array, index order = appearance order). */
export function rankDesc(vals, method = "first") {
  const idx = vals.map((v, i) => i).sort((a, b) => vals[b] - vals[a] || a - b);
  const r = new Array(vals.length);
  if (method === "first") { idx.forEach((i, k) => (r[i] = k + 1)); return r; }
  for (let k = 0; k < idx.length;) {
    let j = k;
    while (j + 1 < idx.length && vals[idx[j + 1]] === vals[idx[k]]) j++;
    for (let t = k; t <= j; t++) r[idx[t]] = method === "min" ? k + 1 : (k + j + 2) / 2;
    k = j + 1;
  }
  return r;
}
const avgRanks = (v) => rankDesc(v, "average");
export function spearman(a, b) {
  const ra = avgRanks(a), rb = avgRanks(b), n = a.length;
  const ma = ra.reduce((s, x) => s + x, 0) / n, mb = rb.reduce((s, x) => s + x, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { const x = ra[i] - ma, y = rb[i] - mb; sab += x * y; saa += x * x; sbb += y * y; }
  return sab / Math.sqrt(saa * sbb);
}
/** indices of the k largest values (ties: earlier index first, like nlargest(keep="first")). */
export function topK(vals, k) {
  return new Set(vals.map((v, i) => i).filter((i) => vals[i] != null && !Number.isNaN(vals[i]))
    .sort((a, b) => vals[b] - vals[a] || a - b).slice(0, k));
}
export const median = (xs) => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

// ---- verification log ------------------------------------------------------------------------------
export function checker() {
  const checks = [];
  const add = (name, ok, detail) => { checks.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
  const close = (name, got, want, tol = 0.0015) => add(name, Math.abs(got - want) <= tol, `computed ${+got.toFixed(4)} vs file ${want}`);
  const eq = (name, got, want) => add(name, got === want, `computed ${got} vs file ${want}`);
  return { checks, add, close, eq };
}
