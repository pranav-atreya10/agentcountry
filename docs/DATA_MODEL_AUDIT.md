# Data and model audit

*19 December 2026. Covers commit `799657b`. The simulator, its data and its tests were not changed.*

**Who did this.** An AI (Claude) ran this audit, and the same AI wrote most of the code being audited. The second model in [audit/independent_model.py](../audit/independent_model.py) is separate code, but not a separate author. A person who did not build this should check the key claims.

## Verdict

**Do not run the 6,400-run experiment yet.** The arithmetic is right. One model rule and parts of the data are not good enough for the question being asked.

| Use | Ready? | Why |
|---|---|---|
| Exploring with the map | **Yes, with care** | Barrels balance. Never quote a single "passed on by switching" number |
| The 6,400-run experiment | **No** | Its main measure jumps because of a cutoff in the code (B1). Half the grid uses stock levels that erase most shortages (B7) |
| Historical validation | **No** | B1 must be fixed first. Sellers cannot export from stocks, and Saudi Arabia did exactly that in 2019 (B6) |
| Research conclusions | **No** | Nothing has been tested against a real event |

The four most important problems:

1. **The switching rule has a cliff.** A seller that delivers 99.8% of its orders is treated as having no room at all. "Passed on" then jumps up and down for no physical reason.
2. **Spare capacity is in the wrong places.** Moving the same total to where evidence puts it changes "passed on" by up to about 20 times.
3. **Turkey and Taiwan are wrong in the trade data.** Turkey is missing 59–91% of its imports in every year. Taiwan has 37–108% too much from 2020 on.
4. **The rule that replaces odd quantities is not clearly helpful.** Where a price looked too high, it made the importer's total worse in 15 of 19 checkable cases.

## How to read this

- **kb/d** = thousand barrels a day. **Mb** = million barrels, added over a whole run.
- **Passed on** = extra shortage in places that end up worse off because buyers may switch, compared with the same run without switching.
- **JODI** = monthly figures that governments report themselves. It is a comparison, not the truth: it has errors too. For example, it shows the Dominican Republic importing 2,703 kb/d in 2019.
- "Default" = 2019, 50% production loss for 6 months, 40% switching, 3% spare, no stocks.

**Runs seen during this audit.** To measure the problems, disruptions were run and their results read for **2019 only**. Other years were used only to check arithmetic and data. Results for 2019 have therefore been seen, so they cannot count as a fresh test of a hypothesis. Say this in the project.

**Repeat every number** (the first command needs the raw downloads):

```
.venv/bin/python audit/data_checks.py
.venv/bin/python audit/independent_model.py
node audit/checks.js
node audit/cliff.js
node audit/freeze_fix.js
node audit/sensitivity.js
node audit/regions.js
node audit/trace.js
```

Saved results are in [audit/output/](../audit/output/).

---

# A. Verified

