# Stage 1 evidence review: international network resilience

> **Updated 2026-12-12:** [final-feasibility-audit.md](final-feasibility-audit.md) replaces the event counts and ratings below for rival buyers, double disruptions and internet cables.

Last updated: 12 December 2026. **No direction has been chosen.** The choice is the researcher's.

**How to use this file.** These are AI-written advisor notes. ISEF 2026-27 rules say AI may not write your research plan, abstract or poster, or create citations. Open each source yourself, then write in your own words. Do not copy the source list into your bibliography.

**Reading labels**
- **Full**: the full text was read.
- **Partial**: the abstract plus some sections were read.
- **Abstract**: only the abstract was read.
- **Excerpt**: only search-result text was seen. Read the paper before relying on it.

---

## A. Feasibility

**Is it feasible?** Yes, as one focused question tested on real data. A multi-country simulator with several network layers is not feasible in 9 to 11 weeks.

| Part of the brief | Advice |
|---|---|
| Strategic country agents, regime changes, institutions | Remove. Their behavior cannot be backed by data here. |
| Several network layers | Keep one. Add a second only if the question needs it. |
| All six interventions | Test at most one, after the main result. |
| Interactive dashboard | Optional, after the result. A web page can be built from these files later. |
| Single resilience score | Avoid. The weights would be arbitrary. |

**Most serious scientific risk:** building a model that looks convincing but is never checked against what happened.

**Most serious practical risk:** the fair's forms. Some fairs want pre-experiment forms by early to mid January (section G).

---

## B. Literature review

### What is already known
- Concentrated imports tend to amplify losses from shocks.
- Supply chains hide indirect exposure. This has been measured for the US and studied for country income groups.
- At firm level, indirect effects can be as large as direct ones (Japan, 2011).
- Combined failures can be worse than, equal to, or smaller than the sum of single failures, depending on the network.

### Literature matrix

