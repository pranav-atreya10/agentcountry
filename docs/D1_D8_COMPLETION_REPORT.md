# D1 to D8: completion report

20 December 2026. Branch `v4-draft`. Baseline: version 3 (tag `baseline-v3`). This replaces the report of 19 December.

## Short answer
- **D1 to D8 are done, using your decisions.** With the new settings off, results are identical to version 3.
- **The main experiment has not been run.** It is now 864 runs instead of 7,776, and it refuses to start until you approve it.
- **Nothing here is a research finding.** All results below are for 2019, a year kept out of the experiment.
- **The final rule has not been reviewed by anyone else.** The AI review covered an earlier draft.

"Passed on" means extra shortage at places that do worse because other buyers switch suppliers. Mb is million barrels over the whole run. kb/d is thousand barrels a day.

## What changed

| | Done | Where |
|---|---|---|
| **D1** | New rule `choice`: strength decides **which** sellers get the orders, not **how much** is moved. Tested at 3, 30 and 300. Old rule kept as the default | `simulation/js/model.js`, equations in `docs/model-v4.md` |
| **D2** | Three scenarios, same world total (3% of output, 2,462 kb/d in 2019). Producers outside the Middle East share 10% in the two concentrated ones | `simulation/js/oil-network.js` |
| **D3** | Every place stays in the network. Turkey and Taiwan are never ranked. Other places are left out in the years their data are poor. Every result lists who was left out | `simulation/js/data-issues.js`, `oil-network.js`, `metrics.js` |
| **D4** | Original and corrected quantities kept side by side, plus two partial corrections. No version is called correct | `data/oil_v4/` |
| **D5** | "No crude use" label fixed. 6 labels change to "poor", including Turkey 2018. No quantities change | `src/build_oil_versions.py` |
| **D6** | Misspelled, missing or contradictory settings stop the run. Each result records the code version and a fingerprint | `simulation/tools/experiment.js` |
| **D7** | Smaller grid, a side test, a hypothesis and analysis rules. Approval is off | `experiments/main_v4.json`, `sensitivity_v4.json` |
| **D8** | The skipped test now runs on every copy of the project, using invented files | `tests/test_phase1b.py` |

Version 3 is frozen with checksums in `archive/simulator_v3_baseline/`. All changes are in `CHANGELOG.md`.

## Differences from the baseline
2019, 50% loss for 6 months, 40% switching. Each row changes one thing.

**Passed on by switching (Mb)**

| Change | Saudi Arabia hit | Russia hit | USA hit | Middle East hit |
|---|--:|--:|--:|--:|
| **Version 3** | **87** | **71** | **17** | **81** |
| D1, strength 3 | 60 | 146 | 46 | 209 |
| D1, strength 30 | 74 | 148 | 53 | 237 |
| D1, strength 300 | 91 | 134 | 47 | 241 |
| D2, spare spread evenly | 79 | 58 | 3 | 136 |
| D2, spare mostly Saudi | 67 | 33 | 0.4 | 78 |
| D2, spare across the Middle East | 18 | 22 | 0.1 | 135 |
| D3, without unreliable places | 86 | 63 | 16 | 81 |
| D4, quantities as reported | 91 | 73 | 20 | 81 |
| D4, corrected | 87 | 71 | 17 | 81 |
| **Any mix of 54 tested** | **48 to 177** | **51 to 116** | **1 to 43** | **187 to 301** |

In the D2 rows the disrupted place cannot use its own spare. The 54 mixes combine the three strengths, the three scenarios, own spare on or off, and three data versions. Full tables: `regression/summary.md`.

**What this shows about the model**
1. **Strength now does one job.** For a Saudi disruption, the share of moved orders that reaches another seller rises from 40% at strength 3 to 91% at 300. In the earlier draft it fell back to 39% at 300.
2. **The old rule's jumps are gone.** With it, an almost invisible change in spare capacity could move "passed on" by 23 Mb. No such jump was found with the new rule for Saudi Arabia or the Middle East. At 300, results still change direction several times as switching rises.
3. **The new rule was not chosen for its results.** It often passes on *more* shortage than version 3, and there is no evidence for any strength.
4. **Where spare capacity sits can matter more than strength,** most clearly for a Saudi disruption.
5. **Data corrections changed 2019 world totals only a little,** but they change which places are hurt.

## The new experiment

**Hypothesis (in `main_v4.json`):** easier switching passes on more shortage per barrel lost when a disruption is large than when it is small.

