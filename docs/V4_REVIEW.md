# Review of the version 4 draft

**The reviewer was an AI, not a person.** It was a second Claude agent that had not seen the reasoning behind the code. It wrote its own version of the model in Python and rebuilt the data from the raw files. It can share blind spots with the AI that wrote the code, so it does not replace a teacher, mentor or scientist.

It reviewed commit `04037c9`. Its verdict: **the code is correct, but not ready for the main experiment.** The fixes below came after. They are covered by tests, but **the reviewer has not looked at them again.**

**Not reviewed at all:** the final switching rule (`choice`), the 10% residual, the yearly data flags and the new grid. They were built on 20 December, after this review, from the student's decisions. The AI that wrote them checked the new rule against a second method and planted faults in it, but that is self-checking. The review also counted the numbers below on the earlier draft.

## What it confirmed
- Its own model matched 640 runs to within 0.00000001.
- The gradual rule has no jumps above 0.001 million barrels at the strengths it tested. The old rule jumps by up to 51.
- No oil is created or lost. The spare total is the same in all three scenarios.
- The data versions can be rebuilt from the raw files, the originals are preserved, and the label fix is right.

## What it found

| | Finding | Status |
|---|---|---|
| M1 | `reported` 2023 and 2024 are impossible: the UAE exports far more than it had | **Fixed.** Automatic check. It also caught 2017 |
| M2 | Strengths 3, 10 and 30 are too alike, results do not move in one direction, and strength also changes how much is moved | **Partly.** Grid is now 3/30/300 and `movedAwayShare` is reported. The draft rule mixed both effects. **Replaced on 20 December** by `choice`, where strength affects only who is chosen |
| M3 | Usable spare differs between scenarios when Saudi Arabia or the Middle East is hit | **Reported, not removed.** `usableSpare` and `spareCoverage` outputs. `targetSpare` 1 is in the side test |
| M4 | Turkey and Taiwan could be chosen as the disrupted place | **Fixed** |
| M5 | Approval could be skipped by leaving out a line | **Fixed** |
| M6 | Several planted faults were not caught by the tests | **Fixed.** 20 of 20 now caught |
| S1 | A seller that delivers nothing looks healthy again after everybody leaves | **Fixed** |
| S2 | `targetSpare` 0 is all or nothing, odd for small losses | **Documented** |
| S3 | `saudi` and `middle_east` leave everybody else with no spare | **Changed on 20 December.** Everybody else now shares 10% |
| S4 | `even` is not the same as version 3 | **Documented** |
| S5 | Canada, South Africa, Oceania and others have poor data in some years too | **Changed on 20 December.** Poor place-years are left out of place conclusions |
| S6 | Some older measures still include Turkey and Taiwan | **Documented** |
| S7 | The note about Taiwan was wrong for `reported` | **Fixed** |
| S8 | `reported` drops oil whose quantity is missing | **Extra version added** |
| S9 | The "price too high" rule is weakly supported | **Documented.** A stricter limit is untested |
| S10 | Some contradictory settings were accepted | **Fixed** |
| S11 | The Nordic runs would be near zero | **Dropped from the grid** |
| N1 | The sample output recorded an old code version | **Fixed** |
| N2 | There was no change log | **Fixed** |
| N3 | The label test claimed more than it checked | **Fixed** |
| N4 | One formula in the model notes left out `targetSpare` 0 | **Fixed** |
| N5, N6 | The rule is steep near zero spare, and some runs at strength 30 with 80% switching never settle | **N6 documented.** N5 is a property of the rule |
