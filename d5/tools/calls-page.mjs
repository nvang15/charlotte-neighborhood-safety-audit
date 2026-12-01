// Builds evidence/calls.html from newman's JSON export: every call with its request, response and assertions.
import fs from "node:fs";
const [, , runPath, collPath, outPath] = process.argv;
const run = JSON.parse(fs.readFileSync(runPath, "utf8")).run;
const coll = JSON.parse(fs.readFileSync(collPath, "utf8"));
const folderOf = {};
for (const f of coll.item) for (const r of f.item) folderOf[r.name] = f.name;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pretty = (txt) => {
  try {
    const s = JSON.stringify(JSON.parse(txt), null, 2);
    const lines = s.split("\n");
    return lines.length > 22 ? lines.slice(0, 22).join("\n") + "\n  …" : s;
  } catch {
    return txt.slice(0, 600);
  }
};
const url = (u) => `${u.protocol}://${(u.host || []).join(".")}${u.path?.length ? "/" + u.path.join("/") : ""}`;

const groups = {};
let pass = 0;
let total = 0;
for (const ex of run.executions) {
  const f = folderOf[ex.item.name] ?? "Other";
  (groups[f] ??= []).push(ex);
  for (const a of ex.assertions ?? []) {
    total++;
    if (!a.error) pass++;
  }
}
const started = new Date(run.timings.started).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "medium" });

const card = (ex) => {
  const r = ex.response;
  const body = r?.stream ? Buffer.from(r.stream.data ?? r.stream).toString("utf8") : "";
  const ok = (ex.assertions ?? []).every((a) => !a.error);
  const reqBody = ex.request.body?.raw;
  const loc = (r?.header ?? []).find((h) => h.key.toLowerCase() === "location");
  return `<div class="card">
  <div class="top"><span class="m m-${ex.request.method}">${ex.request.method}</span><span class="name">${esc(ex.item.name)}</span>
  <span class="st ${r.code < 400 ? "s2" : "s4"}">${r.code} ${esc(r.status)}</span><span class="t">${r.responseTime} ms</span></div>
  <div class="url">${esc(url(ex.request.url))}</div>
  <div class="cols">
    ${reqBody ? `<div><div class="lab">Request body</div><pre>${esc(pretty(reqBody))}</pre></div>` : ""}
    <div><div class="lab">Response${loc ? ` · Location: ${esc(loc.value)}` : ""}</div><pre>${esc(pretty(body) || "(empty body)")}</pre></div>
  </div>
  <div class="lab">Test results ${ok ? '<span class="okp">ALL PASSED</span>' : ""}</div>
  <ul>${(ex.assertions ?? []).map((a) => `<li class="${a.error ? "bad" : "good"}">${a.error ? "✗" : "✓"} ${esc(a.assertion)}${a.error ? ` — ${esc(a.error.message)}` : ""}</li>`).join("")}</ul>
</div>`;
};

const html = `<!doctype html><html><head><meta charset="utf-8"><title>D5 Postman run · calls</title><style>
body{margin:0;background:#f4f5f7;font:15px/1.45 -apple-system,"Helvetica Neue",Arial,sans-serif;color:#1f2328}
header{background:#ff6c37;color:#fff;padding:22px 36px}header h1{margin:0;font-size:26px}header p{margin:6px 0 0;opacity:.95}
.sum{display:flex;gap:14px;padding:18px 36px;background:#fff;border-bottom:1px solid #ddd}.pill{border-radius:10px;padding:10px 18px;background:#eef6ee;color:#14532d;font-weight:700;font-size:18px}
section{padding:18px 36px 6px}section h2{margin:0 0 12px;font-size:20px}
.card{background:#fff;border:1px solid #d8dbe0;border-radius:10px;padding:14px 18px;margin-bottom:14px}
.top{display:flex;align-items:center;gap:10px}.name{font-weight:700;flex:1}.m{font-weight:800;font-size:13px;padding:2px 8px;border-radius:6px;color:#fff}.m-GET{background:#0f9d58}.m-POST{background:#f4a100}
.st{font-weight:700;padding:2px 10px;border-radius:6px}.s2{background:#e6f4ea;color:#137333}.s4{background:#fdecea;color:#b3261e}.t{color:#666;font-size:13px}
.url{font-family:Menlo,monospace;font-size:13px;color:#555;margin:6px 0 8px;word-break:break-all}
.cols{display:flex;gap:14px}.cols>div{flex:1;min-width:0}.lab{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#666;margin:6px 0 4px}
pre{margin:0;background:#1e1e1e;color:#d4d4d4;border-radius:8px;padding:10px 12px;font:12px/1.4 Menlo,monospace;white-space:pre-wrap;word-break:break-word}
ul{margin:4px 0 0;padding:0;list-style:none}li{font-size:14px;padding:2px 0}.good{color:#137333}.bad{color:#b3261e}.okp{background:#137333;color:#fff;border-radius:6px;padding:1px 8px;margin-left:6px;letter-spacing:0}
</style></head><body>
<header><h1>D5 · Charlotte NPA crime-rate API — Postman collection run</h1><p>Run with newman (Postman CLI) ${esc(run.stats ? "" : "")}on ${esc(started)} ET against the deployed Modal API and the Vercel frontend</p></header>
<div class="sum"><div class="pill">${run.stats.requests.total} requests · ${run.stats.requests.failed} failed</div><div class="pill">${pass}/${total} assertions passed</div><div class="pill" style="background:#eef2ff;color:#1e3a8a">avg response ${Math.round(run.timings.responseAverage)} ms</div></div>
${Object.entries(groups).map(([f, list], i) => `<section id="g${i}"><h2>${esc(f)}</h2>${list.map(card).join("")}</section>`).join("")}
</body></html>`;
fs.writeFileSync(outPath, html);
console.log(`${run.executions.length} calls, ${pass}/${total} assertions -> ${outPath}`);