**Reasoning:** demand is fixed, so switching cannot create oil. It can only lead buyers to spare output, or to oil others normally receive. A small loss leaves more spare output per barrel lost. A large one uses it up, so each extra order that moves competes with a healthy seller's usual customers.

**How it could fail:** buyers cannot see each other and routes have limits, so they might crowd the same sellers even when spare output is plentiful.

**How it is tested:** compare the effect of raising switching from 20% to 80% at a 50% loss and at a 10% loss. The rule for "supported", "mixed" and "not supported" is written in the file before any run.

**What was cut and why**

| Setting | Was | Now | Reason |
|---|---|---|---|
| Years | 7 | 2018, 2020, 2022 | Neighboring years share most of their trade. Reported data are impossible in 2017, 2023 and 2024 |
| Data versions | 3 | 2 | The third was within 0.5% of one of the others in these years |
| Own spare | 2 | 1 | Moved to the side test |
| Stocks | 2 | 1 | Moved to the side test |
| Switching | 3 | 2 | The hypothesis compares low with high |
| Size of loss | 1 | 2 (10%, 50%) | **Added.** The hypothesis needs it |
| **Runs** | **7,776** | **864** | |

A side test of 416 runs changes one assumption at a time. It replaces an older one of 864. Together the plans went from 8,640 to 1,280 runs, 85% fewer. The cuts were based on inputs such as trade flows, not on results for those years.

## Test results

| Check | Result |
|---|---|
| Node tests | 51 passed, 0 failed, 0 skipped |
| Python tests | 50 passed, 0 failed, 0 skipped |
| Version 3 results with new settings off | Identical for all 40 places, with two sets of settings |
| New rule against a second method | Same answer in 1,000 made-up cases |
| Deliberate faults planted in the code | 31 tried. 2 slipped through at first, and tests were added for them. All 31 are now caught |
| Page in Chrome | All rules and scenarios tried, and every data version for 2019. No errors, same opening results |
| Fresh copy of the branch | 51 Node and 49 Python tests passed, none skipped. The 50th Python test needs private UN data, so it exists only on your computer |
| Both research plans | Valid, and both refuse to run without approval |

Passing tests means the code does what its rules say. It does **not** mean the rules match how real countries behave.

## Assumptions I made
You asked me not to come back with questions, so these are my choices:

| Choice | Why |
|---|---|
| Orders that do not fit at the best sellers go to the next best | Otherwise a high strength would again reduce how much is moved |
| A seller that delivers nothing is never chosen | Nobody gains by ordering there |
| 10% of spare outside the Middle East, the same in both concentrated scenarios | Small but not zero, and the two scenarios then differ in one thing only. No source. The side test tries 0% and 20% |
| Saudi scenario 70/20/10 | Keeps the earlier 70% and takes the 10% from the rest of the region. No source |
| A place is left out if **any** data version grades it poor that year | Otherwise data versions would be compared over different places |
| "Unchecked" places stay in, with a label | No evidence that they are wrong. Leaving them out would remove many places |
| The disrupted place cannot use its own spare | A 50% loss then really is 50% |
| 80% of comparisons needed for "supported" | A judgement, fixed before running |
| First pushed as a separate branch | You had not approved the model. You asked for the merge into `main` later on 20 December. The experiment still waits for approval |

## Problems that remain
- **The hypothesis was written by an AI that had already read 2019 results.** It rests on the model's rules, and 2019 is left out, but its independence cannot be proven.
- **Science fair rules may not allow an AI-written hypothesis.** Check with your adult sponsor, and rewrite it in your own words before entering.
- **It is a claim about the model, not the world.** The model has not been tested against a real event.
- **Scenarios differ in usable spare** when Saudi Arabia or the Middle East is hit: 2,163, 739 and 1,623 kb/d for a Saudi disruption. That is not purely an effect of location.
- **At a 10% loss, spare does not always cover the loss.** It falls short in 12 of 72 cases: Saudi Arabia in the Saudi scenario, and the Middle East in the Middle East scenario.
- **Two switching values cannot show a curve,** and the side test cannot show how two assumptions act together.
- **No data version is closest to JODI in every year,** and the Middle East region is unchecked in every year.
- **One 2023 number was seen by accident** on 19 December (76 Mb, Saudi Arabia, old rule, reported data). 2023 is not in the new plans.

## What you need to do
1. Read the hypothesis and analysis rules in `experiments/main_v4.json`. Change what you disagree with.
2. Fill in your part of `docs/ai-use-log.md`.
3. If you approve, set `"approved": true`, commit, then run `node simulation/tools/experiment.js experiments/main_v4.json`.
