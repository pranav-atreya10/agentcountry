# Phase 3A: additional data requirements

**Status:** source evaluation only. No additional dataset was downloaded or
integrated. The BACI edge panel was not inspected.

## 1. Minimum measurements for a physical crude-oil model

The solver needs supply, demand, and shipments in compatible physical units
per month. The existing Phase 2 manifest describes BACI trade values in
thousands of current USD, which are not barrels, tonnes of production, or
capacity. Never use trade value as a proxy for any of those quantities.

| Needed quantity | Preferred measurement | Why it is needed |
|---|---|---|
| Crude production | Monthly marketed crude production, country, physical unit | Baseline output and the effect of a production shock |
| Crude use/demand | Monthly crude refinery intake plus separately identified direct crude use | Crude feedstock need; avoids counting refined-product final demand as additional crude demand |
| Bilateral shipment | Country-pair physical crude quantity, or a separately validated quantity field | Physical baseline imports/exports and supplier shares |
| Effective production capacity | Output that can be sustained on a stated horizon, distinct from nameplate capacity | Upper bound and spare capacity |
| Crude inventories | Crude-only closing stock in physical units, with stock ownership/coverage notes | Intertemporal buffering |
| Refining capacity/throughput | Capacity and actual crude intake by country | Needed to explain crude demand and refinery constraints; not itself crude production |
| Disruption history | Event, start/end, affected production, outage estimate, revision history | Parameter ranges and retrospective validation |
| Lane delay/transport limits | Mode or route-specific transit time/capacity | Shipment arrival timing and bottlenecks; not supplied by country trade values |

For the initial model, crude refinery intake is the relevant industrial demand
measure. Do not add total petroleum-product consumption to crude feedstock
use: refined products embody crude already counted at the refinery. A later
oil-products model would require separate product nodes and refinery
conversion balances.

## 2. Public-source evaluation

| Source | Useful fields and coverage | Resolution, units, and geographic limits | Access, terms, and caveats |
|---|---|---|---|
| **JODI-Oil World Database** | Production, imports/exports, refinery intake/output, demand, stock changes, and closing stocks; country reporting varies by series. | Monthly from January 2002 to the latest reported month. Offers barrels, metric tonnes, or litres. Product definitions distinguish crude oil (including lease condensate, excluding NGL) from NGL and other oils. | Complete CSV downloads are free; the REST API requires a free account. JODI publishes country availability and notes. Its pages reviewed here do not establish a general redistribution license; check current terms before republishing data. Reporting gaps, revisions, definitions, and statistical differences are material. **Best first small sample** because several required series share a monthly framework. |
| **U.S. EIA Open Data / API** | Strong U.S. production, refinery, stock, supply/disposition, and price data; International and Short-Term Energy Outlook tables offer selected global series. EIA publishes monthly estimates of unplanned production disruptions for OPEC and non-OPEC groups. | Monthly, weekly, and annual series depending on dataset; units vary by series. Country coverage is dataset-specific, not guaranteed for all 40 nodes. EIA disruption estimates use different product scopes for OPEC and non-OPEC and are not uniform country-level observed outages. | API is free but requires a registered key; query only selected series/date ranges. Follow EIA's current copyright/reuse policy and attribution. A good U.S. validation source and supplementary outage source, not a complete global node panel. |
| **OPEC Annual Statistical Bulletin** | Annual country/region oil statistics, including production, consumption, crude exports, and refinery capacity/throughput tables in the bulletin. | Annual; broad international tables plus OPEC-member detail. Units and coverage vary by table. Bilateral crude trade detail is not a substitute for BACI's country-pair graph. | Bulletin is publicly accessible, often as a PDF; no open data license was confirmed in this review. Cite the edition/table and check reuse terms before bundling data. Cross-check source, not a blanket 40-node dataset. |
| **Energy Institute Statistical Review of World Energy** | Country-level annual production and consumption series over long historical periods; useful for coverage checks and broad production/demand benchmarks. | Annual; country coverage and series definitions vary. Historical figures may be revised between editions. It is not monthly and does not provide the required bilateral node flows. | Official site offers spreadsheet/download tools. Reuse/redistribution terms were not confirmed here; check them before packaging. Use as a cross-check rather than merging without a definitions audit. |
| **IEA Monthly Oil Data Service (MODS)** | Detailed supply, demand, balances, refinery throughput, and stocks. Includes OECD country balances and broader OECD/non-OECD supply series. | Monthly, quarterly, and annual. Product-level data; source description reports non-OECD supply series from 1991, and OECD stock series from 1988 monthly. Country detail differs by table. | Commercial subscription product; not a no-cost reproducible baseline unless the project obtains lawful access. Strong reference for later validation if available. |
| **IEA Oil Stocks of IEA Countries** | Stockholding and emergency-response context for IEA member countries. | Coverage is IEA members, not every simulator node; stocks may include crude and refined products and definitions include adjustments. A 90-day obligation is not a measurement of current crude inventories or usable supply in every country. | Public web tool/documentation; underlying time-series access and reuse terms should be confirmed. Do not extrapolate member-country values to other nodes. |
| **CEPII BACI HS17_V202601** (existing Phase 2 source) | Reconciled annual bilateral product trade; the generated panel's manifest specifies HS17 270900 and monetary `v`. | Annual 2017–2024 panel. Value is thousand current USD. The exact node-edge rows are pending authorized review; physical quantity coverage was not established by the generated panel. | Existing release and source URL/hash are recorded in Phase 2 artifacts. Keep its flow as observed trade and do not infer production, capacity, demand, or inventories. |

