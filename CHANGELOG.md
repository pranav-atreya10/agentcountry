# Change log

Newest first. "Passed on" means extra shortage at places that do worse because other buyers switch suppliers.

## Version 4.0-draft.2 (19 December 2026, branch `v4-draft`)
Fixes after an independent review by a second AI. Findings: `docs/V4_REVIEW.md`.

**Model**
- Gradual rule: a seller that delivers nothing no longer looks healthy again once everybody has left it.
- New output `movedAwayShare`: how much of what buyers tried to move reached a different seller.

**Data**
- New version `low_and_missing`.
- New check for countries exporting over 500 kb/d more than they had. Found: Switzerland 2017, UAE 2023 and 2024, Libya 2023, all in `reported` only.

**Experiment runner**
- Every plan needs a hypothesis and `"approved": true`. The only exception is a software check (2019 only, at most 50 runs). Before, leaving out one line was enough to skip approval.
- Refuses Turkey or Taiwan as the disrupted place, impossible data years, unstated choices, settings that cancel each other, and runs too short to show recovery.
- New outputs `usableSpare`, `movedAwayShare` and `relievedChecked`.
- `main_v4.json`: strengths 3/30/300, `targetSpare` 0 and 1, `low_only` added, Nordic countries dropped. 7,776 runs, **not run**.

**Page**
- Marks Turkey and Taiwan as unreliable, and warns when a year's quantities are impossible.

**Tests**
- Exact hand-worked cases added. 20 deliberate faults were planted and all were caught. 8 of them had slipped past the first set of tests.

**Fixed along the way**
- The baseline's checksum list named a private notes file, so its test would have failed on every fresh copy.
- `regression/changes_2019.csv` had unquoted commas and could not be loaded. A test now loads every published table.

## Version 4.0-draft.1 (19 December 2026, commit `04037c9`)
- **D1** `sellerRule: "gradual"` with `sellerStrength`. The old rule stays the default.
- **D2** Spare capacity by place: `even`, `saudi`, `middle_east`, same world total. `targetSpare` decides whether the disrupted place can use its own.
- **D3** Turkey and Taiwan stay in the network but cannot be named hardest hit. New `...Checked` outputs leave them out.
- **D4** `data/oil_v4/` holds the reported and corrected quantities side by side. `data/oil/` is untouched.
- **D5** "No crude use" is no longer given to places that JODI shows using crude. Affects 6 labels in 2017 to 2024, including Turkey 2018.
- **D6** Unknown settings stop the run. Manifests record the code version and a fingerprint of the results.
- **D7** New grid, with no runs at 0% switching.
- **D8** The skipped test now runs everywhere, on invented files.

## Version 3 (tag `baseline-v3`, commit `6df60b5`)
The baseline. Frozen copy with checksums: `archive/simulator_v3_baseline/`. With version 4's settings off, every result is identical to it.
