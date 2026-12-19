# Event definition, version 2.0

Written 2026-12-12, after the Phase 1 diagnosis and **before** looking up any event outside the original 30. Settings are in `src/config_v2.py`. Version 1 is unchanged.

## The idea
A trade collapse leaves two records: the seller's export book and the buyers' import books. Version 2 accepts a collapse only if both books describe the same trade to begin with, and both show it falling.

## The rules

| | Rule | Why |
|---|---|---|
| A | Already one of the 689 strict BACI events | Unchanged, so version 2 can only be stricter. Keeps the minimum size of USD 10 million, 10% of world exports and 5 buyers |
| B1 | Exporter published its own data for both years | Without it there is only one book |
| B2 | The product code means exactly the same thing in both years | Otherwise a "fall" can just be goods moving to a new code |
| B3 | The exporter's starting total is within 2x of BACI's | Import values include freight and insurance, so small gaps are normal. A gap of more than 2x means the books do not describe the same trade. Same limit as Phase 1 |
| B4 | Importers holding at least 50% of the starting value have usable reports | Same limit as Phase 1. Below half, the unseen part outweighs the seen part |
| B5 | Importers' starting total is within 2x of BACI's, for the same countries | Same reason as B3 |
| B6 | At least 5 importers recorded a purchase in the starting year | Same as the 5-buyer rule, now applied to the importers' own books, so one country's error cannot decide the event |
| C1 | Exporter's reported value fell at least 30% | In ordinary years only 8.0% of large exporter-product pairs fall this much (36,122 cases in BACI), about 1 in 12 |
| C2 | Importers' reported value fell at least 30% | Same limit, so neither book is favored |
| C3 | The importers' fall is still at least 30% if every missing importer bought exactly the same as before | Missing data must not create an event. No extra number is needed: the more data is missing, the larger the seen fall must be |

There is no separate minimum trade value in each book. A, B3 and B5 already force it, and another cut-off would be one more number to defend.

**What is judgment:** 2x, 50%, 5 importers and 30% are reasonable choices, not laws. All were already used in Phase 1. None was picked by trying values and counting confirmations. B2, B3, B5 and B6 were chosen after seeing *why* the original 30 failed, so those 30 cannot be used to test version 2.

## Missing data
- No report for a year: **missing**. It never counts as zero or as a failed event.
- Report exists, but the product is not listed: **zero trade**.
- An event that cannot be judged is removed under its own heading, separate from events where a book contradicts the fall.

## Avoiding a test that cannot fail
If the definition requires importers to report a fall, then checking those events against importer reports passes every time. That proves nothing. So the fresh sample is drawn from events passing A, B and C1 only. **C2 is held out and tested** with the original Phase 1 procedure, and needs 21 of 30.

## Decision rules, set now
1. Fewer than 100 usable product-years or 50 exporter-years after A to C: **STOP, and draw no sample.**
2. Otherwise draw 30 with seed 20261213, leaving out the original 30. Fewer than 21 confirmed: **STOP.**
3. "Usable" is the audit's meaning: at least 10 countries that never bought from the failed supplier, with a real spread in indirect exposure (at least 0.05 between the 25th and 75th percentile), and no second, unverified collapse in the same product and year.
4. A loosest version (both books fall 30%, without B2, B3, B5, B6, C3) is counted for information only. It shows whether strictness caused a STOP. It cannot rescue the project.

## What version 2 still cannot show
BACI and both books come from UN Comtrade. Agreement shows the fall was recorded by both sides. It does not show the cause, or that the supplier "failed" rather than lost customers.
