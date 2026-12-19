# Final feasibility audit: three directions

Advisor notes by AI, 2026-12-12. Not a research plan. Write the question, hypothesis and plan in your own words, and open every source yourself.

## Decision
**Rival buyers, conditionally.** It is the only one of the three with enough separate events to test. Commit only if it passes the first experiment below. Double disruptions and digital both fail on sample size this year.

## Corrected counts
Design checks on CEPII BACI (HS17, V202601, 2017-2024). No importer losses were calculated in event products.

**Event:** an exporter with at least 10% of a product's world exports, at least USD 10M and 5 buyers, whose export quantity falls by at least 50% in a year. **Strict** also requires value to fall at least 30%, no one-year spike beforehand, and leaves out 2020 and 2022.

| | Double disruptions | Rival buyers |
|---|---|---|
| Events, all | 283 supplier-pair events | 3,725 exporter-product events |
| Strict events | **13 pair events** (44 cases) | 689 exporter-product events |
| Usable for the test | 10 pair events with under 80% of supply hit | **250 product-years** with at least 10 never-buyers and a real spread in exposure |
| More cautious count of independent events | 13 at most | **128 exporter-years** |
| Concentration | 5 product-years hold 77% of cases | Largest exporter: 8% of events |

**Correction:** the earlier figure of 23 clean double events was wrong. It included 2018 events whose earlier history is unknown.

"Never-buyer" here means no purchases in the two years before the event.

## Why the 97% overlap matters, and what is left
About 97% of never-buyers share a supplier with an exposed buyer, so there is **no unexposed control group**. Only *more* versus *less* exposed countries can be compared, within the same product and year. That is possible because exposure varies widely: the middle half of strict cases runs from 0.02 to 0.24. Size, supplier count and concentration explain only about 4% of it (measured on all events, not only strict ones).

**Power:** year-to-year import changes are very noisy (standard deviation about 0.52 on a -2 to 2 growth scale, in products with no event). The smallest gap between high- and low-exposure countries likely to be detected is about 0.04 at best, and about 0.08 if events are less independent than they look. A smaller real effect would be missed, so a null result would not prove "no effect."

## Closest research
- [Cassimon et al., OECD 2026](https://www.oecd.org/en/publications/how-do-imports-respond-to-external-trade-shocks_00b6e8d0-en.html): concentration and exporter shocks, 76 economies (student checked full text by keyword).
- [Multiplex food trade network, 2026](https://arxiv.org/html/2603.01740): *simulates* competition between importers.
- [Grouws et al., Federal Reserve](https://www.federalreserve.gov/econres/ifdp/files/ifdp1449.pdf): observed spillovers to bystander countries, but from *extra* supply.
- [Antras, Kulesza and Presbitero, 2026](https://econpapers.repec.org/RePEc:nbr:nberwo:35785) (abstract): includes import competition as an exposure type, and warns that simple similarity scores can mislead. Any exposure score must be defended against this.
- [Boschemeier and Mau, 2023](https://link.springer.com/content/pdf/10.1007/s10645-023-09425-z.pdf): switching suppliers offset about a third of the Covid lockdown loss in Dutch imports.
- [Cariolle, 2026](https://joelcariolle.github.io/digital_disasters_cariolle.pdf): the closest digital study. See also [digital-incident-count.md](digital-incident-count.md).

## First experiment for rival buyers
**Part A, are the events real?** Randomly pick 30 strict events. In UN Comtrade, check whether the importers' own reports also show a fall of at least 30%. Note any known cause.

**Part B, false-alarm test.** For the same events, test whether exposure "predicts" import changes in the year *before* the collapse. It should not. Build exposure only from data older than the change being tested.

## STOP conditions for rival buyers
Stop if any one is true:
1. Fewer than 21 of the 30 sampled events are confirmed.
2. Fewer than 100 usable product-years, or 50 exporter-years, remain after fixing the rules.
3. High- and low-exposure countries already differ before the collapse by 0.04 or more, or by a statistically clear amount.
4. You cannot work a four-country example by hand and explain the score.

The cut-offs are judgment calls fixed in advance, not official standards. If Part A fails, double disruptions fails too, because it uses the same events.