| Paper | Question | Method and data | Main finding | Limits | Relevance and opening | Read |
|---|---|---|---|---|---|---|
| [Baldwin, Freeman, Theodorakopoulos 2023](https://www.nber.org/papers/w31820), *Hidden Exposure* | How reliant is US industry on foreign suppliers once indirect links count? | Input-output tables | Exposure, especially to China, is larger than trade data suggest | US focus | Direction 2 must go beyond this | Excerpt |
| [Bank of England WP 1,092, 2024](https://www.bankofengland.co.uk/-/media/boe/files/working-paper/2024/shock-transmission-global-supply-chains.pdf) | How do trade shocks travel through direct and indirect channels? | OECD tables, model-based scenarios, country income groups | Indirect and foreign channels dominate for tariffs and conflicts | Working paper; results are counterfactual scenarios | **Narrows direction 2** | Partial |
| [Cassimon et al., OECD, 2026](https://www.oecd.org/en/publications/how-do-imports-respond-to-external-trade-shocks_00b6e8d0-en.html), *How do imports respond to external trade shocks* | How do imports react to exporter-side shocks, and does concentration matter? | 76 economies, 23 sectors | Concentration amplifies responses to good and bad shocks. Also discusses cross-border transmission and indirect effects through production networks | Not assessed by AI | **Closest broad study for 1, 3 and 4.** Student found no direct treatment of the joint-disruption or rival-buyer designs (see claims-check). Not proof of novelty | Full PDF accessed and searched by student; excerpt only by AI |
| [Ahn and Tan 2025](https://www.imf.org/en/Publications/WP/Issues/2025/05/23/Supply-Chain-Diversification-and-Resilience-567065) (IMF working paper) | Does diversification soften shocks, and at what cost? | US product imports 2013-2024, trade model | More concentrated products lost more after the 2018-19 tariffs; targeted diversification is far cheaper | US only; no multiple shocks | Direction 3 | Full |
| [Balteanu, Schmidt, Viani 2025](https://www.bde.es/f/webbe/SES/Secciones/Publicaciones/PublicacionesSeriadas/DocumentosTrabajo/25/Files/dt2503e.pdf) (Bank of Spain) | Does import concentration affect prices? | Product-level panel, 43 importers, 1996-2022 | Concentration goes with **higher** prices, but single-supplier relationships go with lower ones | About prices, not losses | Direction 3; challenges the idea that resilience always costs more | Partial |
| [Carvalho and co-authors](https://vasco-m-carvalho.github.io/pdfs/JapanEQ.pdf) | How did the 2011 earthquake spread between firms? | Japanese firm links | Indirect effects about as large as effects on immediate partners | One event, one country | Direction 2 | Excerpt |
| [US Census CES-WP-26-55, 2026](https://www2.census.gov/library/working-papers/2026/adrm/ces/CES-WP-26-55.pdf) | How do foreign disasters reach US importers? | Firm shipping records | Importer purchase growth falls by up to 25 points; multinationals are hit less | US importers | Direction 1 | Abstract |
| [Gigout and London](https://melinalondon.github.io/files/Gigout_London_JMP.pdf) | How do disasters reshape trade networks? | French exporters' trade credit 2010-2019 | Trade is diverted more than destroyed | Follows **sellers**, not rival buyers | Near direction 1, but does not answer it | Partial |
| [Crop trade cascades, 2019](https://iopscience.iop.org/article/10.1088/1748-9326/ab4864/meta) | Which crop dependencies are hidden? | FAO data, 176 countries, 21 years, model | Higher-order networks differ a lot from direct ones | Four crops, simulated | Directions 1 and 2 | Abstract |
| [Laber and co-authors 2023](https://arxiv.org/abs/2210.01846), *Nature Food* | How would losing Ukraine's output spread? | 125 foods, 192 countries, model | Up to 25% indirect loss (poultry) | Simulated total loss | Shows food is crowded | Partial |
| [Kiparisov and Folberth 2026](https://arxiv.org/abs/2605.06411) (preprint) | How do gas, fertilizer and crop shocks combine? | 208 countries, 1992-2023, model | Up to 22% of calories lost under full isolation | Scenario-based; no check against outcomes found in the parts read | Shows that area is crowded | Partial |
| [Fosch and co-authors 2026](https://arxiv.org/abs/2603.01740) (preprint) | Did diversification change shock risk? | FAO data 1986-2022, model | Risk shifted unequally, worse for Africa and Southern Asia | Simulated | Spillovers of diversification are already studied in food | Abstract |
| [Fialkowski, Havlin, Thurner 2026](https://arxiv.org/abs/2607.20068) (preprint) | Are combined firm failures worse than the sum? | Ecuador firm network, model | Up to 257x, but only 0.14% of pairs exceed 4x | Firms, simulated | Direction 4 | Abstract |
| [Veetil and Vemmarath 2026](https://arxiv.org/abs/2607.09951) (preprint, version 4) | What do chokepoint closures cost? | World trade network model | Joint closures cost the same as, or about a tenth less than, the sum | Simulated | Directions 4 and 5 | Abstract |
| [Devetak, Verschuur, Klimek 2026](https://arxiv.org/abs/2606.13431) (preprint) | Does ship rerouting change losses? | Ship tracking, simulation | Near-additive overall; Suez plus Panama somewhat above the sum (6.0 against about 5.2) | Ship arrivals, not trade value | **Very close to direction 5** | Full, partly through a summary |
| [Verschuur, Lumma, Hall 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12644514/), *Nature Communications* | What trade is at risk at chokepoints? | Global risk model | About USD 192 billion a year exposed; a correction was published | Expected risk, not one event | Direction 5 is crowded | Abstract |
| [Grassia and co-authors 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8931070/), *Scientific Reports* | Which network measures track food shock losses? | Food trade simulation | Simple measures did better than complex ones | Compared with simulated losses, not real ones | Good example of the validation gap | Excerpt |
| [Outage dataset study, TMA 2026](https://vaibhavbajpai.com/documents/papers/proceedings/2026-tma-network-outages.pdf) | Do outage datasets agree? | Three outage datasets plus cables | Datasets miss each other's events | Not a resilience test | Warning for direction 6 | Excerpt |
| [EU gas dependence dataset, 2026](https://data.mendeley.com/datasets/7ptsv2vxyj/1) | Did Russian dependence change power sector gas use? | 26 EU states, 2000-2024 | 10 points more Russian share goes with 1.9 points less gas in power | Dataset page, not a paper | **Narrows direction 7** | Excerpt |

### How strong are the gaps?
A gap here means "we searched and did not find it." It does not mean "nobody has done it."

| Direction | Could I disprove the gap? | Likely size of contribution |
|---|---|---|
| 1. Rival buyers | No direct match in two searches | Moderate, if a clean comparison is possible |
| 2. False diversification | Partly: exposure is well measured, prediction less so | Small to moderate |
| 3. Price of resilience | Partly: price and loss are studied separately | Moderate |
| 4. Double disruptions | No estimate from observed product trade found | Moderate |
| 5. Chokepoints | Mostly: simulations are very close | Small |
| 6. Internet cables | No direct match found | Moderate, but the data is weak |
| 7. European gas | Mostly: closely related cross-country work exists | Small |

---

## C. Data audit

| Source | Coverage | Units | Access and license | Gaps and problems |
|---|---|---|---|---|
| [CEPII BACI](https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37) | 1995-2024, 226 economies, about 5,380 products (2017 version) | Thousand USD, tonnes | Free, Etalab 2.0 | Weight missing in 2-3.5% of rows. Yearly only. Product codes changed in 2022, which can create false jumps. |
| UN Comtrade | Yearly and monthly; 150 annual reporters for 2024 | USD, kg | Free preview; free key for more | Missing reporters, estimated weights, limits on republishing raw data |
| OECD ICIO | 80 economies, 1995-2022 | USD | Free to download, per OECD | Site refused our automated check. Some values are estimated. |
| [IMF PortWatch](https://portwatch.imf.org) | 28 chokepoints, daily | Ship counts | Open access | Ships with trackers off are missed; counts are not cargo lost |
| IODA outages | Countries, by event | Severity score | Responds without a key | Reuse terms unclear. Shows outages, not causes. |
| Public cable map | 715 cables, 1,930 landing points | Locations | Responds without a key | Reuse terms unchecked; no history of faults |
| Eurostat gas | All 27 EU members, monthly 2019-2024 | Terajoules | Free | Weather and price also drive demand |

**Recommended first dataset:** BACI for directions 1, 3 and 4; ICIO for 2; PortWatch for 5; IODA with the cable map for 6; Eurostat for 7.

### Count checks (12 December 2026)
These are **counts only**. No importer losses were calculated, so a future hypothesis test is still fair.

**Trade events** (BACI 2017 product codes, version 202601, years 2018-2024). An event is an exporter-product pair that:
- had at least 10% of world export volume, USD 10 million in exports and 5 buyers the year before; and
- then lost at least the stated share of its export volume.

Importer-product pairs are counted if they imported USD 1 million or more the year before. "Hit" means at least 10% of volume came from an event supplier.

| Volume fall | Events | Hit by one supplier | Hit by two or more | Never bought from the event supplier |
|---|---|---|---|---|
| 50% or more | 3,725 | 32,951 | 1,014 | 61,832 |
| 70% or more | 1,990 | 14,083 | 309 | 39,940 |

- **Direction 1 problem:** about 97% of the "never bought" group share some supplier with a country that was hit. Almost nobody is untouched, so the test must compare *how much* they share, not *whether* they do.
- **Direction 4 problem:** 349 of the 1,014 double cases fall in 2022. That may reflect the war, the product code change, or both. Test without 2022.
- **All three:** some events are probably reporting errors rather than real shocks.

**Shipping:** Suez and Panama were both more than 20% below their 2022 average in January-May 2024, and in May-June 2020. That is one modern overlap, not many.

**Cables:** 80 of 186 countries and territories have only one or two landing points. No free list of cable faults was found.

**Gas:** all 27 EU members have complete monthly data. 27 is a small sample.

---

## D. Method comparison

| | Network measures plus real-event test | Network simulation with rules | Agent-based model |
|---|---|---|---|
| Scientific validity | High if events are clean | Medium; depends on rules | Low here; behavior is guesswork |
| Novelty | From the question | Medium | Looks novel, hard to defend |
| Data needs | One dataset | Same plus recovery assumptions | Much more |
| Computing | Laptop | Laptop | Laptop, slower |
| Time | 4-5 weeks | 6-8 weeks | Beyond the deadline |
| Validation | Built in | Extra work | Very hard |
| Explaining it to a judge | Easy | Medium | Hard |
| Claude usage | Low | Medium | High |

**Most defensible:** the first. Always compare against a simple baseline, such as "share bought from the failed supplier." If the clever measure does not beat it, that is still a finding.

---

## E. Candidate directions

The wording below is illustrative. Write your own question.

### 1. Rival buyers
- **Question:** When a major exporter's supply collapses, do countries that never bought from it lose imports if they share suppliers with countries that did?
- **Contribution:** a hidden dependency that does not show up in a country's own supplier list.
- **Overlap:** firm-level spillovers, crop cascades.
- **Method:** a shared-supplier score built from weighted averages, compared with import change.
- **Validation:** real events; test on years not used to design the score.
- **Impact:** countries could be warned about suppliers they never use.
- **Weaknesses:** no untouched comparison group; global shocks can look the same.
- **Drop it if:** the score is almost identical to country size or number of suppliers.

### 2. False diversification
- **Question:** Does tracing suppliers one step back predict an industry's losses better than counting its direct suppliers?
- **Contribution:** tests whether hidden exposure is *useful*, not just that it exists.
- **Overlap:** high.
- **Method:** one-step weighted averages on ICIO.
- **Validation:** industry output after a past shock.
- **Impact:** identifies countries that only look diversified.
- **Weaknesses:** tables are partly estimated, so a match may be built in; matrix ideas are new to you.
- **Drop it if:** you cannot download the tables, or no shock has clean outcome data.

### 3. Price of resilience
- **Question:** Do countries that pay more per tonne for a varied supplier mix lose less when a supplier fails?
- **Contribution:** puts price paid and loss avoided in one test.
- **Overlap:** each half is studied; the student's check of the full OECD paper found no direct joint-disruption test, but it does cover concentration and indirect network effects.
- **Method:** price relative to other buyers, number of effective suppliers, import loss.
- **Validation:** real events, many products.
- **Impact:** shows where resilience is cheap and where it is not.
- **Weaknesses:** a higher price may mean better quality; weights are noisy.
- **Drop it if:** results flip when you keep only uniform goods such as metals or grains.

### 4. Double disruptions
- **Question:** When two of a country's suppliers fail in the same year, is the import loss larger than the two separate losses would suggest?
- **Contribution:** an observed estimate where simulations disagree.
- **Overlap:** medium, all simulated so far as we found.
- **Method:** build the expected additive loss from single events, then compare.
- **Validation:** built in.
- **Impact:** tells planners whether testing one failure at a time is unsafe.
- **Weaknesses:** two failures may share one cause that also hits the buyer.
- **Drop it if:** too few double cases survive removing 2020 and 2022.

### 5. Shipping chokepoints
- **Question:** Did countries exposed to both Suez and Panama lose more port traffic in early 2024 than exposure to each alone would suggest?
- **Contribution:** observed, not simulated.
- **Overlap:** very high.
- **Method:** before-and-after comparison by exposure.
- **Validation:** the event itself.
- **Impact:** which routes back each other up.
- **Weaknesses:** effectively one event; country exposure to each route must be estimated.
- **Drop it if:** exposure by country cannot be found for free.

### 6. Internet cables
- **Question:** Do shared landing sites explain outage severity better than the number of cables?
- **Contribution:** tests the common advice to "add more cables."
- **Overlap:** low to medium.
- **Method:** count-based against location-based redundancy.
- **Validation:** recorded outages.
- **Impact:** useful to infrastructure planners.
- **Weaknesses:** outages have many causes, and the faults must be collected by hand.
- **Drop it if:** fewer than about 30 country-level cable outages can be documented.

### 7. European gas 2022
- **Question:** Did pre-war dependence on Russian gas predict how far each country's gas use really fell?
- **Contribution:** checks forecasts against outcomes.
- **Overlap:** high.
- **Method:** forecast against actual change, adjusted for winter temperature.
- **Validation:** built in.
- **Impact:** how far to trust exposure forecasts.
- **Weaknesses:** 27 countries; policy and price effects overlap.
- **Drop it if:** you want a strong originality claim.

### Side by side

| | Originality | Data | Real-world test | Fits your math | Time risk |
|---|---|---|---|---|---|
| 1 | Medium-high | Strong | Possible, tricky comparison | Yes | Medium |
| 2 | Low-medium | Medium | Weak-medium | Partly | Medium-high |
| 3 | Medium | Strong, noisy prices | Good | Yes | Medium |
| 4 | Medium-high | Strong, fewer cases | Good | Yes | Medium |
| 5 | Low | Strong | One event | Yes | Medium |
| 6 | Medium-high | Weak | Weak-medium | Yes | High |
| 7 | Low | Strong | Good, small sample | Yes | Low |

These ratings are judgments, not measurements.

---

## F. Scope

**Essential:** one question, one dataset, one main measure, one simple baseline, real events, at least three robustness checks, clear limits.

**Optional, in this order:** one what-if intervention, one historical case study (Ukraine or Iran could fit here), an interactive web page.

---

## G. Implementation plan

| Dates | Goal | Done when |
|---|---|---|
| Dec 12-20 | Choose direction; shortlist fairs; find an adult sponsor | Direction written in your own words |
| Dec 21-Jan 3 | Write research plan and hypothesis; sort forms | Dated and approved before analysis |
| Jan 4-17 | Code data loading and the measure | A 4-country example done by hand matches |
| Jan 18-31 | Main test, then robustness | Holds or fails under 3 or more settings |
| Feb 1-14 | Figures, paper, poster | You can explain every step unaided |
| Feb 15-Mar 1 | Buffer and optional extras | Submitted |

**Fair deadlines found by search (confirm with each fair):** some ask for paperwork or registration between 8 and 15 January 2027, others in mid to late February. Choosing a fair late could rule you out even if the project is finished.

**Simple structure:** `data/`, `src/load.py`, `src/measure.py`, `src/events.py`, `src/test.py`, `src/figures.py`, `results/`. You write the code; Claude explains, reviews and debugs.

**Tools:** pandas, NumPy, Matplotlib. Add SciPy only if a statistical test needs it.

**Two setup problems to fix first**
- Python on this Mac fails secure downloads because it has no certificates installed. The python.org installer includes "Install Certificates.command" to fix this. Do not turn certificate checks off.
- The disk has only 3 to 4 GB free. Aim for about 10 GB.

**Saving Claude usage:** start each session from `.notes/NOTES.md`, work on one file at a time, and ask for a review of your code instead of a rewrite.

---

## H. Critical verdict

**Strongest realistic version:** one clear question about hidden dependency, price or interaction, tested on hundreds or thousands of real events against a simple baseline, with an honest answer either way.

**What would make it weak**
- A simulation with no real-world check.
- Claiming "first ever" because a search found nothing.
- One dramatic event presented as a general rule.
- Trying several definitions and reporting only the one that worked.
- Code or math you cannot explain.

## Before you choose
1. Done 2026-12-12: student accessed the full OECD paper (58 pages) and searched it. Still to do: read its shock definition, concentration measure and discussion of indirect effects closely.
2. Pick the two directions you would enjoy explaining for ten minutes.
3. For each, say the gap in two sentences without notes.