| # | Claim | Evidence |
|---|---|---|
| A1 | **No barrels are created or lost.** Production + arrivals + stock used = use + shipments + stock added + unused, for every place and month tested | Tests "accounting holds…" in [oil.test.js](../simulation/tests/oil.test.js) and [model.test.js](../simulation/tests/model.test.js). World balance over 480 full runs: largest error 3×10⁻⁹ ([output](../audit/output/independent_model.txt)) |
| A2 | **The code does what its rules say.** A second version, built from matrices instead of route lists, gives the same shortage for every place and month | 480 runs, largest difference 3×10⁻¹¹ kb/d |
| A3 | **The order of places and routes does not matter** | Reversed and re-sorted input: difference 0 ([checks.txt](../audit/output/checks.txt), line 1) |
| A4 | **Sellers cannot exceed production or export limits**, and several buyers at one seller are rationed equally | [model.js:117-133](../simulation/js/model.js#L117-L133), and the limit checks in the tests |
| A5 | **The double-counted export loss is fixed for oil** | Section 5 below |
| A6 | **Units are consistent.** Flows are kb/d, and Mb = kb/d × 30.4 days ÷ 1,000 | [metrics.js](../simulation/js/metrics.js), `measure` |
| A7 | **No randomness, and results repeat.** The page's data rebuilds byte for byte from the raw files | Rebuilt in a separate copy: all 5 files identical |
| A8 | **A fresh public clone works** | Simulator tests 30 of 30. Python 36 run, 1 skipped |
| A9 | **Production data agrees well with JODI** | 2019: 26 of 29 countries above 100 kb/d within 15% |
| A10 | **Everything recovers** by the last month | Largest leftover shortage, 40 places × 3 switching levels: about 0 |

None of this shows that the model is *realistic*. It shows that the code carries out its own rules correctly.

---

# B. Concerns

Ordered by how much they could distort results.

### B1. The switching rule has a cliff (serious)

[model.js:187](../simulation/js/model.js#L187) gives a seller **zero** room if it misses more than about one millionth of an order:

```js
unfilled[a] > 1e-6 * (orders[k] + 1) ? 0 : routes[k].capacity - orders[k]
```

In the default Saudi run, by month 7 the Andean region delivers 99.8% of its orders, and North Africa and Mexico 99.5%. All count as full. Orders stop moving after month 4, while the world is still short 3,116 kb/d.

More spare capacity should not cause more harm, but here it can. "Passed on" in Mb:

| Disrupted | Spare 0% | 1% | 2% | 3% | 4% | 5% | 7% |
|---|--:|--:|--:|--:|--:|--:|--:|
| Saudi Arabia | 132 | 69 | **53** | **88** | 58 | 34 | 10 |
| Middle East | 232 | 152 | 143 | 81 | **35** | **47** | **87** |

The switching setting jumps too. For Saudi Arabia, 30%, 40% and 50% switching give 46, **88** and 44 Mb. **The page opens on that 40% spike.** The "87 million barrels passed on" quoted earlier as an example should not be used.

A trial repair (in memory only) makes a seller gradually less attractive as it delivers less, instead of closing it:

| | Wrong-way rise, spare 0–10%: SAU / RUS / USA / Middle East | Passed on at default settings |
|---|---|---|
| As built | 49 / 19 / 44 / 143 Mb | 88 / 71 / 17 / 81 |
| Room × (share delivered)¹⁰ | 0 / 0 / 0 / 0 | 71 / 154 / 52 / 237 |
| Room × (share delivered)³⁰ | 0 / 0 / 0 / 0 | 73 / 143 / 52 / 217 |

So the jumps come from the cliff, and removing it **changes the answers by up to 3 times**. Total barrels lost barely changes (within 2%). Source: [cliff.txt](../audit/output/cliff.txt), [freeze_fix.txt](../audit/output/freeze_fix.txt).

### B2. Spare capacity is spread evenly (serious)

[model.js:117-118](../simulation/js/model.js#L117-L118) gives every producer the same percentage. The evidence says otherwise:

- EIA puts **98% of OPEC's 2025 spare capacity in the Middle East** (3.36 of 3.43 million b/d) ([STEO Table 3d, December 2026](https://www.eia.gov/outlooks/steo/tables/pdf/3dtab.pdf)).
- EIA says that generally only OPEC and OPEC+ countries hold any. In 2020, 1.6 of 7.0 million b/d was outside OPEC, mostly in Russia ([EIA, June 2022](https://www.eia.gov/international/content/analysis/special_topics/Global_Surplus_Crude_Oil_Production_Capacity/full-report.pdf)).

The same total (2,462 kb/d in 2019), placed differently:

| Where the spare is | Passed on, Mb: SAU / RUS / USA / Middle East disrupted | Lost, Mb |
|---|---|---|
| Even (as built) | 88 / 71 / 17 / 81 | 737 / 872 / 1,029 / 1,511 |
| All in Saudi Arabia | 73 / 10 / 0.2 / 55 | 815 / 809 / 1,070 / 1,411 |
| Half Saudi Arabia, half Middle East | 17 / 20 / 0.1 / 94 | 721 / 789 / 1,031 / 1,517 |
| All in the Middle East | **4** / 15 / 0.5 / **174** | 656 / 800 / 1,073 / 1,606 |
| By past peak output (JODI) | 53 / 35 / 2 / 39 | 692 / 758 / 976 / 1,383 |

Total loss moves by 13% at most. "Passed on" moves by a factor of 20 or more. The *amount* of spare matters even more for the total: 0% to 10% takes Saudi losses from 1,259 to 255 Mb.

Two side effects of the even rule:
- Only 1,322 of the 2,462 kb/d can be exported, because the export limit also grows by just 3%.
- The disrupted place gets spare too. With 10% spare, a "50%" loss is really 45%, so comparing spare levels also changes the size of the shock.

**Can it be more realistic?** Yes for regions: EIA's OPEC and Middle East totals are free. No free country-by-country table was found. JODI's past peaks are a usable stand-in, but they miss the UAE and Iran and wrongly count Venezuela's lost output. Use several placements and report all of them.

### B3. Some countries' trade is wrong (serious for those places)

| Place | Our imports against JODI, 2017→2024 | Likely reason (not proven) |
|---|---|---|
| **Turkey** | −91, −83, −59, −67, −67, −81, −76, −83% | Imports missing from BACI |
| **Taiwan** | +18, +16, +5, **+64, +98, +108**, +37, +37% | BACI code 490 may contain other trade, such as 432–527 kb/d recorded from Iran in 2020–2022 |
| **Netherlands** | +82 to +99% | Oil passing through Rotterdam. Partly hidden inside Western Europe |
| **Italy** | +30 to +41%, except 2022 and 2023 | Quantity replacement (B4), or oil passing through Trieste |
| **Germany** | −26% in 2019 | May be the other side of the two rows above |
| **USA** | −20% in 2019 | Canadian oil looks too low before 2020 |

Canada's calculated crude use falls from 2,968 kb/d in 2017 to 717 in 2023. That is not believable. It is graded "good" in 2020, probably by chance.

Malaysia's recorded exports are 1.3 to 3.3 times what it reports to JODI. Its recorded sales to China grow to 1,091 kb/d in 2024, while EIA puts its total output at 340–390 kb/d in 2025. This fits oil from elsewhere being relabelled, so Southeast Asia's role as a supplier is overstated.

Earlier notes said Taiwan was "+5%". That is true **only for 2019**.

### B4. Replacing quantities by price is not clearly an improvement

When a price per barrel looks wrong, [build_oil_network.py](../src/build_oil_network.py) (`screen_quantities`) uses value ÷ that year's median price. **This treats money as barrels**, for 1–4% of world trade each year. Every case is logged. Compared with JODI country totals:

| Reason | Closer to JODI: importer's total | Exporter's total |
|---|---|---|
| Price too low | 8 of 22 | **14 of 18** |
| Price too high | **4 of 19** | 11 of 16 |
| Quantity missing | 1 of 4 | 2 of 4 |

- **Too low** should stay. Without it, Thailand's 2023 imports would be nearly 6 times too large.
- **Too high** is unclear. Kazakhstan → Italy is raised from 132 to 330 kb/d in 2019. That fixes Kazakhstan's exports and spoils Italy's imports.
- **Missing** creates 489 kb/d from Iran to Taiwan in 2020.

In 2019 runs, keeping the reported quantity for "too high" rows changes little: "passed on" moves 0–13%. Other years were not tested with disruptions. The other 96–99% of trade uses reported tonnes, not money.

### B5. Half the trade network cannot be checked

In 2019, places graded "good" hold 76% of calculated crude use. By 2024 it is 66%, because fewer countries report. In the planned grid, **37 of 80 target-years are unchecked, poor or wrongly labelled**.

**A labelling mistake:** [build_oil_network.py:160](../src/build_oil_network.py#L160) tests for "no crude use" first. Turkey in 2018 gets that label although JODI reports 473 kb/d of use. West Africa in 2021 and 2022 gets it too, only because its recorded exports exceed its known supply. The label hides the worst data instead of flagging it.

### B6. Stocks are too easy at home and impossible abroad

[model.js:139](../simulation/js/model.js#L139):

- **No speed limit.** Places drained up to 54% of a month's use in one month.
- **Almost never refilled.** In 40 runs, 0.3% of what was drawn came back. Nobody orders extra to refill, so recovery looks easier than it is.
- **Never exported.** JODI shows Saudi output falling 7% in September 2019. Exports fell only 3%, while stocks dropped by 20 million barrels. The model cannot do this, so it overstates how fast a seller's loss reaches buyers.
- **The same days everywhere.** JODI reports from 10 days (India) to 127 (Japan), and nothing usable for China, Russia or the Middle East. JODI's closing stocks also include oil that cannot really be used, such as the minimum needed to run tanks. How much is unknown.

### B7. The planned grid spends many runs on nothing

- **1,280 of 6,400 runs** have 0% switching, where "passed on" is zero by definition. They are useful only as the comparison line, which every other run already calculates.
- **3,200 runs** use 30 or 60 days of stock. In 2019, 60 days removed nearly all shortage for all four targets tested: 0, 20, 0 and 6 Mb lost.
- **A misspelled setting is accepted silently.** `stokDays: 60` runs as if nothing was set ([experiment.js:13](../simulation/tools/experiment.js#L13)). A typo could ruin the whole experiment unnoticed.
- The eight years are not eight independent tests. They are the same network changing slowly.

### B8. Smaller issues

| Issue | Size |
|---|---|
| One barrels-per-tonne factor (7.33) for all crude. JODI lists 7.00 (Ecuador) to 8.00 (Algeria) | World trade +0.6%. Middle East use −151 kb/d, North Africa −88 (2019) |
| Where exports exceed known supply, the model quietly adds production | Four of the eight years, 48 kb/d at most (Caribbean 2022) |
| Calculated use ignores yearly stock changes | Up to 172 kb/d (USA 2020) |
| Every month is a yearly average. Real imports vary | Typical monthly variation 5–15% in 2019, more for Thailand and Singapore |
| "Lost" includes the disrupted place itself | For the USA, most of the loss is its own |

---

# C. Limitations

What the model cannot show, even after the fixes:

- **Prices.** Demand is fixed. In reality prices rise and people use less, so shortages are overstated and *who* goes short is wrong where richer buyers outbid others.
- **Deals and politics.** No contracts, sanctions, alliances or coordinated stock releases.
- **New trade links.** A buyer can only use existing suppliers. Nothing like India's jump in Russian oil, from 49 kb/d in 2021 to 1,786 in 2023, can fully happen.
- **Types of crude.** Refineries cannot use every kind. The model treats all barrels as equal.
- **Fuel.** It covers crude only. A crude shortage is not the same as a petrol shortage.
- **Distance.** Every shipment takes one month.
- **Routes and chokepoints.** It knows who sells to whom, not which way the ships go.
- **Inside regions.** A shock to "Middle East" means 50% off 14 countries at once (8,188 kb/d). Iraq alone would be 2,360.

---

# D. Required fixes before the experiment

Nothing here has been done. **Each needs a decision from you.**

| # | Fix | What it changes | Recommendation |
|---|---|---|---|
| D1 | Remove the cliff (B1) | "Passed on" changes by up to 3 times. Old oil examples no longer apply | Scale each seller's room by the share it delivered, and test two or more strengths. Add a test that more spare never raises "passed on" in the tested cases |
| D2 | Spare capacity per place, and none for the disrupted place (B2) | Who gets hurt changes a lot | Run at least three placements: even, Saudi-heavy, Middle East-wide |
| D3 | Deal with Turkey and Taiwan (B3) | A few places and years leave the results | Keep them in the network, but leave them out of "who is hurt" results. Do not name either as hardest hit |
| D4 | Two data versions for "price too high" and "missing" rows (B4) | Two networks per year instead of one | Keep the "too low" rule. Run both versions, and trust only results that hold in both |
| D5 | Fix the "no crude use" label (B5) | Turkey 2018 becomes "poor" | Simple correction |
| D6 | Reject unknown setting names (B7) | Typos stop the run | Simple correction. Also record the code version and a fingerprint of the results file |
| D7 | Redesign the grid (B7) | Fewer, more useful runs | Stocks of 0, 5, 10 and 20 days. Drop 0% switching. Use only targets with checked data, or report unchecked ones separately |
| D8 | Replace the skipped test | The public copy tests everything | See below |

**Before validation**, also let sellers export from stocks, or choose an event where that does not matter. Choose that event carefully: this audit looked at Saudi data for September 2019, though not at what importers received.

**D8, the skipped test.** `test_originals_and_locked_rules_unchanged` in [test_phase1b.py](../tests/test_phase1b.py) needs UN Comtrade tables that cannot be published. Split it in two:
1. **A public test of the guard itself**, on small invented files in a temporary folder. It checks that clean files pass and that four kinds of edit are caught. A prototype works: [audit/proposed/guard_test_prototype.py](../audit/proposed/guard_test_prototype.py).
2. **The existing check of the real files**, which runs only where they exist.

---

# E. Sensitivity tests

These assumptions can stay if their effect is measured and reported. Ranges are for Saudi Arabia, 2019, changing one setting at a time. They were measured **with the cliff still in place**, so repeat them after D1. All four targets: [sensitivity.txt](../audit/output/sensitivity.txt).

| Assumption (default) | Why it exists, and evidence | Uncertainty | Lost, Mb (base 737) | Passed on, Mb (base 88) | Importance |
|---|---|---|---|---|---|
| **Spare amount** (3%) | Producers can raise output. EIA has totals, but 3% is a placeholder | High | 255–1,259 (0–10%) | 0.4–132 | **Critical** |
| **Spare location** (even) | Simplicity. Evidence contradicts it | High | 636–815 | 4–88 | **Critical** |
| **Stocks** (0 days) | Buffers. JODI covers some countries | High | 0–737 (0–60 days) | 0–88 | **Critical** |
| **Switching speed** (40% a month) | Buyers look for other sellers. No source | High | 703–743 (10–80%) | 13–88 | **Critical** for "passed on" |
| **Who is cut first** (0.5) | Sellers split losses between home and export. No source | High | 690–748 | 23–88 | High |
| **Switching limit** (3× normal flow) | Ships, pipes and contracts. No source | High | 718–742 (1.1–20×), 961 at 1× | 11–96, 0 at 1× | High below 2×, small above |
| **Demand** (fixed) | Simplicity | High | Not testable without changing the model | Not testable | High |
| **Stock release speed** (unlimited) | Simplicity | High | Not testable without changing the model | Not testable | High |
| **Regions** (40 places) | Readable map | Medium | 737–766 | 88–106 | Medium. Splitting every region moves 9% of the loss to a different place |
| **Recovery time** (4 months) | Repairs take time | Event-specific | 630–855 (0–8) | 64–109 | Medium, mostly scales the result |
| **Return to old suppliers** (30%) | Habits and contracts. No source | Medium | 736–763 (0–100%) | 87–99 | Low |
| **"Short" means 2%** | Needs some cutoff | Low | Same | Same | Changes only the count of places: 9–22 |

**What is fairly steady:** total barrels lost, if the size of the shock, spare and stocks are known.
**What is fragile:** "passed on", and which place is hardest hit. At 30 days of stock, the ranking of who is hurt is already quite different from the default (agreement 0.41 out of 1).

---

# F. Research readiness

| Use | Status | What is needed |
|---|---|---|
| Exploratory simulations | Usable | Say "illustrative". Prefer 2019, the year checked most closely. Report ranges, not single numbers |
| The 6,400-run experiment | **Not ready** | D1–D7, then your hypothesis, then run |
| Historical validation | **Not ready** | D1, a decision on exporter stocks, then your choice of event |
| Research conclusions | **Not ready** | All of the above, plus at least one passed validation |

**Suggested order:** decide D1–D4 → make the fixes → repeat this audit's scripts → write and commit the hypothesis → run the experiment → validate. Treat 2019 as already seen. 2017 and 2018 have better-checked export data than 2020–2024.

---

# Details by audit section

## 1. Data sources

| Data | Exact source | Years, detail | Unit | Type | Changes made |
|---|---|---|---|---|---|
| Trade | CEPII BACI HS17, version 202601, product 270900 | 2017–2024, yearly, country to country | tonnes, thousand USD | **Estimated**: CEPII reconciles what buyers and sellers report | Odd quantities replaced, × 7.33 barrels, ÷ days, countries grouped, routes under 1 kb/d dropped (13–21 kb/d in total) |
| Production | US EIA International data, series 57-1, crude oil including lease condensate | 2017–2024, yearly | kb/d | **Reported or estimated by EIA** | Summed by place |
| Checks | JODI-Oil crude | 2017–2024, monthly | kb/d, thousand barrels | **Reported by governments** | Yearly average, only if all 12 months exist. JODI's own quality codes are not used |
| Crude use | Production + imports − exports | Yearly | kb/d | **Calculated** | Negative values set to 0 |
| Spare, switching, rationing, route growth, usable stocks | None | – | – | **Assumed** | – |

Addresses and file fingerprints are in [manifest.json](../data/oil/manifest.json).

**Is US data mixed with other countries' data?** No. The EIA is a US agency, but this is its *worldwide* dataset. All 40 places use the same source and the same definition. The real mismatch is between datasets. EIA production may not cover exactly the same liquids as trade code 270900. The clearest sign is Canada, where EIA is 17–20% above JODI in most years.

### Coverage of all 40 places, 2019 (kb/d)

- "vs JODI" compares only member countries that JODI covers. "x% covered" is their share of that place's total. "Small" means JODI reports under 20 kb/d.
- Grades: **G** good (within 15%), **F** fair (within 30%), **P** poor, **?** unchecked, **0** "no crude use".
- **Spare capacity: no data for any place.** Stocks are shown for reference and are not used by the model.
- **Regions are sums of country figures.** Nothing was split or estimated by region.

| Place | Production | vs JODI | Imports | vs JODI | Exports | vs JODI | Crude use (derived) | vs JODI | JODI covers | Grade by year, 2017→2024 | Stocks, days |
|---|--:|---|--:|---|--:|---|--:|---|--:|---|--:|
| United States | 12,248 | -1% | 5,455 | -20% | 2,539 | -15% | 15,164 | -8% | 100% | G G G G G G G G | 58 |
| China | 3,787 | -1% | 9,909 | -2% | 3 | no data | 13,693 | -2% | 100% | G G G G G G G G | none |
| Middle East | 16,376 | +4% (47% covered) | 438 | -6% (46% covered) | 10,588 | -8% (53% covered) | 6,226 | +42% | 37% | ? ? ? ? ? ? ? ? | none |
| Russia | 10,847 | +2% | 1 | no data | 5,449 | +4% | 5,400 | -7% | 100% | G G G G G G ? ? | none |
| India | 668 | +0% | 4,418 | -3% | 3 | no data | 5,082 | -1% | 100% | G G G G G G G G | 10 |
| Southern Europe | 78 | -0% | 3,141 | +11% | 15 | small | 3,204 | +11% | 100% | G G G F G G G G | 29 |
| Saudi Arabia | 9,981 | +2% | 1 | small | 6,988 | -1% | 2,994 | +3% | 100% | F F G G G G G G | 62 |
| Southeast Asia | 1,202 | -1% (79% covered) | 2,349 | +7% (93% covered) | 560 | +52% (85% covered) | 2,991 | -10% | 57% | G ? ? ? ? ? ? ? | none |
| Japan | 4 | small | 2,923 | -2% | 0 | small | 2,927 | -3% | 100% | G G G G G G G G | 127 |
| South Korea | 0 | small | 2,902 | -1% | 22 | small | 2,879 | -2% | 100% | G G G G G G G G | 39 |
| Western Europe | 31 | +14% | 2,536 | +44% | 172 | small | 2,395 | +12% | 100% | G G G F G F G F | 16 |
| Canada | 4,408 | +19% | 599 | -30% | 2,925 | -12% | 2,082 | +67% | 100% | P P P G F F P P | 45 |
| Brazil | 2,788 | -0% | 189 | +0% | 1,218 | -6% | 1,759 | no data | 0% | ? G ? G G G ? ? | none |
| Germany | 38 | +0% | 1,280 | -26% | 1 | small | 1,316 | -26% | 100% | F F F F F F F F | 85 |
| North Africa | 3,154 | -0% (21% covered) | 1 | -99% | 1,876 | +85% (12% covered) | 1,280 | -24% | 33% | G G ? G G G G ? | none |
| Eastern Europe | 108 | +0% | 1,193 | -8% | 38 | -3% | 1,262 | -7% | 96% | G G G G ? G G G | none |
| United Kingdom | 1,029 | +2% | 1,015 | +12% | 880 | +5% | 1,164 | +8% | 100% | G G G F G G G G | 27 |
| Nordic Countries | 1,539 | +0% | 548 | +0% | 1,074 | -1% | 1,013 | -3% | 100% | G G G G G G G G | 41 |
| Balkans | 123 | +1% (71% covered) | 869 | +0% (94% covered) | 17 | small (39% covered) | 974 | -0% | 93% | G G G G G G G G | 30 |
| France | 15 | small | 945 | -3% | 7 | small | 953 | -4% | 100% | G G G G G G G G | 50 |
| Taiwan | 0 | small | 934 | +5% | 0 | no data | 935 | +5% | 100% | F G G P P P P P | 28 |
| Central Asia and Caucasus | 2,907 | +16% (90% covered) | 7 | small | 2,001 | +0% | 913 | +29% | 17% | ? ? ? ? ? ? ? ? | none |
| Indonesia | 742 | -0% | 239 | +14% | 83 | +13% | 898 | +3% | 100% | G G G G G G G G | 0 |
| Southern Cone | 511 | -5% | 252 | +18% | 57 | -2% | 705 | -2% | 100% | G G G ? ? ? ? ? | 21 |
| Mexico | 1,731 | +1% | 1 | small | 1,058 | -12% | 674 | +14% | 100% | G F G G F G G G | 28 |
| Andean South America | 2,383 | -9% (61% covered) | 60 | -8% (94% covered) | 1,874 | +16% (24% covered) | 569 | -25% | 40% | ? ? ? ? ? ? ? ? | none |
| Australia | 361 | +7% | 401 | +22% | 224 | -10% | 537 | +16% | 100% | G G F F G G G G | 25 |
| South Africa | 1 | small | 366 | -18% | 0 | small | 367 | -16% | 100% | P G F G F P P G | 28 |
| South Asia | 88 | no data | 175 | no data | 8 | no data | 254 | no data | 0% | ? ? ? ? ? ? ? ? | none |
| Turkey | 58 | +0% | 257 | -59% | 62 | small | 253 | -62% | 100% | P 0 P P P P P P | 68 |
| Central America | 11 | no data | 217 | no data | 9 | small | 218 | +0% | 2% | ? ? ? ? ? ? ? ? | none |
| Caribbean and Guianas | 115 | no data | 151 | -99% (24% covered) | 52 | no data | 214 | -6% | 11% | ? ? ? ? ? 0 ? 0 | none |
| West Africa | 2,200 | -1% (88% covered) | 6 | small (0% covered) | 2,004 | -5% (89% covered) | 203 | +1313% | 50% | P ? ? ? 0 0 ? ? | none |
| Central Africa | 2,343 | +5% (76% covered) | 14 | small | 2,166 | +27% (80% covered) | 192 | +181% | 28% | ? ? ? ? ? ? ? ? | none |
| Baltic States | 1 | small | 172 | -10% | 1 | small | 172 | -9% | 100% | G G G G G G G G | 12 |
| East Africa | 157 | no data | 21 | no data | 70 | no data | 109 | no data | 0% | ? ? ? ? ? ? ? ? | none |
| Oceania | 45 | +87% | 107 | -17% | 53 | +146% | 99 | -30% | 100% | F F P F F P ? 0 | 22 |
| North Korea | 0 | no data | 3 | no data | 0 | no data | 3 | no data | 0% | 0 0 ? ? ? ? ? 0 | none |
| Other East Asia | 0 | no data | 1 | no data | 0 | no data | 1 | no data | 0% | ? ? 0 ? ? ? ? ? | none |
| Southern Africa | 0 | no data | 0 | no data | 0 | no data | 0 | no data | 0% | 0 0 0 0 0 0 0 ? | none |

**Reliable enough to discuss in 2019:** places graded G or F with 90% or more coverage. **Not reliable:** Turkey, Canada, Oceania, and every "?" place.

## 2. Trade consistency

- **Trading partners agree by construction.** BACI gives one reconciled number per pair, so this data cannot reveal disagreements. JODI is the only outside check here.
- **Countries above 100 kb/d within 15% of JODI:** imports 28 of 43 in 2019 and 27 of 36 in 2024. Exports **16 of 21 in 2019, falling to 5 of 14 in 2024**. Recent export data is much weaker.
- **Regions do not double-count.** Trade inside a region is removed from both imports and exports: 1,117 kb/d in 2019, or 2.5% of the total. Almost half of it is inside Western Europe.
- **Oil passing through is counted as use or re-export.** This blurs Western Europe in particular.

## 3. How shortages and surpluses are handled

| Situation | What the model does | Where |
|---|---|---|
| Production loss | Lowers possible output that month | [model.js:117](../simulation/js/model.js#L117) |
| Import shortage | Fewer arrivals one month later | `arrivals`, end of the main loop |
| Export cut | All buyers get the same share of their orders | line 133 |
| Stock use | Fills the gap at home only | line 139 |
| Unmet demand | Normal use − what was available. **Not carried into the next month** | "Results of this step" |
| Extra supply | Arrivals are used first and production is cut back. Leftover arrivals refill stocks or are recorded as unused | lines 136–142 |

Arrivals and production are both included in the test, so a cut in one cannot hide in the other.

## 4. How buyers switch

1. A buyer moves 40% of each **unfilled** order. Orders that were filled stay put.
2. It is shared among current suppliers in proportion to free room on each *route* (3× normal flow − current order). Existing relationships therefore matter a lot: bigger suppliers get more.
3. Buyers **cannot see** whether the seller has oil. In 2019, routes have 67 times more free room than sellers have spare exports. Crowding is therefore built in, not discovered.
4. All buyers act at the same moment, and an overloaded seller cuts everyone by the same share, old customers included.

**Too easy or too fast?** Both. Moving 40% in a month, with no price and no checking first, is easy. But switching then stops because of the cliff (B1), which makes it too hard later.

Undisrupted sellers leave 407 of 1,113 kb/d of spare export ability unused in month 7 of the default run. The trial repairs do not reduce this, so it comes from buyers not being able to see who has oil.

## 5. Following a disruption, and the double-counting check

Saudi Arabia loses 30% of output (2,994 kb/d), with no spare and no switching:

| Who is cut first | Setting | Exports fall | Home use falls | Export loss + home loss |
|---|---|--:|--:|--:|
| Equal (0) | production only (oil) | **30.0%** | 30.0% | 2,096 + 898 = 2,994 |
| Equal (0) | production *and* ports | 38.0% | 11.4% | 2,653 + 341 = 2,994 |
| Middle (0.5, default) | production only (oil) | 36.4% | 15.0% | 2,545 + 449 = 2,994 |
| Home first (1) | production only (oil) | 42.9% | 0% | 2,994 + 0 = 2,994 |

- **The fix works.** With equal sharing, a 30% loss now cuts exports by exactly 30%. The old rule gave 38%.
- At the default, exports still fall by more than 30%. That is **not** double counting: home use is protected, so exports carry more. The barrels always add up to 2,994.
- Output loss (`severity`) and port damage (`exportHit`) are separate settings. Oil uses only the first.
- Duration and recovery behave as described: full loss for 6 months, then 4 months of straight-line repair.

## 6. Stocks and demand

See B6. The model uses **no real stock data**. Every place gets the same number of days, 0 by default. Demand is fixed at the yearly average, shortages are simply counted, and nobody makes up for them later.

## 7. Three examples worked by hand

2019, default settings, kb/d. More detail is in [trace.txt](../audit/output/trace.txt).

**1. Normal month**

| | Produced | + Arrived | = Used | + Shipped |
|---|--:|--:|--:|--:|
| Saudi Arabia | 9,980.9 | 0.0 | 2,993.3 | 6,987.6 |
| Japan | 4.1 | 2,921.9 | 2,926.0 | 0.0 |

**2. Saudi Arabia loses 50% (month 2)**

1. Possible output: 9,980.9 × 1.03 × 0.5 = **5,140.2**
2. Wanted: home 2,993.3 + exports 6,987.6 = 9,980.9
3. Equal share: 5,140.2 ÷ 9,980.9 = 0.515, so home would get 1,541.6
4. Home first would give 2,993.3. Halfway between: **2,267.4** at home
5. Left to export: 5,140.2 − 2,267.4 = **2,872.7**, or 41.1% of orders
6. Japan ordered 1,056.4 and is sent 1,056.4 × 0.411 = **434.3**
7. Check: 4,114.9 fewer exports + 725.9 short at home = 4,840.8. Lost output: 9,980.9 − 5,140.2 = 4,840.7 (rounding)

**3. Buyers compete, and Germany is hurt**

1. After month 2, Japan has 622.1 unfilled. It moves 40%: **248.8**.
2. Its open routes have 3,731.0 of room, and the Russia route 293.9. Russia gets 248.8 × 293.9 ÷ 3,731.0 = **19.6**, so that order goes from 147.0 to **166.6**.
3. China (+346), Japan (+207), South Korea (+156) and India (+103) all add orders to Russia by month 4.
4. Russia now has orders for 6,510.6, but can export at most 5,448.2 × 1.03 = **5,611.6**. It fills 86.2%.
5. Germany ordered 419.7 from Russia and is sent **361.7**. It normally gets 405.8.
6. With smaller cuts from other sellers, Germany is short **113.9** in month 5 (8.6% of its use). It buys little from Saudi Arabia directly.

This is how a shortage gets passed on. The direction makes sense. The *size* depends on B1 and B2.

## 8. Computation checks

Apart from the cliff, no sign errors, unit errors, circular steps, negative amounts or effects of processing order were found. Months use each other's results only in one direction: shipments this month arrive next month.

## 9. Reproducibility

- Each experiment writes a manifest with the full plan and fingerprints of five code and data files. It does **not** record the runner itself, the code version or a fingerprint of the results (D6).
- Rebuilding the data needs the raw downloads, which are not in the repository. Their addresses and fingerprints are. A clone can run the simulator and tests without them.
- **Missing tests:** more spare never raises harm, misspelled settings, real-country totals against JODI, and "no crude use" labels.

## What was not checked

- Whether JODI or BACI is right when they disagree.
- The reasons in B3 marked "likely".
- Disruptions in years other than 2019, on purpose.
- Any comparison with a real event.
