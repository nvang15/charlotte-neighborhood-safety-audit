// Server-side proxy to the group's deployed D4 API (the API sends no CORS headers,
// so the browser cannot call it directly). The model itself is never touched here.
// Vercel: allow the proxy to outlive a Modal cold start (the fetch below gives up after 20 s). Hobby allows up to 60 s.
export const maxDuration = 30;

const API =
  process.env.SAFETY_API_URL ?? "https://jconrad8--charlotte-npa-crime-rate-api-serve.us-east.modal.run";

const FIELDS = [
  "reliable", "property_other", "violent_other", "discretionary",
  "population", "jobs", "area_acres", "reliable_prev",
] as const;

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ detail: "Invalid JSON" }, { status: 400 });
  }
  const payload = Object.fromEntries(FIELDS.map((f) => [f, body[f]]));
  try {
    const res = await fetch(`${API}/predict`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
    });
    const data = await res.json();
    return Response.json({ ...data, source: "live", api: API }, { status: res.status });
  } catch (e) {
    return Response.json(
      { detail: `Prediction API unreachable: ${(e as Error).message}`, source: "unavailable" },
      { status: 502 },
    );
  }
}
