# Version 4 draft: what changed in the model

**Draft. The student has not approved it.** Version 3 still runs by default and gives exactly the same numbers as before. Every version 4 part must be switched on.

Units are thousand barrels a day. One step is one month.

## D1. How buyers choose a seller

Each month a buyer tries to move part of its unfilled orders:

> W = switching × (sum over its suppliers of ordered − delivered)

| Setting | Rule |
|---|---|
| `cutoff` (version 3) | Split W by free room (capacity − order). A seller counts as full if even a tiny part of the order was not delivered |
| **`choice` (version 4)** | **Split W by free room × reliability^p, never above a seller's free room** |
| `gradual` (earlier draft) | Shrink each seller's room to room × reliability^p, then split by that. Kept only for comparison |

- **Reliability** is the share of its orders the seller delivered that month, the same for all its buyers. A seller with no orders is judged by what it could still deliver: spare export ability ÷ normal exports, at most 1.
- **p** is `sellerStrength`. It is tested at 3, 30 and 300.

**How `choice` works**
1. Give each seller a weight: free room × reliability^p.
2. Split W in proportion to the weights.
3. If a seller would get more than its free room, fill it and split the rest among the others again.

So the amount placed is always min(W, free room of all sellers that deliver something). **p changes who gets the orders, not how much is moved.** Each buyer's total orders also stay constant. Example: 10 to place, free rooms 8 and 8, reliability 100% and 50%.

| p | First seller | Second seller |
|--:|--:|--:|
| 1 | 6.7 | 3.3 |
| 3 | 8 | 2 |
| 300 | 8 | 2 |

**Why the rule was changed:** in `gradual`, a high p also shrank the total room, so less was moved. At 300 it acted almost like the old cutoff.

**Keep in mind**
- **There is no evidence for this formula or for any p.** Run all three and report all three.
- Over a whole run, total switching can still differ between strengths, because different choices lead to different shortages later. Only the rule for the amount is the same.
- A seller counts as a choice even if it just shorted the buyer. So part of what is "moved" can return to it. `movedAwayShare` reports how much really reached another seller: in 2019, for a Saudi disruption, 40%, 53% and 91% at p = 3, 30 and 300.
- A seller that delivers nothing is never chosen. One that delivers almost nothing can still get leftover orders when all better sellers are full.
- No jumps were found in 2019 tests for Saudi Arabia and the Middle East. At p = 300, results still change direction several times as switching rises.

## D2. Where spare capacity is

The world total is the same in every scenario: `spareShare` × world production that year. At 3% in 2019 it is 2,462.

| Scenario | Saudi Arabia | Other Middle East | Everybody else |
|---|--:|--:|--:|
| `even` | by output | by output | by output |
| `saudi` | 70% | 20% | 10%, by output |
| `middle_east` | 90% shared by output | (same 90%) | 10%, by output |

**These are alternative assumptions, not historical facts.** The 70% and 10% are round numbers with no source. EIA supports only the broad idea that OPEC's spare capacity is mostly in the Middle East.

**Why 10%:** it keeps the scenarios clearly concentrated, but no producer is stuck at exactly its normal output. Using the same 10% in both means they differ only in how the other 90% is split inside the Middle East. `spareResidual` changes it, and the side test tries 0% and 20%.

For each place: output limit = (normal output + spare) × share still working. Export limit = normal exports + spare. For the disrupted place, spare is 0 in both while `targetSpare` is 0 and the disruption lasts.

Two differences from version 3:
- **All spare can be exported.** In version 3 about half of it could never leave. A little still cannot under `even` (about 124 of 2,462 in 2019). Nearly all of that is China's, whose only export route is very small.
- **`targetSpare` 0:** a disrupted place cannot use its own spare until it has fully recovered. A 50% loss is then really 50%.

The *installed* total is constant, but the *usable* total is not:

| Usable spare, 2019 | Saudi Arabia hit | Middle East hit | Russia hit |
|---|--:|--:|--:|
| `even` | 2,163 | 1,971 | 2,137 |
| `saudi` | 739 | 1,970 | 2,414 |
| `middle_east` | 1,623 | 1,085 | 2,414 |

- **With Saudi Arabia or the Middle East disrupted, comparing scenarios mixes two things:** where spare is, and how much is left. Do not call that a pure location effect. `usableSpare` and `spareCoverage` (usable spare ÷ lost output) are in every result.
- **`targetSpare` 0 is all or nothing.** Even a small loss locks away all of that place's spare until recovery. This matters most in the 10% runs of the main grid, so the side test runs `targetSpare` 1.

## D3. Places with unreliable data

**Every place stays in the network and in the world totals.** Some are left out of conclusions about single places:
- **Turkey and Taiwan:** always.
- **Any other place graded "poor":** only in the years it is poor. If any of the four quantity versions gives a poor grade that year, the place is left out in all of them. Otherwise two versions would be compared over different places.

| Year | Left out besides Turkey and Taiwan |
|---|---|
| 2017 | Canada, West Africa, South Africa, United Kingdom |
| 2018 | Canada |
| 2019 | Canada, Oceania |
| 2020 | Caribbean |
| 2021 | West Africa |
| 2022 | Caribbean, Oceania, West Africa, South Africa |
| 2023 | Canada, South Africa, Saudi Arabia (poor only as reported) |
| 2024 | Canada, Caribbean, Oceania |

These places cannot be named hardest hit, do not count in the `...Checked` columns or `passedOnPerLostBarrel`, and cannot be the disrupted place in a research run. `excludedPlaces` lists them in every result.

**"Unchecked" is not the same as poor.** It means JODI has too little data to compare. Those places stay in, with "unchecked" shown beside their name. The Middle East region is unchecked in every year, so its disruptions are reported separately.

Older columns that still include every place, and must not be used for place conclusions: `nonBuyerShare`, `placesShort`, `worstMonth`, and the planner's "worst monthly share".

## D4. Trade quantities

| Version | Quantities |
|---|---|
| `reported` | Exactly as in BACI. Missing ones count as no barrels, and impossible ones stay in |
| `corrected` | Low, high and missing ones replaced by value ÷ median price. Same numbers as version 3 |
| `low_only` | Only those with a price that is too low |
| `low_and_missing` | Too low and missing ones. Used in the regression, not in the main grid |

**Impossible years.** In `reported`, some countries export far more oil than they produced and imported: Switzerland in 2017 (507), the UAE in 2023 (4,123) and 2024 (2,542), Libya in 2023 (538). These years cannot be used with `reported` in research runs. The limit is 500, a round number chosen before the full list was seen. Switzerland is only just over it, and the limit was not moved to let it through.

**Weak spots**
- `reported` also drops oil whose quantity is missing although its value is known (332 in 2019). So it is not simply "the raw truth".
- The rule for prices that look *too high* has weak support. It adds 722 in 2019, and in the corrected data Italy's imports are 30% to 41% above JODI in 5 of 8 years. A stricter limit has not been tested.

`data/oil_v4/changed_quantities.csv` lists every original next to its replacement. `version_comparison.csv` compares each version with JODI. **No version wins in every year.** `corrected` is usually closer for exports, and `reported` or `low_only` for imports.