### Disruption and spare-capacity caution

EIA's published outage method defines unplanned outages relative to its
estimate of effective production capacity, excluding normal maintenance; its
series distinguishes OPEC crude from all liquid fuels for non-OPEC producers.
This is useful evidence for a subset of historical events, but not a uniform
measurement for every country, year, and node. Do not convert an EIA outage
number into a BACI export reduction without unit/product/geography alignment.
Spare capacity is especially definition-sensitive: “nameplate”, “effective”,
“available within a specified horizon”, and “sustainable output” are different
quantities.

## 3. Decisions gated on BACI panel access

The generated edge CSV is inaccessible for this phase and was not read. These
decisions therefore remain open:

1. Do not rank nodes, calculate supplier concentration, report actual edge
   counts, or select a representative year from edge values.
2. Do not define active alternative suppliers from unseen node-pair rows.
   Later, inspect the panel and crosswalk together; an absent row is not a
   measured zero.
3. Do not claim that panel edges represent physical barrels or tonnes. The
   manifest describes monetary `v`; raw source quantity `q` and its aggregation
   require separate authorized validation.
4. Do not assume the visible workspace geography is the panel geography. The
   workspace file has 38 nodes while the Phase 2 manifest describes a
   reconstructed 40-node mapping; verify the panel's exact geography hash and
   membership version before joining other sources.
5. Revisit treatment of within-node trade and unresolved crosswalk codes
   against the reviewed edge panel; do not silently map residuals or
   redistribute them.

## 4. Recommended small initial sample

Do not download a global archive. First request or manually select JODI monthly
CSV series for **2017–2024 only**, for eight countries that cover standalone
nodes and several regions:

- United States, Saudi Arabia, China, India, Australia, Italy, Argentina, and
  Nigeria.
- Crude-oil marketed production, refinery intake, imports, exports, closing
  crude stocks, and any reported capacity-related metadata.
- Save only the selected rows plus JODI's country/series availability notes,
  units, download date, file hash, and citation.

This sample tests definitions, missingness, unit conversion, and crosswalk
compatibility. It is not representative evidence for all 40 nodes and must not
be used to calibrate a global result. If the series are incomplete, report the
gap and test an alternate source; do not fill missing values with zero.

## 5. Provenance and integration gates

Before any integration:

1. Record source URL, release/edition, retrieval date, exact series/table,
   units, revision status, license/terms, and SHA-256 for each downloaded
   artifact.
2. Preserve reported values and status flags separately from cleaned values.
   `Not reported`, `not applicable`, and an observed zero are not equivalent.
3. Use a reviewed country crosswalk to the intended 40 nodes and record
   unmatched territories/residual aggregates.
4. Convert units with documented conversion factors; keep raw units in source
   tables.
5. Reconcile production + imports + stock draws with refinery intake,
   exports, and reported statistical difference. Do not force unexplained
   discrepancies into inferred production.
6. Keep observed production, demand, inventory, capacity, BACI value, and
   physical quantity in distinct fields and tables.

## Sources

- JODI downloads/API: https://www.jodidata.org/oil/database/data-downloads.aspx
- JODI series definitions: https://www.jodidata.org/oil/support/user-guide/data-available-in-the-jodi-oil-world-database.aspx
- JODI country availability: https://www.jodidata.org/oil/
- EIA Open Data/API documentation: https://www.eia.gov/opendata/documentation.php
- EIA Open Data portal: https://www.eia.gov/opendata/
- EIA Short-Term Energy Outlook data: https://www.eia.gov/outlooks/steo/data.php?type=figures
- EIA unplanned disruption method: https://www.eia.gov/analysis/pdfpages/2013_sp_05index.php
- OPEC Annual Statistical Bulletin: https://publications.opec.org/asb
- Energy Institute data downloads: https://www.energyinst.org/statistical-review/resources-and-data-downloads
- IEA MODS: https://www.iea.org/data-and-statistics/data-product/monthly-oil-data-service-mods-supply-demand-balances-and-stocks
- IEA oil stocks: https://www.iea.org/data-and-statistics/data-tools/oil-stocks-of-iea-countries
- BACI technical documentation: https://www.cepii.fr/DATA_DOWNLOAD/baci/doc/baci_webpage.html
