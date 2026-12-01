# The Ranking Illusion (frontend prototype)

An interactive, scroll-driven data story for **Rated for Whom? Auditing Neighborhood Safety Scores in Charlotte**.
It walks the reader through eight chapters:

1. **The first impression**: pick which of two real neighborhoods has the higher crime rate, using raw counts only.
2. **The missing number**: a scrollytelling reveal that adds residents, then flips the answer with a per-resident rate.
3. **The ranking illusion**: a bump chart of all 453 NPAs across raw count, per resident and model forecast, followed by a hands-on ranking and map.
4. **The label lottery**: build or spin any of the 84 score recipes and see who gets labeled "worst 10%".
5. **Can a model do better?**: the naive baseline vs. the selected Poisson model (vehicle theft, burglary & robbery).
6. **How the apps score you**: what five scoring apps say vs. our reconstructions, feed apps, the backtest, the decoy, and the violent-crime model (offline).
7. **Your neighborhood**: history for both outcomes, comparison, Label Lottery odds, and live predictions from the deployed API.
8. **What it means**: findings, limitations and sources.

This folder is self-contained. It does not modify the D3 model, the D4 API, or any other part of the repository.

## Run

```bash
cd ranking-illusion
npm install
npm run dev          # http://localhost:3000  (use -- --port 3210 for another port)
```

## Data

`npm run data` regenerates everything and re-runs the verification. See [VERIFICATION.md](VERIFICATION.md) for the checks and the discrepancies found.

`src/data/*.json` is generated from the repository by `scripts/build-data.mjs` (Node only, no Python):

| Output | Source |
|---|---|
| `npas.json` historical counts by offense group | `d3_modeling/data/cmpd_npa_year_offense.csv`, grouped with a JS port of `offense_groups.py` (unfounded + non-criminal removed, NPAs >= 500 residents) |
| `npas.json` population / jobs / area / income | `d3_modeling/data/npa_context.csv`; terciles from `d3_modeling/results/predictions_test2025.csv` |
| `npas.json` 2026 forecasts | live D4 API `GET /npas/{npa}/outlook` (M2 Poisson GLM), cached in `scripts/.cache/` |
| `eval.json` | `d3_modeling/results/` metrics, folds, group errors, tier flags, 2025 predictions |
| `research.json` | Label Lottery (84 recipes recomputed from raw data), `app_comparison/` (apps, backtest, decoy), `d3_modeling/results/violent/`, serious-violent counts |
| `map.json` | `d3_modeling/data/npa.geojson`, simplified |

The script checks that its 2025 and 2024 counts reproduce `api/artifacts/npa_latest.csv` exactly for every NPA, and it aborts if they do not.

```bash
node scripts/build-data.mjs            # rebuild (reuses cached API forecasts)
node scripts/build-data.mjs --refresh  # re-query the live API for all 453 NPAs
```

## Live predictions

The neighborhood profile auto-fills the 8 model inputs from the NPA's 2025 data and calls the deployed API's
`POST /predict` through `src/app/api/predict/route.ts`. The API sends no CORS headers, so the call has to go
through this server-side proxy. Override the target with `SAFETY_API_URL`. Edited inputs are labeled
"What-if scenario". If the API is unreachable, the cached forecast is shown and labeled as cached.

## Code map

- `src/components/story/`: one file per chapter (`landing`, `challenge`, `reveal`, `illusion`, `model-chapter`, `explorer`, `conclusion`), plus `scrolly.tsx` (scroll-step trigger), `chrome.tsx` (progress bar, chapter openers), `state.tsx` (shared story state).
- `src/lib/data.ts` (rankings, tiers, formatting) and `src/lib/geo.ts` (map projections).
- `public/img/`: two CC BY-SA photos copied from `game/img/`, credited on the page and in `game/data/photo_credits.json`.

## Stack

Next.js 16 (App Router), Tailwind CSS 4, shadcn/ui (Base UI), Motion, Recharts, d3-geo. Fonts: Instrument Serif, Newsreader, Geist.

## Google Street View

Chapter 01 and the neighborhood explorer show real, interactive Street View panoramas, loaded only through the
official Maps JavaScript API (`StreetViewService` + `StreetViewPanorama`, via `@googlemaps/js-api-loader`). There are no
scraped or static images. Without a key, the page shows an honest fallback: the neighborhood's location from the project's
own boundary data.

### Configure the key

1. In Google Cloud Console, create or choose a project with billing enabled.
2. **APIs & Services → Library**: enable **Maps JavaScript API**. Street View panoramas and `StreetViewService` lookups
   are part of it, so no separate Street View API is needed for this page.
3. **APIs & Services → Credentials → Create credentials → API key**, then restrict it:
   - **Application restrictions:** *Websites*, with only the origins that serve the site, e.g. `http://localhost:3210/*`
     and, once deployed, `https://your-domain.example/*`.
   - **API restrictions:** *Restrict key* → **Maps JavaScript API** only.
   - Optionally set a daily quota cap. Each panorama view is a billable "Dynamic Street View" load.
4. Copy `.env.example` to `.env.local` (gitignored) and set:

   ```
   NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your-browser-key
   ```

5. Restart `npm run dev`. `NEXT_PUBLIC_` variables are read at start-up, and the key ends up in the browser bundle
   by design, which is why the restrictions above matter. Never put a server or unrestricted key here.

If the key is rejected, the page shows "Street View couldn't load" with the reason instead of a broken frame.

### Starting points

- NPAs 138, 21, 392 and 315 have **designated** starting points in the project brief, but their coordinates are not
  in the repository yet. **Temporarily**, they start from their geographic centroid like every other NPA, and the
  panorama chip says "temporary start (centroid)". To switch to the designated points, fill them in
  `src/lib/streetview-config.ts` (citing the source); those values override the centroid.
- Every other NPA starts at its geographic centroid (`src/data/points.json`, generated by `scripts/build-data.mjs` from
  the NPA boundaries; all 457 centroids fall inside their own NPA).
- The page searches outward (50 m → 1 km) for outdoor imagery and accepts a panorama only if it lies inside the NPA
  (checked against the simplified boundary). Otherwise it says no imagery was found inside the neighborhood.
- Google's attribution stays visible at the bottom of each panorama. Street names are hidden in Chapter 01 so the guess
  isn't spoiled, but they're shown in the explorer.
