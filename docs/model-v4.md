# Version 4 draft: what changed in the model

**Draft. The student has not approved it.** Version 3 still runs by default and gives exactly the same numbers as before. Every version 4 part must be switched on.

Units are thousand barrels a day. One step is one month.

## D1. How buyers judge a seller

Each month a buyer moves part of its unfilled orders to its other suppliers. `W` is the amount it wants to move:

> W = switching × (sum over its suppliers of order − delivered)

It is shared in proportion to the **room** on each route `k`:

> moved to k = min(W, total room) × room(k) ÷ total room

Only the meaning of "room" changes.

| Rule | Room on route k |
|---|---|
| Version 3, `cutoff` | capacity − order, but **0 if even a tiny part of the order was not delivered** |
| Version 4, `gradual` | (capacity − order) × (delivered ÷ order)^**p** |

`p` is `sellerStrength`. "Delivered ÷ ordered" is the seller's share for that month, which is the same for all its buyers. A seller with no orders at all is judged by what it could still deliver: spare export ability ÷ normal exports, at most 1.

| Seller delivered | p = 3 | p = 10 | p = 30 | p = 300 |
|--:|--:|--:|--:|--:|
| 99% | 0.97 | 0.90 | 0.74 | 0.05 |
| 90% | 0.73 | 0.35 | 0.04 | almost 0 |
| 50% | 0.13 | 0.001 | almost 0 | almost 0 |

- **Why this shape:** it has no jump, a perfect seller keeps full room, and a seller that delivers nothing gets none.
- **Evidence for the shape or for p: none.** Run every strength and report all of them.
- 10 and 30 were first tried during the audit, and 3 was added as a weaker case. The reviewer then showed that 3, 10 and 30 are too alike, so the proposed main grid uses 3, 30 and 300.
- **Results do not move in one direction with p.** A middle strength can give more or less than both ends. Never report only one.
- **300 is almost the old cutoff.** It has no true jump, but it is steep. In the 2019 tests, more spare could raise "passed on" again (Middle East and Saudi Arabia), which never happened at 3, 10 or 30.
- **p changes two things at once.** A higher p makes buyers pickier, and it also shrinks the total room, so less is moved overall. The two effects cannot be told apart from p alone. `movedAwayShare` shows how much really moved.
- Part of what a buyer "moves" goes back to the seller that shorted it. In the 2019 tests only 37% to 49% of it reached another seller for Saudi Arabia, Russia, the USA and the Middle East at p = 3 to 30 (53% in one case). So "40% switching" is a setting, not the share that really moves.
- At p = 30 with 80% switching, some long runs keep wobbling a little instead of settling.

## D2. Where spare capacity is

The world total is the same in every scenario: `spareShare` × world production that year. At 3% in 2019 it is 2,462.

| Scenario | Who holds it |
|---|---|
| `even` | Every producer, in proportion to output |
| `saudi` | 70% Saudi Arabia, 30% other Middle East |
| `middle_east` | Saudi Arabia and other Middle East, in proportion to output |

**These are alternative assumptions, not historical facts.** The 70/30 split is a round number meaning "mostly Saudi Arabia" and has no source. EIA supports only the broad idea that OPEC's spare capacity is mostly in the Middle East.

For each place: output limit = (normal output + spare) × share still working. Export limit = normal exports + spare. For the disrupted place, spare is 0 in both while `targetSpare` is 0 and the disruption lasts.

Two differences from version 3, kept separate so their effects can be measured:
- **All spare can be exported.** In version 3 the export limit rose only by the same percentage as output, so about half of it could never leave. `even` is therefore not identical to version 3. A little still cannot be exported under `even` (about 124 of 2,462 in 2019). Nearly all of that is China's, whose only export route is very small.
- **`targetSpare` 0:** a disrupted place cannot use its own spare until it has fully recovered. A 50% loss is then really 50%. The *installed* total stays the same, but the *usable* total does not. See the table below.

| Usable spare, 2019 | Saudi Arabia hit | Middle East hit | Russia hit |
|---|--:|--:|--:|
| `even` | 2,163 | 1,971 | 2,137 |
| `saudi` | 739 | 1,724 | 2,462 |
| `middle_east` | 1,530 | 932 | 2,462 |

What to watch for:
- **With Saudi Arabia or the Middle East disrupted, comparing scenarios mixes two things:** where spare is, and how much is left. Do not call that a pure location effect. `usableSpare` is in every result, and the main grid runs `targetSpare` 0 and 1.
- **`targetSpare` 0 is all or nothing.** Even a 5% loss locks away all of that place's spare, and all of it returns at once on full recovery. That is odd for small losses. The planned runs use a 50% loss.
- **`saudi` and `middle_east` give every other producer no spare at all.** That is extreme. In the reviewer's 2019 test, adding 1% spare everywhere cut "passed on" from 160 to 111 million barrels for a Saudi disruption. Whether to add this is the student's decision.

## D3. Turkey and Taiwan

They stay in the network and in every world total. They can never be named hardest hit, and they cannot be chosen as the disrupted place in an approved experiment grid. Results have `...Checked` columns that leave them out, plus `excludedPlaces` and `lostByExcluded`. The reasons are in `simulation/js/data-issues.js`.

Three older columns still include them and must not be used for place conclusions: `nonBuyerShare`, `placesShort` and `worstMonth`. The planner's "worst monthly share" also covers every place, including tiny users such as North Korea.

**Other places also have poor data in some years and are not excluded** (grades in `data/oil_v4/node_balances.csv`): Canada 5 of 8 years, South Africa 3, West Africa 3, the Caribbean 2, Oceania 3. Results name the grade beside the hardest-hit place. Whether to exclude more is the student's decision.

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
