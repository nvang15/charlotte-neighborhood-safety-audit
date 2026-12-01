# D5: Working application and tests

**Rated for Whom? · The Ranking Illusion**, a Vercel frontend backed by the live Modal prediction API.

| Deliverable | Where |
|---|---|
| Website URL | https://rated-for-whom.vercel.app/ |
| Frontend code | https://github.com/nvang15/charlotte-neighborhood-safety-audit/tree/5396186/ranking-illusion (branch `ranking-illusion-prototype`, commit `5396186`); the code is in `ranking-illusion/` in this repo |
| Live Modal API | https://jconrad8--charlotte-npa-crime-rate-api-serve.us-east.modal.run (interactive docs: `/docs`); API code in `api/` |
| Postman collection with assertions | `postman/D5_Charlotte_NPA_API.postman_collection.json` (12 requests, 35 assertions) |
| Screenshots of passing calls against the deployed API | `screenshots/` (listed below) |
| Full run record | `evidence/newman-report.html` (open in a browser), `evidence/newman-run.json`, `evidence/newman-cli-output.txt` |

## Result

Run on Nov 30, 2026, 11:34 PM ET, with newman 6.2.1 (Postman's command-line runner), against the deployed services:
**12/12 requests succeeded, 35/35 assertions passed, 0 failures**, average response 95 ms.

## How the requirements are met

- **Deployed Vercel frontend + live Modal API.** The browser calls the site's own `/api/predict` route (`ranking-illusion/src/app/api/predict/route.ts`). That route forwards the request server-side to the Modal API, because the API sends no CORS headers. The response is tagged `source: "live"` (test 4 checks this).
- **Useful inputs.** In "Ask the model" (`src/components/story/explorer.tsx`), every model input is an editable number, pre-filled from the neighborhood's 2025 data. Screenshot 10.
- **Actual results.** Each forecast is the API's answer: the rate per 1,000 residents, the expected count, and the percentile among neighborhoods. The result carries a "LIVE API" tag. Screenshot 10.
- **Loading state.** While a call is in flight, the button shows a spinner and is disabled. Screenshot 11.
- **Error state.** If the API can't be reached, the page says "The live model didn't respond (…)" and falls back to the saved forecast, labeled as saved. Screenshot 12 was taken with the `/api/predict` request blocked in Chrome.

## What the collection tests

1. **Service.** `/` redirects to `/docs`. `/health` reports ok, the model is loaded, and the model fingerprint matches the D4 artifact (`cb1d83b80de3`). `/pipeline-info` lists the 8 inputs, the pipeline steps, and that 2025 is held out as the test year.
2. **Valid predictions.** `POST /predict` reproduces the golden outputs: 18.465 for the illustrative case and 66.401 for Sugar Creek West (NPA 138), each within ±0.001. `GET /npas` covers 453 neighborhoods. `GET /npas/138/outlook` agrees with `POST /predict`.
3. **Error handling.** Population below 500, a missing field, and a negative count each return 422, and the response names the field. An unknown NPA returns 404.
4. **Frontend to live API.** `POST https://rated-for-whom.vercel.app/api/predict` returns 200 with `source: "live"`, the Modal URL, and the same 18.465 as calling Modal directly.

To re-run it, import the collection into Postman and choose **Run collection**. Or, from the command line: `npx newman run postman/D5_Charlotte_NPA_API.postman_collection.json`

## Screenshots

| File | Shows |
|---|---|
| 01_postman_run_summary.png | Run summary: 1 iteration, 35 assertions, 0 failed, 0 skipped |
| 02_calls_overview.png | 12 requests · 0 failed · 35/35 assertions |
| 03_calls_service.png | `/`, `/health`, `/pipeline-info`: request, response, test results |
| 04_calls_predictions.png | `/predict` golden outputs, `/npas`, `/npas/138/outlook` |
| 05_calls_error_handling.png | The 422 and 404 cases, each with the error the API returned |
| 06_call_vercel_proxy_to_modal.png | Vercel `/api/predict` returning the live Modal answer |
| 07_live_api_health.png | The deployed `/health` in Chrome |
| 08_live_api_swagger_docs.png | The deployed interactive API docs |
| 09_website_landing.png | The live website |
| 10_website_live_prediction.png | Inputs and a live prediction, tagged "LIVE API" |
| 11_website_loading_state.png | Loading state: spinner, button disabled |
| 12_website_error_state_api_unreachable.png | Error state when the API can't be reached |

Screenshots 01–06 come from this run's own results. Screenshots 07–12 are the deployed pages in Google Chrome, captured in headless mode (`tools/shoot.mjs`).
