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

`p` is `sellerStrength`. If the buyer placed no order on a route, the delivered share counts as 1.

| Seller delivered | p = 3 | p = 10 | p = 30 |
|--:|--:|--:|--:|
| 99% | 0.97 | 0.90 | 0.74 |
| 90% | 0.73 | 0.35 | 0.04 |
| 50% | 0.13 | 0.001 | almost 0 |

- **Why this shape:** it has no jump, a perfect seller keeps full room, and a seller that delivers nothing gets none.
- **Evidence for the shape or for p: none.** Run every strength and report all of them.
- 10 and 30 were first tried during the audit, and 3 was added later as a weaker case. All three were kept.
- A buyer can move part of an order back to the seller that shorted it. With a low p this happens more.

## D2. Where spare capacity is

The world total is the same in every scenario: `spareShare` × world production that year. At 3% in 2019 it is 2,462.

| Scenario | Who holds it |
|---|---|
| `even` | Every producer, in proportion to output |
| `saudi` | 70% Saudi Arabia, 30% other Middle East |
| `middle_east` | Saudi Arabia and other Middle East, in proportion to output |

**These are alternative assumptions, not historical facts.** The 70/30 split is a round number meaning "mostly Saudi Arabia" and has no source. EIA supports only the broad idea that OPEC's spare capacity is mostly in the Middle East.

For each place: output limit = (normal output + spare) × share still working. Export limit = normal exports + spare.

Two differences from version 3, kept separate so their effects can be measured:
- **All spare can be exported.** In version 3 the export limit rose only by the same percentage as output, so about half of it could never leave. `even` is therefore not identical to version 3.
- **`targetSpare` 0:** a disrupted place cannot use its own spare until it has fully recovered. A 50% loss is then really 50%. The *installed* total stays the same, but the *usable* total is smaller when the disrupted place holds much of it. That is part of what the Saudi scenario means.

## D3. Turkey and Taiwan

They stay in the network and in every world total. They can never be named hardest hit, and they cannot be chosen as the disrupted place in an approved experiment grid. Results have `...Checked` columns that leave them out, plus `excludedPlaces` and `lostByExcluded`. The reasons are in `simulation/js/data-issues.js`.

## D4. Trade quantities

| Version | Quantities |
|---|---|
| `reported` | Exactly as in BACI. Missing ones count as no barrels, and impossible ones stay in |
| `corrected` | Low, high and missing ones replaced by value ÷ median price. Same numbers as version 3 |
| `low_only` | Only those with a price that is too low |

`data/oil_v4/changed_quantities.csv` lists every original next to its replacement. `version_comparison.csv` compares each version with JODI. **No version wins in every year.**
