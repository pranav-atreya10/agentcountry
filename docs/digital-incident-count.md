# Submarine cable failures since 2 June 2024

Advisor notes by AI, 2026-12-12. Open each source yourself before using it. One row = one incident, however many countries it hit.

**Sources:** RF = [Recorded Future, July 2025, Appendix A](https://assets.recordedfuture.com/insikt-report-pdfs/2025/ta-2025-0717.pdf). CF = Cloudflare quarterly summaries, e.g. [Q3 2024](https://blog.cloudflare.com/q3-2024-internet-disruption-summary/) (change the quarter in the address). Counts are **minimums**: RF stops in mid-2025, and later incidents come only from CF and limited news searches.

**Drop** = a published traffic measurement linked to the cable failure. "None reported" does not mean nobody could measure one.

| # | Date | Cable | Countries | Drop | Source |
|---|---|---|---|---|---|
| 1 | 2024-06-05 | ACE ("interruption", damage not stated) | Gambia, Mauritania, Senegal | Yes, one network per country | CF Q2 2024 |
| 2 | 2024-06-15 | TGN-IA, APG, AAE-1 | Vietnam | None reported | RF |
| 3 | 2024-08-20 | EASSy | South Africa | Latency only | RF |
| 4 | 2024-08-21 | ACE (landing-site damage, through April 2025) | Liberia | Yes, one network | CF Q3 2024, RF |
| 5 | 2024-08-28 | AAE-1, SMW4 (cause of slowdown disputed) | Pakistan | None reported | RF |
| 6 | 2024-09-14 | Cable & Wireless cable | Haiti | Yes, one network | CF Q3 2024 |
| 7 | 2024-09-20 | Probably AAG | Malaysia | None reported | RF |
| 8 | 2024-09-25 | FALCON | Kuwait | Regulator statement only | RF |
| 9 | 2024-11-17 | C-Lion1, BCS | Finland, Germany, Lithuania, Sweden | No significant impact | RF, CF Q4 2024 |
| 10 | 2024-11-29 | APG | Vietnam | None reported | RF |
| 11 | 2024-12-16 | ICN1 (earthquake, fire and power loss at landing station) | Vanuatu | Not attributable to cable damage | RF, CF Q4 2024 |
| 12 | 2024-12-25 | Four Baltic cables | Finland, Estonia | No impact | RF |
| 13 | 2024-12-26 | TGN-IA | Vietnam | None reported | RF |
| 14 | 2025-01-02 | AAE-1 (may overlap with 5) | Pakistan | Latency only | CF Q1 2025 |
| 15 | 2025-01-04 | TPE | Taiwan | Rerouted | RF |
| 16 | 2025-01-26 | Latvia-Sweden, C-Lion1 (same date and area, merged) | Latvia, Sweden | No interruption | RF |
| 17 | 2025-06-01 | WACS (faulty equipment) | South Africa | None reported | RF |
| 18 | 2025-09-06 | Red Sea: SMW4, IMEWE | Pakistan, UAE | Yes, by network | CF Q3 2025 |
| 19 | 2025-10-20 | PEACE | Pakistan | Yes, about 50% on one network | CF Q4 2025 |
| 20 | 2025-10-23 | WACS (equipment incident) | Cameroon | Yes, 90-99% at times on several networks | CF Q4 2025 |
| 21 | 2026-01-02 | WACS ("incident", nature not stated) | Rep. Congo | **Yes, 82% for the country** | CF Q1 2026 |
| 22 | 2026-10-02 | Philippines-Singapore segment | Philippines | None reported | [Rappler](https://www.rappler.com/technology/submarine-cable-cut-philippines-singapore-disrupts-internet-services/) |
| 23 | 2026-11-18 | SMW5 | Pakistan | **Yes, up to 36% for the country** | [The National](https://www.thenationalnews.com/future/technology/2026/11/18/pakistan-internet-problems-subsea-cables/) |
| 24 | 2025-12-31 | Elisa cable | Finland, Estonia | Unknown | [Insurance Journal](https://www.insurancejournal.com/news/international/2026/01/02/852882.htm) † |
| 25 | 2026-07-02 | SMW5 | Pakistan | None reported | [Tribune](https://tribune.com.pk/story/2616144/pta-warns-of-intermittent-internet-issues-after-submarine-cable-fault) † |
| 26 | 2026-08-25 | SJC2, AAE-1 | Vietnam | Operator capacity estimate only | [Light Reading](https://www.lightreading.com/cable-technology/four-subsea-cable-faults-hit-vietnam-s-internet) † |

† Found by a subagent from excerpts; not rechecked.

**11 more incidents cannot be used at country level:** Tonga domestic cable (2024-06-29, 2024-08-26); Alaska (2024-08-29, 2025-01-18, 2025-02-28); Taiwan's outlying islands (2025-01-15, 2025-01-22, 2025-02-16, 2025-02-25, 2026-04-29 †); and PEACE (2025-03-04, affected countries not named).

**Left out:** Saint Lucia, 2026-06-21 (submarine cause not confirmed).

## Funnel

| Step | Independent incidents |
|---|---|
| Documented cable failures | 37 |
| ...excluding those with equipment, power or unstated cause (1, 11, 17, 20, 21) | 32 |
| Affected countries named, country level (from the 37) | 26 |
| Published traffic drop | 8 |
| ...with a figure for the whole country | 2 |
| Published drop and IHR transit data | 8 |
| Two or more countries, including no-impact cases | 6 |
| Two or more countries with published drops | 2 |

**Cross-check:** a subagent counted separately with stricter proof of cable damage, and counted latency and routing changes as effects. It got 7 incidents with a measured effect (10 loosely), of which 1 (2 loosely) hit two or more countries. Both counts lead to the same verdict.

**Data notes:** IHR has no rows for the dates checked between 2024-12-20 and 2025-01-25, so incidents 12 and 14-16 need an earlier baseline (Finland had data on 2024-12-10). IODA returned data for all 15 countries checked on their incident dates, but marks its data "All Rights Reserved", so ask before reusing it.
