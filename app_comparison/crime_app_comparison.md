# How Popular Crime Apps Score a Neighborhood

Research notes for the D5 frontend's "How the apps score you" tab, gathered Nov 30, 2026 from each company's public pages and from news and research coverage. **We have not seen any app's code or exact formula.** Each row describes what the company says publicly, mapped onto the five recipe choices our Label Lottery varies (`d3_modeling/spin_engine.py`).

Our wording: we call these scores **unvalidated** or **naive recipes**. We don't call them fraudulent. We can show that a recipe gives unstable or less accurate results, but we can't show anyone meant to deceive.

## 1. Apps that give a place a score or grade

| App | Which crimes | Divided by | Area | Compared against | Fills gaps with a model? | Accuracy claim | Disclaimer |
|---|---|---|---|---|---|---|---|
| **NeighborhoodScout** | "All crimes," plus violent and property sub-ratings; no severity weights stated | Per 1,000 residents | Neighborhood (census tract) and city | National percentile, 0–100, where 80 = safer than 80% of U.S. neighborhoods | **Yes.** It estimates neighborhood crime from agency-level data using "80 proprietary formulas" | "Upwards of 90% accuracy," with no method given | It says the scores shouldn't be used to judge police effectiveness |
| **CrimeGrade** | Overall, violent, property and other; weighted by severity and "cost of crime" | Per 1,000 residents | City, zip and neighborhood, each graded only against its own level | Percentile turned into a letter, A+ to F | **Yes.** A model fills reporting gaps using demographic, geographic and historical patterns | "Up to 99%" match in its own validation, not independently checked | Not found |
| **AreaVibes** | Violent (murder, rape, robbery, assault) weighted 65%; property (burglary, theft, vehicle theft) 35% | Per 100,000 residents | City (crime is one of nine parts of a "livability" score) | National average, 0–100, with letter cutoffs (A+ is 83–100, F is 0–49) | Not stated | None | None. Local news has called its crime data inaccurate |
| **Niche** | FBI crime data plus CDC health data and resident surveys | Not stated | Town and neighborhood | Letter grade | Not stated | None found | Not found (its methodology page blocked our fetch) |
| **SafeWise** | Violent and property, weighted equally after scaling within each state; arson excluded | Per 1,000 residents | City (only cities above their state's median population) | Rank within state and nationally | No. It drops cities with incomplete reports | None | **Detailed.** It calls FBI data "one-dimensional" and warns that commuters and students skew population figures |

## 2. Apps that show a feed of incidents (no score, but they shape how safe people feel)

| App | Source | What a user actually sees | Known problems |
|---|---|---|---|
| **Citizen** | Police, fire and EMS radio, transcribed by AI and summarized by staff; also social media and user reports | Live alerts within a radius | Alerts are built from 911 dispatch traffic, before anyone confirms what happened, and false alarms aren't reliably corrected |
| **SpotCrime** | Police record systems and dispatch data (about 90%), with local news where police don't release data | Pins on a map, capped at about 300 per city view | Pin density follows how many reports there are, not how many people live there |
| **Ring Neighbors / Nextdoor** | Posts by residents, often doorbell video | Posts about "suspicious" people or activity | The Markup found over 30% of Neighbors posts sent to the LAPD weren't about crime. A 2022 study found Neighbors may work as a "racial gatekeeping" tool in Los Angeles |
| **LexisNexis Community Crime Map and similar** | Feeds sent directly by participating police agencies | Pins by offense type | Same counting problem as SpotCrime. We couldn't confirm whether CMPD feeds it |

## 3. Companies that stopped showing crime data

In 2020, **Realtor.com and Redfin** removed crime data from listings. Their reasons were concerns about racial inequity and the fact that reported-crime statistics "may not reflect actual risk" because many crimes go unreported. Redfin considered the national victimization survey as a replacement and rejected it too.

The FBI also warns against these rankings. Its guidance *UCR Statistics: Their Proper Use* "strongly discourages" ranking places by crime counts alone, because rankings ignore population mix, economic conditions and local reporting practices.

## What this means for our project

1. **Feed apps show the naive recipe.** A map of pins or a stream of alerts is a raw count, which is our baseline B0. In our 2025 backtest, B0 was the least accurate recipe:

   | | Naive count (B0) | Our model (M2) |
   |---|---|---|
   | Average error (rate per 1,000) | 5.36 | 2.96 |
   | Actual top-10% areas caught | 38% | 73% |
   | Large-population areas flagged (6.1% actually belong) | 20.5% | 6.8% |

2. **No scoring app publishes an out-of-sample test.** We found two accuracy claims: NeighborhoodScout's "90%" and CrimeGrade's "99%." Neither explains its test. Our D3 note includes a test on a held-out year (temporal cross-validation, then 2025). That test is our main advantage.
3. **Two apps estimate neighborhood crime instead of counting it.** NeighborhoodScout and CrimeGrade model neighborhood-level crime from wider data. Charlotte publishes incident-level CMPD records, so we can count instead of estimating.
4. **The apps disagree on their recipes.** Per 1,000 vs per 100,000 residents, severity weights vs none, national vs local comparison, city vs tract. Those are exactly the choices our Label Lottery varies. Across our 84 recipes, **121 of 453 NPAs land in the "worst 10%" under at least one recipe, but only 6 land there under every recipe.** A typical NPA's rank moves 118 places depending on the recipe (`d3_modeling/results/lottery_summary.json`).
5. **Only SafeWise explains its limits in any detail.** Our frontend should show limits next to every number.

## Backtest: app recipes vs our model vs the decoy

Script: `backtest_app_recipes.py`. Results: `results/app_recipe_backtest.csv` and `.json`. Chart: `figs/app_recipe_backtest.png`.

We rebuilt each app's published recipe from CMPD 2024 reports for all 453 NPAs. Then we checked which NPAs each score flagged against what actually happened in 2025, on two outcomes:

- **Reliably-reported crime:** vehicle theft, burglary and robbery. This is the D3 target, the outcome our model was trained on.
- **Serious violent crime:** homicide, rape, robbery and aggravated assault. Our model never trained on this.

The **decoy** is the clearance Random Forest from the video (`crime-final-project/decoy_npa_scores.py`). It reproduces the video's numbers exactly: 80.3% accuracy and AUC 0.858. Its neighborhood score is the share of each NPA's reports the model predicts will go unsolved.

| Score | Spearman, reliable | Top-10% caught, reliable | Spearman, violent | Top-10% caught, violent | Share of large-population NPAs flagged | Sugar Creek West rank | Myers Park rank |
|---|---|---|---|---|---|---|---|
| Pin map, raw count (Citizen, SpotCrime) | 0.86 | 40% | 0.83 | 40% | **21%** | 36 | 107 |
| All crimes per resident (NeighborhoodScout-style) | 0.93 | 62% | 0.89 | 60% | 7% | 4 | 299 |
| Cost-weighted per resident (CrimeGrade-style) | 0.85 | 38% | 0.83 | 56% | 4% | 4 | 345 |
| 65/35 violent/property per resident (AreaVibes-style) | 0.92 | 60% | 0.90 | 76% | 7% | 5 | 321 |
| **Our model: Poisson GLM (M2)** | **0.95** | **73%** | 0.89 | 60% | 7% | 4 | 311 |
| Our simple fix: smoothed rate (M1) | 0.94 | 71% | 0.86 | 47% | 7% | 10 | 329 |
| **Our violent model: Poisson GLM** | 0.91 | 51% | **0.92** | **80%** | 6% | 2 | 349 |
| **Decoy: predicted % unsolved (AUC 0.86)** | **0.20** | **18%** | **−0.08** | **7%** | 11% | **393** | **73** |
| *Actual 2025 (the answer key)* | | | | | *5%* | *8* | *314* |

How to read it: rank 1 means the score calls that NPA the most dangerous of the 453. A random guess catches 10% of the top tier.

**What the backtest shows:**

1. **A model with excellent statistics can still be useless for this question.** The decoy has 0.86 AUC on its own task, but it barely tracks actual crime (Spearman 0.20) and ranks areas *backwards* on violent crime (−0.08). It puts Sugar Creek West 393rd of 453, which reads as one of the safest, and Myers Park 73rd. In reality they're 8th and 314th. The model answers "will this report be solved?", and that question becomes misleading once it's packaged as a neighborhood safety score. This is the main thing to say about **misleading models**: the statistics were honest, but the question was swapped.
2. **The pin-map recipe is the weakest honest one.** Raw counts caught 40% and flagged 21% of large-population NPAs, about four times the 5% that actually belong in the top tier.
3. **Dividing by residents does most of the work.** The NeighborhoodScout-style recipe, at the NPA level with local data, does reasonably well. This tests the *recipe*, not the real app. The real apps use FBI agency data, modeled tract estimates, or a single city-wide grade (AreaVibes and SafeWise give every Charlotte neighborhood the same score).
4. **Severity weighting makes the CrimeGrade-style recipe noisy.** One homicide adds about 2,500 thefts' worth of cost, so small NPAs swing on single events. It caught 38% on reliable crime.
5. **Each model is best at what it was trained for.** The D3 model led on reliably-reported crime (73%), but on violent crime the AreaVibes-style 65/35 weighting beat it (76% vs 60%). So we built a violent-crime model with the same validation (`d3_modeling/evaluate_violent.py`; see `d3_modeling/violent_model_note.md`). It leads on violent crime (80%) and does poorly on property crime (51%). A real safety score should report **both outcomes separately** instead of blending them into one grade.
6. **None of the per-resident recipes over-flag low-income NPAs much** (16–24% flagged vs 18% actual). The decoy flags only 7% of them because it doesn't measure crime at all.

**Caveats:**
- The recipes are reconstructions applied at the NPA level, so these aren't the apps' actual outputs.
- "Serious violent crime" uses the FBI definition: murder, forcible rape, robbery, aggravated assault. Justifiable homicide, negligent manslaughter and statutory rape are excluded (`offense_groups.is_serious_violent`).
- The cost weights are McCollister, French & Fang (2010), standing in for CrimeGrade's unpublished weights.
- The decoy is scored on its 2025 predictions, the same year as the outcome, which works in its favor. It covers only the 408 NPAs that appear in its incident file.
- These results come from one city and one test year.

## What we couldn't verify

- The CrimeGrade and Niche methodology pages and CrimeGrade's Charlotte page returned HTTP 403 to our fetcher. Their rows come from search excerpts of their own pages and from news coverage. Open them in a browser before presenting.
- Exact formulas, weights and time windows are proprietary for every scoring app.
- We didn't confirm whether Trulia still shows crime heat maps.
- We have no app's actual Charlotte scores. To compare app output with ours, someone needs to look up Sugar Creek (NPA 138/21) and Myers Park (NPA 392) by hand on each site and screenshot the result with the date.

## Sources

- NeighborhoodScout help center: [What is the Crime Index?](https://help.neighborhoodscout.com/support/solutions/articles/25000001997-what-is-the-crime-index-), [What makes your methodology unique?](https://help.neighborhoodscout.com/support/solutions/articles/25000001996-what-makes-your-crime-data-methodology-unique-), [Where do you get your crime data?](https://help.neighborhoodscout.com/support/solutions/articles/25000001994-where-do-you-get-your-crime-data-)
- [CrimeGrade: About CrimeGrade data](https://crimegrade.org/about-crimegrade-data/) (search excerpt only)
- [AreaVibes methodology](https://www.areavibes.com/methodology/); [Farmville Herald on AreaVibes crime data](https://www.farmvilleherald.com/?p=54288)
- [SafeWise safest-cities methodology](https://www.safewise.com/research/safest-cities/methodology)
- Niche, via [Patch coverage of Niche crime grades](https://patch.com/minnesota/minneapolis/these-are-crime-grades-every-twin-cities-suburb)
- Citizen: [Wikipedia](https://en.wikipedia.org/wiki/Citizen_(app)), [Mother Jones](https://www.motherjones.com/?p=771214), [TechCrunch 2017](https://techcrunch.com/2017/03/10/banned-crime-reporting-app-vigilante-returns-as-citizen-says-its-report-incident-feature-will-be-pulled)
- SpotCrime: [spotcrime.com](https://spotcrime.com), [SpotCrime blog](https://blog.spotcrime.com/2020/09/spotcrimes-mission-to-democratize-crime.html)
- Ring Neighbors and Nextdoor: [The Markup, 2021](https://themarkup.org/privacy/2021/09/08/the-downside-to-surveilling-your-neighbors); [Calacci, Shen and Pentland, "The Cop in Your Neighbor's Doorbell"](https://pure.psu.edu/en/publications/the-cop-in-your-neighbors-doorbell-amazon-ring-and-the-spread-of-/)
- [LexisNexis Community Crime Map](https://risk.lexisnexis.com/products/community-crime-map)
- [NAR: Realtor.com and Redfin remove crime data](https://www.nar.realtor/magazine/real-estate-news/realtorcom-redfin-remove-crime-data-on-listings)
- [FBI: UCR Statistics, Their Proper Use](https://ucr.fbi.gov/ucr-statistics-their-proper-use)
