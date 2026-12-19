# D1 to D8: completion report

19 December 2026. Branch `v4-draft`. Baseline: version 3 (tag `baseline-v3`).

## Short answer
- **D1 to D8 are all implemented and tested.** With the new settings off, results are identical to version 3.
- **The new settings change the results a lot**, so the choices behind them matter more than the code does.
- **The model is ready for your review, not for the main experiment.** Six decisions are listed at the end.
- The main experiment has **not** been run, and nothing here is a research finding. Every result below is for 2019, a year kept out of the main experiment.

"Passed on" means extra shortage at places that do worse because other buyers switch suppliers. Mb is million barrels over the whole run. kb/d is thousand barrels a day.

## What changed

| | Done | Where |
|---|---|---|
| **D1** | Gradual rule added beside the old one. Tested at strengths 3, 10, 30, 100 and 300 | `simulation/js/model.js`, equations in `docs/model-v4.md` |
| **D2** | Three scenarios with the same world total (3% of output, 2,462 kb/d in 2019), labelled as assumptions. A separate switch decides whether the disrupted place may use its own spare | `simulation/js/oil-network.js` |
| **D3** | Turkey and Taiwan stay in the network. They cannot be named hardest hit or chosen as the disrupted place. Every result says they are excluded and gives totals with and without them | `simulation/js/data-issues.js`, `metrics.js` |
| **D4** | Original and corrected quantities kept side by side, plus two partial corrections. No version is called correct | `data/oil_v4/` |
| **D5** | "No crude use" label fixed. 6 labels change to "poor", including Turkey 2018. No quantities change | `src/build_oil_versions.py` |
| **D6** | Misspelled, missing or contradictory settings stop the run. Each result records the code version and a fingerprint | `simulation/tools/experiment.js` |
| **D7** | New grid of 7,776 runs. None are spent on 0% switching, and impossible data years are skipped. It refuses to run without your hypothesis and approval | `experiments/main_v4.json` |
| **D8** | The skipped test now runs on every copy of the project, using invented files | `tests/test_phase1b.py` |

Also done: version 3 frozen with checksums in `archive/simulator_v3_baseline/`, a change log (`CHANGELOG.md`), and comparison tables (`regression/`).

## Differences from the baseline
50% loss for 6 months, 40% switching. Each row changes one thing.

**Passed on by switching (Mb)**

| Change | Saudi Arabia hit | Russia hit | USA hit | Middle East hit |
|---|--:|--:|--:|--:|
| **Version 3** | **87** | **71** | **17** | **81** |
| D1, strength 3 | 60 | 146 | 46 | 209 |
| D1, strength 10 | 71 | 154 | 52 | 237 |
| D1, strength 30 | 73 | 143 | 52 | 217 |
| D1, strength 100 | 71 | 96 | 46 | 149 |
| D1, strength 300 | 72 | 73 | 35 | 79 |
| D2, spare spread evenly | 79 | 58 | 3 | 136 |
| D2, spare mostly Saudi | 70 | 17 | 0.4 | 82 |
| D2, spare across the Middle East | 20 | 10 | 0.1 | 140 |
| D3, without Turkey and Taiwan | 86 | 63 | 17 | 81 |
| D4, quantities as reported | 91 | 73 | 20 | 81 |
| D4, corrected | 87 | 71 | 17 | 81 |
| **Any mix of 54 tested** | **19 to 167** | **18 to 111** | **0.7 to 39** | **80 to 319** |

In the D2 rows the disrupted place cannot use its own spare. The 54 mixes combine strengths 3/30/300, the three scenarios, own spare on or off, and three data versions. The Nordic countries were tested too, with little effect. Full tables: `regression/summary.md`.

**What this shows about the model**
1. **The old rule's jumps are gone.** In the old rule, an almost invisible change in spare capacity could move "passed on" by 23 Mb. The gradual rule has no such jumps.
2. **But the new rule is not "better" because of its results.** It often passes on *more* shortage, and there is no evidence for any strength. At 300 it behaves much like the old rule.
3. **Where spare capacity sits often matters more than the buying rule.** The three scenarios give very different answers.
4. **Data corrections matter less for world totals in 2019**, but they do change which places are hurt.
5. **Total shortage changes less than who bears it.** For Saudi Arabia, version 3 loses 737 Mb, and the 54 mixes lose 634 to 1,095.
6. **The hardest-hit place can change.** For a US disruption, version 3 named Taiwan. With Taiwan excluded it is Germany, or Central America in some spare scenarios, whose data are unchecked.

## Test results

| Check | Result |
|---|---|
| Node tests | 48 passed, 0 failed, 0 skipped |
| Python tests | 50 passed, 0 failed, 0 skipped |
| Version 3 results with new settings off | Identical for all 40 places, with two sets of settings |
| Deliberate faults planted in the code | 20 of 20 caught. An unchanged copy passes |
| Page in Chrome | All rule, scenario and data choices work, no errors, same opening view |
| Fresh copy of the branch | 48 Node and 49 Python tests passed, none skipped. The 50th Python test needs private UN data, so it exists only on your computer |

Passing tests means the code does what its rules say. It does **not** mean the rules match how real countries behave.

## Independent review
**The reviewer was a second AI, not a person**, and it has not rechecked the fixes. It judged the switching rule, capacity scenarios and data corrections to be coded correctly, but said the draft was not ready for the main experiment. Every finding has since been fixed, documented or passed to you. Details: `docs/V4_REVIEW.md`. An adult who knows modelling should look at it too.

## Problems that remain
- **The strength setting mixes two effects:** how picky buyers are, and how much they move in total.
- **Scenarios differ in usable spare** when Saudi Arabia or the Middle East is hit: 2,163, 739 and 1,530 kb/d for a Saudi disruption. That is not purely an effect of location.
- **The Saudi and Middle East scenarios give all other producers zero spare.** The 70/30 Saudi split has no source.
- **No data version is closest to JODI in every year.** The reported quantities are impossible in 2017, 2023 and 2024, so those years rest on corrected data only.
- **The Middle East region's data are unchecked in every year.**
- **One 2023 number was seen by accident** while checking a page warning (76 Mb passed on, Saudi Arabia, old rule, reported data). That data year was already excluded from the grid. No other results outside 2019 were read during this work.
- **The model has still not been tested against a real event.**

## Decisions for you
1. **Switching rule.** Keep the gradual rule with strengths 3, 30 and 300? Or change it so strength affects only *which* seller is chosen, not how much is moved? The second is easier to interpret but is a new rule that needs testing.
2. **Spare capacity.** Keep zero spare for other producers, or give everybody a little?
3. **Excluded places.** Only Turkey and Taiwan, or also places with poor data in some years, such as Canada (5 of 8), South Africa (3) and Oceania (3)?
4. **The grid.** Accept or change `experiments/main_v4.json`. The audit suggested stocks of 0, 5, 10 and 20 days. The grid uses 0 and 10 to leave room for the other choices.
5. **Approval.** If you accept the model, write your hypothesis in that file yourself and set `"approved": true`. Commit it before running.
6. **Publishing.** This branch is only on your computer. Say if you want it pushed to GitHub.
