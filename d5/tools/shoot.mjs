// Screenshots through the Chrome DevTools Protocol (headless Google Chrome, throwaway profile).
// Usage: node shoot.mjs <outDir>
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const OUT = path.resolve(process.argv[2]);
const D5 = path.resolve(OUT, "..");
const PROFILE = fs.mkdtempSync("/private/tmp/claude-501/d5-chrome-");
const API = "https://jconrad8--charlotte-npa-crime-rate-api-serve.us-east.modal.run";
const SITE = "https://rated-for-whom.vercel.app/";
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
  "--headless=new", "--remote-debugging-port=9333", `--user-data-dir=${PROFILE}`, "--hide-scrollbars", "--no-first-run", "--window-size=1440,900", "about:blank",
], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try {
    target = (await (await fetch("http://127.0.0.1:9333/json/list")).json()).find((t) => t.type === "page");
  } catch {}
}
if (!target) throw new Error("Chrome did not start");
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d);
    pending.delete(d.id);
  }
};
const cdp = (method, params = {}) =>
  new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, (d) => (d.error ? rej(new Error(`${method}: ${d.error.message}`)) : res(d.result)));
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const js = async (expr) => (await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result.value;
const viewport = (w, h) => cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
const go = async (url, wait = 2500) => {
  await cdp("Page.navigate", { url });
  await sleep(wait);
};
const shot = async (name, clip) => {
  // no clip = exactly what is on screen now
  const r = await cdp("Page.captureScreenshot", clip ? { format: "png", captureBeyondViewport: true, clip: { ...clip, scale: 1 } } : { format: "png" });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, "base64"));
  console.log("saved", name);
};
const rectOf = (sel) => js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: 0, y: r.top + scrollY, width: innerWidth, height: r.height }; })()`);

await cdp("Page.enable");
await cdp("Runtime.enable");
await cdp("Network.enable");

// 1. newman HTML report: summary
await viewport(1440, 1000);
await go("file://" + path.join(D5, "evidence", "newman-report.html"), 2500);
await shot("01_postman_run_summary.png");

// 2. every call, one image per folder
await viewport(1440, 1000);
await go("file://" + path.join(D5, "evidence", "calls.html"), 1200);
const n = await js(`document.querySelectorAll("section").length`);
const head = await rectOf(".sum");
await shot("02_calls_overview.png", { x: 0, y: 0, width: 1440, height: head.y + head.height });
const names = ["03_calls_service.png", "04_calls_predictions.png", "05_calls_error_handling.png", "06_call_vercel_proxy_to_modal.png"];
for (let i = 0; i < n; i++) await shot(names[i] ?? `0${3 + i}_calls_${i}.png`, await rectOf(`#g${i}`));

// 3. the live API itself in Chrome
await viewport(1440, 900);
await go(API + "/health", 2500);
await shot("07_live_api_health.png");
await go(API + "/docs", 4500);
await shot("08_live_api_swagger_docs.png");

// 4. the live website
await go(SITE, 6000);
await shot("09_website_landing.png");
// the intro sits on top until the visitor starts the story
await js(`[...document.querySelectorAll("button, a")].find(b => b.textContent.includes("Begin the investigation"))?.click()`);
await sleep(2500);
const scrollToAsk = `(() => { const h = [...document.querySelectorAll("h3")].find(e => e.textContent.includes("What does our model expect")); if (!h) return false; const top = h.getBoundingClientRect().top + scrollY - 110; window.scrollTo({ top, behavior: "instant" }); return Math.round(scrollY); })()`;
console.log("explorer found:", await js(scrollToAsk));
await sleep(12000); // let the explorer's first live call finish (Modal can cold-start)
await js(scrollToAsk);
await sleep(800);
await shot("10_website_live_prediction.png");
// loading state: click "Ask the model" and capture immediately
await js(`[...document.querySelectorAll("button")].find(b => b.textContent.trim().endsWith("Ask the model")).click()`);
await sleep(60);
await shot("11_website_loading_state.png");
await sleep(8000);
// error state: block the proxy route, ask again, capture the error message
await cdp("Network.setBlockedURLs", { urls: ["*/api/predict*"] });
await js(`[...document.querySelectorAll("button")].find(b => b.textContent.trim().endsWith("Ask the model")).click()`);
await sleep(2500);
await js(scrollToAsk);
await sleep(500);
await shot("12_website_error_state_api_unreachable.png");
await cdp("Network.setBlockedURLs", { urls: [] });

ws.close();
chrome.kill();
await sleep(800);
try {
  fs.rmSync(PROFILE, { recursive: true, force: true });
} catch {}
console.log("done");
