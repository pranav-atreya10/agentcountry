# Simulator baseline and trade-data plan

Prepared 2026-12-17. This note records an inspection of the supplied
`simulation-updated.zip` and a first data-ingestion prototype. It is not evidence
that the simulation predicts real disruptions.

## 1. What was inspected

The supplied ZIP (SHA-256
`48d83d818fbdf47ceebec2931355d3ed640b703b52637fd94664e368f51bb956`) contains
the simulator, its map and geography generators, generated geography/map files,
the HTML/CSS interface, and both Node test files. I extracted it outside the
workspace and ran its own tests. The archive is treated as the authoritative
simulator input for this work.

The workspace's existing `simulation/` copy differs from the supplied archive
in `GEOGRAPHY.md`, `README.md`, `js/geography.js`, `js/map.js`,
`tests/geography.test.js`, and `tests/model.test.js`. The workspace tests
describe 17 standalone countries; the supplied archive describes and verifies
19. An attempt to synchronize those existing files was denied, so I left them
untouched. The prototype therefore reads geography directly from the supplied
ZIP instead of silently using the stale workspace copy.

I also inspected the existing Python Phase 1/1B source, configuration, reports,
stored source manifests, and BACI country/product tables. The project already
contains CEPII BACI HS17_V202601 and cached UN Comtrade preview responses, so
the prototype reuses the saved BACI archive and makes no network requests.

## 2. Geography check

The authoritative supplied simulator has **40 nodes: 19 standalone countries
and 21 regions**, with 197 countries and 46 inhabited territories assigned
exactly once. Its tests explicitly check:

- United States, China, India, Australia, Taiwan and North Korea as standalone
  nodes.
- Mongolia in Central Asia and Caucasus.
- Italy in Southern Europe.
- Argentina in the Southern Cone.
- Every M49 country/territory in one node or the permanent-uninhabited
  exclusions, with no duplicate/unknown codes.
- The generated map contains a shape for every node and the generated
  `GEOGRAPHY.md` exactly matches the source geography.

The supplied geography uses ISO 3166-1 alpha-2 membership codes and is a
custom grouping based on UN M49, not a claim about political status. Territories
are assigned according to that same custom mapping. This geography is
appropriate for the prototype's aggregation key, but it does not make the
regions economically homogeneous.

## 3. Current simulator: mechanics and assumptions

The interface is an SVG map and shortage chart. Generated Natural Earth land
shapes are projected with Miller; each region is represented by one clickable
shape and marker. Gray routes show baseline synthetic trade, brighter/white
routes show changes, blue shows increases, and the marker ring shows the share
of demand met. The user selects a target, changes parameters, plays/pauses,
steps, resets, or scrubs a deterministic precomputed run.

### Synthetic starting network

The supplied `js/data.js` gives all 40 nodes demand of 100 units per step. Each
buyer has three used incoming routes with flows 45, 27 and 18, plus two unused
backup routes. The documented intention is nearest supplier, second-nearest
supplier and one alphabetically selected distant supplier. Route capacity is
1.5 times the used flow, or 30 units for each backup. Distances use marker
coordinates; these are not real trade flows.

### Equations implemented in `js/model.js`

Let \(d_i\) be node demand, \(f_{ij}\) baseline flow from seller \(i\) to buyer
\(j\), and \(o_{ij,t}\) the order at step \(t\). The initial values are
\(o_{ij,0}=f_{ij}\). Baseline production is inferred from the synthetic
accounting identity:

\[
p_i = \max(0,\ d_i + \sum_j f_{ij} - \sum_j f_{ji}).
\]

This is a balancing quantity made from invented inputs, not an observed or
estimated production statistic.

The shock starts at `startStep`. At elapsed time \(u=t-startStep\), it is zero
before the start, equals severity \(s\) for `duration` steps, then declines
linearly over `repair` steps:

\[
h_t =
\begin{cases}
0 & u<0\\
s & 0\le u<duration\\
s\max(0,1-(u-duration+1)/(repair+1)) & u\ge duration.
\end{cases}
\]

Only the selected node is shocked. For that node, working share is
\(w_i=1-h_t\); for all others \(w_i=1\). Potential production and export ability
are:

\[
\tilde p_i=p_i(1+spare)w_i,\qquad
\tilde e_i=(\sum_j f_{ij})(1+spare)w_i.
\]

Supply available in a step is potential production plus arrivals from the
previous step. Goods shipped in a step arrive one step later; before step zero,
the model seeds arrivals with each node's normal imports so the initial network
is in balance.

Let \(W_i=\sum_j o_{ij,t}\) and \(E_i=\min(W_i,\tilde e_i)\). The model sets
\(r_i=\min(1,supply_i/(d_i+E_i))\), then allocates home consumption as:

\[
c_i=d_i r_i + homePriority\,[\min(d_i,supply_i)-d_i r_i].
\]

Exports are \(\min(E_i,supply_i-c_i)\). Each seller sends the same fill
fraction to all of its current orders. Shortage is \(\max(0,d_i-c_i)\). In the
next step, buyers move a share of unfilled orders to their other listed routes,
limited by route capacity; then they move orders back toward baseline suppliers
when the previous step's export room permits. Total orders per buyer stay
constant. There are no prices, market clearing, new routes, or random draws.

The chart's total lost supply is the sum of shortage over all nodes and steps
so far. "Affected" is a non-target node short by at least the configured
fraction of demand. Recovery compares current shortage to the greatest
shortage so far; it is not time-to-recovery and can improve during an ongoing
shock.

### Defaults

| Parameter | Default | Meaning in this prototype |
|---|---:|---|
| Target | DEU | Node disrupted |
| Severity | 0.80 | Share of target output/export ability lost |
| Switching | 0.40 | Fraction of each unfilled order considered for movement each step |
| Spare capacity | 0.05 | Uniform extra production/export ability above synthetic baseline |
| Home priority | 0.50 | Mix between equal rationing and serving home demand first |
| Start step | 2 | Steps of normal trade shown before shock |
| Duration | 12 | Steps at full shock |
| Repair | 8 | Linear restoration steps |
| Return rate | 0.30 | Fraction of order gap moved toward usual suppliers |
| Run length | 50 | Number of calculated steps |
| Affected threshold | 0.02 | Share of node demand used to label a node short |

These are illustrative settings, not data-derived estimates. Every node has the
same demand, flow template, reaction and delay. The model has one product, no
inventories, no price/demand response, no input-output production chains, and no
real step duration. A region acts as one node, hiding its internal trade and
shortages.

### Issues and limitations found

1. **The workspace simulator is stale versus the supplied source.** Its
   geography and tests are not the 40-node version. This is recorded above; the
   ZIP-based tests and data prototype use the supplied 40-node version.
2. **Input validation is incomplete in `model.js`.** It bounds severity,
   switching, home priority and return rate, but does not validate finite
   values or ranges for spare capacity, duration, repair, start step, step
   count, or the affected threshold. UI sliders constrain typical inputs; direct
   callers can still produce nonsensical or empty runs.
3. **No empirical validity is established.** Passing accounting tests only
   verifies internal conservation and deterministic behavior for tested
   settings. It does not validate the assumptions or results against real trade.

The supplier-distance comparator was checked against Germany's incoming routes:
JavaScript's sort comparator orders the distance difference ascending, so the
45-unit and 27-unit suppliers are the nearest eligible nodes. The documented
nearest-neighbor rule is consistent with the implementation; no bug was found
there.

## 4. Data-source investigation

| Source | Coverage/detail | Access, terms, practical limits | Fit here |
|---|---|---|---|
| **CEPII BACI HS17** | Annual bilateral goods flows, about 200 economies and about 5,000 HS6 product codes; this release has 2017–2024. Each row has year, exporter, importer, product, value (thousand current USD) and quantity (metric tons). | Current project copy is already downloaded: 794,583,540 bytes compressed, with a saved SHA-256/source record. CEPII states Etalab Open Licence 2.0; cite Gaulier & Zignago (2010) and the release/version. | **Recommended starting network source.** Product-level directed links can be summed onto the fixed nodes, and the reconciled bilateral record prevents adding two reporter books as if they were separate flows. Annual data do not provide actual production capacity or demand. |
| **UN Comtrade** | Nationally reported trade, annual and monthly, multiple HS revisions and bilateral/product detail. It is useful for report availability and sensitivity checks against national reporter/importer books. | No-key public preview is capped at 500 rows per response; larger/full dataset access has separate API products and download limits. The license agreement restricts copying, downloading, redistribution and publication without written permission except where expressly allowed. Keep raw Comtrade extracts local for permitted internal work and do not bundle/publish them without permission. | Useful for auditing reporter coverage and possible monthly follow-up, not the initial repeatable graph source. BACI is itself built from Comtrade, so it is not independent validation. |
| **OECD ICIO** | Economy-by-industry inter-country input-output estimates. The current OECD page describes 95 economies (83 country economies plus 12 regions) and annual tables through 2024 in the 2026 edition. | Downloadable tables and readme/annex; verify the terms for any planned redistribution before packaging. Industry data are estimated accounting tables, not customs microdata. | Potential later source for broad output/use weights or upstream industry exposure. Its geography and sectors do not line up directly with this 40-node/HS6 graph. |
| **WTO statistics** | Official merchandise and services statistics, with annual, quarterly and monthly views; detailed downloadable series vary by table. The monthly merchandise tool covers 120+ economies and 200+ partners across broad product categories. | Download/API access is available through WTO data tools; source-specific reuse terms should be checked before redistributing data. | Good for cross-checking higher-level totals and time patterns, not the first HS6 bilateral graph. |

**Recommendation:** begin with the already-held CEPII BACI HS17_V202601 release.
Its documented Etalab 2.0 licence permits reuse with attribution, its HS6
bilateral design matches a product network, its 2017–2024 years support
repeatability, and the project already has the source file and its hash. Do not
download another copy. Use Comtrade only as a separate validation/audit stream
under its own restrictive license, not as a second additive trade book.

### Facts and caveats about BACI flows

- BACI provides one **reconciled** value for a directed exporter-importer-
  product-year. Its value is not a raw exporter report or a separately additive
  importer report. It adjusts import CIF values toward FOB and weights national
  reports by reporter reliability.
- BACI records strictly positive flows. An absent row is not a supplied
  measurement of zero; the prototype emits no edge for an absent row.
- A BACI trade flow is a cross-border sale value. It is **not** exporter
  production, available capacity, buyer total demand, inventory, spare capacity
  or a quantity the exporter could redirect.
- Re-exports may appear under the reporting exporter. BACI does not identify
  where the good was originally produced. Do not treat the exporter node as a
  verified production origin.
- The source uses its own numeric country IDs; the release's country table
  maps these to ISO codes. One 2024 product-year has an active "Other Asia, nes"
  residual without a model node. It remains unmapped and its value is reported,
  not forced into Other East Asia or any country. The table also omits Namibia's
  ISO2; the prototype applies a documented one-code override for BACI code 516
  (Namibia → NA → Southern Africa).
- Countries/territories not in BACI remain absent. A territory's reported flows
  are assigned only where the attached geography has an ISO2 membership; no
  distribution of a sovereign total across a territory is invented.
- If two country codes with the same ISO2 are active in the requested records,
  the data need a reviewed crosswalk rather than automatic summing. The prototype
  rejects multiple active IDs mapping to one ISO2, checks duplicate source rows,
  and records unmapped values explicitly.

### Proposed observed/derived/assumed data schema

Keep the source fact separate from model parameters. The intended tables are:

1. **Observed-source rows**: `source`, `release`, `year`, `hs_revision`,
   `hs6_product_code`, `baci_exporter_id`, `baci_importer_id`,
   `trade_value_thousand_current_usd`, optional `quantity_metric_tonnes`, and
   the source archive hash. These are published, reconciled BACI measures.
2. **Reviewed crosswalk**: `geography_version`, `source_country_id`,
   `iso2`, `node_id` (nullable), mapping basis and any manual exception. This
   preserves unmatched/residual entities as unresolved rather than guessing.
3. **Derived edge rows**: `year`, `hs6_product_code`, `origin_node`,
   `destination_node`, summed `trade_value_thousand_current_usd`,
   contributing country-pair count, source/release hash, and geography version.
   The amount is derived by summation; it is not production capacity.
4. **Separate scenario parameters**: node demand, production, inventory,
   spare capacity, supplier-switching limits, transport delay, and price
   response, each with a value, unit, source or assumption label, and
   uncertainty/range. No field should be silently filled from an export value.

Aggregation rule: map both ends of each unique BACI exporter-importer-product-
year row to nodes, then sum by **directed** origin node, destination node,
product and year. Do not add a country's exports to its partners' mirrored
imports. If both countries map to the same region node, hold the flow out of the
external edge list and record it as internal-to-node trade; the simulator cannot
represent an internal supplier edge. Retain the source-country crosswalk and
counts so every omission is auditable.

## 5. Reproducible ingestion prototype

The initial 2024 smoke test has been extended into a validated eight-year
single-product panel. The existing BACI ZIP is reused; the builder makes no
network requests and does not change the simulator's core network or equations.

HS17 270900 (crude petroleum) was selected because it is a clearly defined,
widely traded energy input with a relevant supply-resilience use case and has
positive source rows in every BACI year from 2017 through 2024. The number of
source rows per year ranges from 1,260 to 1,521. This makes it a useful pipeline
and methods pilot, not a representative sample of all goods or a prediction of
real disruptions.

`src/aggregate_baci_network.py` contains the one-year ingestion primitives;
`src/build_baci_panel.py` builds the panel, reviewed source-country crosswalk,
annual reconciliation, and provenance manifest. The builder:

- Processes a single HS17 code year-by-year in chunks; rejects duplicate rows
and missing or inconsistent source provenance.
- Maps BACI source IDs through release ISO2 metadata and the inspected 40-node
geography. The supplied archive is no longer at its original path, so the
builder reconstructs its inspected membership from the unchanged, hash-locked
38-node workspace base and the documented delta (Mongolia to CASIA; North
Korea and Taiwan become standalone). It refuses to proceed if the base hash
or expected memberships change. The output manifest records both supplied
archive and geography-source hashes.
- Applies one reviewed override for BACI Namibia code 516 (missing ISO2), and
leaves residual code 490 and other unmapped source codes unresolved.
- Sums each unique directed country-pair row once by node pair; keeps reverse
directions separate, excludes same-node regional trade from external edges,
and accounts for unmapped records.
- Verifies per-year row/value reconciliation across inter-node, same-node and
unmapped rows. It independently recalculates each directed edge from source
country-pair rows before writing outputs.
- Writes CSV outputs with provenance hashes, schema/version, units, absent-row
rules, and the explicit statement that trade does not measure production,
capacity or demand.

The generated crosswalk contains 238 BACI source codes. All eight years
reconcile. Their source-row counts are 1,356; 1,452; 1,479; 1,399; 1,515;
1,521; 1,435; and 1,260. Inter-node edge counts range from 526 to 579 by year.
The annual reconciliation CSV reports, for every year, source rows/value,
inter-node rows/edges/value, within-node exclusions, and unmapped rows/value
and codes. The panel contains 4,463 annual directed node-pair rows. Amounts
remain in BACI's thousands of current USD.

Run from the project root to regenerate (the output-exists guard requires
`--overwrite` for intentional replacement):

```sh
.venv/bin/python src/build_baci_panel.py --overwrite
```

Outputs:

- `data/prototype/baci_2017_2024_hs17_270900_40node_flows.csv`
- `data/prototype/baci_40node_country_crosswalk.csv`
- `data/prototype/baci_2017_2024_hs17_270900_40node_annual_reconciliation.csv`
- `data/prototype/baci_2017_2024_hs17_270900_40node_manifest.json`

The one-year CLI remains available when the authoritative ZIP or extracted
simulator directory is available; the eight-year builder uses the recorded,
validated geography reconstruction because the original supplied ZIP is no
longer present at its provided path.

## 6. Model evolution to evaluate (not implemented)

The first meaningful change is not "make export flow equal capacity"; it is to
keep these quantities distinct:

- Observed/reconciled trade \(x_{ijg}\): BACI value (and, for a selected
  product, quantity) from exporter node \(i\) to importer node \(j\).
- Demand \(D_{jg}\), production \(P_{ig}\), inventory \(I_{ig}\), and maximum
  exportable supply \(K_{ig}\): separate quantities, sourced or explicitly
  assumed. \(x_{ijg}\) informs historical dependence but does not identify any
  of these by itself.
- Derived exposure such as import share \(x_{ijg}/\sum_i x_{ijg}\) and supplier
  concentration \(HHI_{jg}=\sum_i s_{ijg}^2\), where
  \(s_{ijg}=x_{ijg}/\sum_i x_{ijg}\). These are computed from the observed
  network, not parameters that create additional trade.

For a product-focused model, a feasible staged allocation could let
\(y_{ij,t}\) be delivered imports and \(z_{ij,t}\) new orders, subject to
\(\sum_j y_{ij,t}\le K_{i,t}\), \(0\le I_{i,t}\le I_i^{max}\), and a switching
constraint limiting how much each buyer changes its baseline supplier shares
per period. A simple inventory balance is
\[
I_{j,t+1}=\min(I_j^{max},\,I_{j,t}+P_{j,t}+\sum_i y_{ij,t}-c_{j,t}),
\quad 0\le c_{j,t}\le D_{j,t}.
\]
This makes inventory a buffer with a conservation equation instead of making
trade itself a capacity estimate. Alternative supplier capacity must bind
across all buyers, otherwise unlimited supplier switching creates supply.

Prioritize in this order: (1) one product and year with a documented observed
trade matrix; (2) externally sourced or clearly scenario-assumed demand and
capacity ranges; (3) limited alternative capacity and supplier switching; (4)
inventory and explicit step duration; (5) price/demand elasticity only after
the simpler allocation is testable. Do not add all features before the
observed network and conservation tests are stable.

## 7. Research questions supported by a staged model

### A. When does supplier diversification reduce disruption losses?

- **Independent variables:** baseline supplier concentration (HHI/effective
  supplier count), shock severity, and assumed spare capacity at alternatives.
- **Dependent variables:** cumulative unmet demand, peak shortage share,
  affected nodes, and time to 90% service recovery.
- **Controls:** same product/year, 40-node mapping, demand totals, total
  baseline imports, shock target/severity/duration, and the same capacity
  assumption when comparing network rewires.
- **Experiments:** disrupt each eligible exporter; compare observed network
  with rewires that preserve node degree/total trade while changing supplier
  concentration; sweep alternate capacity and switching limits; repeat across
  years.
- **Potential confounders:** regional aggregation, re-exports, missing trade
  reports, unmeasured domestic production/inventory, product substitution,
  and correlation between concentration and exporter size.
- **Scientific interest:** test whether diversification helps only when
  alternatives have unused capacity, and identify a threshold where switching
  reallocates rather than creates supply.

### B. Which network structures create the largest cascades?

- **Independent variables:** exporter/importer strength, betweenness or
  alternative-path measures, geographic grouping and shock location.
- **Dependent variables:** cascade size, total shortage area, peak shortage and
  recovery time.
- **Controls:** product/year, total trade scale, node count, shock size,
  demand/capacity profile and switching rule.
- **Experiments:** targeted disruption of high-centrality nodes versus
  degree/strength-matched random nodes; compare observed graph with randomized
  graphs and report across multiple years.
- **Potential confounders:** topology is product-specific; centrality may proxy
  size; the 40-node aggregation suppresses within-region structure; data gaps
  may look like low connectivity.
- **Scientific interest:** distinguish geographic closeness from actual
  structural importance and identify robustly vulnerable nodes across
  alternative mappings/years.

### C. How do inventories and switching speed trade off during recovery?

- **Independent variables:** inventory days of cover, switching limit and
  switching delay, with ranges grounded in published evidence or explicitly
  labeled scenarios.
- **Dependent variables:** initial shortage, cumulative unmet demand, recovery
  time and the secondary shortage imposed on alternative suppliers' customers.
- **Controls:** fixed product/year network, shock, demand, production and
  alternative supplier capacity.
- **Experiments:** factorial inventory × switching grid; compare immediate,
  delayed and no switching; inspect both direct buyers and bystanders.
- **Potential confounders:** inventories may be correlated with supplier
  diversity; product storage/expiry varies; annual trade data do not reveal
  short-run stock levels or shipping lead times.
- **Scientific interest:** test whether faster switching is always beneficial,
  or whether it can deepen a cascade when alternatives lack headroom.

**Recommended primary direction: Question A, with Question C's alternative
capacity constraint as the key mechanism.** It is the closest fit to the
available product-level bilateral data, and it asks a falsifiable structural
question without pretending that historical trade value is production capacity.
Its most informative comparison is not just "many suppliers versus few"; it is
"many suppliers with capacity to respond versus many nominal suppliers already
at their limit." A paper would still need defensible demand/capacity inputs,
sensitivity analysis, and validation before any real-world claims.

## 8. Validation and reproducibility guardrails

- Pin BACI release, input SHA-256, HS revision, year, geography source hash and
  crosswalk version in every derived output.
- Keep synthetic `data.js`, BACI observed/reconciled flows, derived node sums,
  and scenario assumptions in distinct files/tables.
- Compare regional sums back to their contributing country-pair rows and report
  unmatched and same-node flows; never quietly coerce them into zero or a
  neighboring node.
- Treat Comtrade reporter comparisons as related-source diagnostics, not
  independent validation; BACI is built from Comtrade.
- For the future simulation, test conservation, capacity bounds, order bounds,
  deterministic reruns, and hand-computable examples. Validate against
  held-out historical disruptions only with clearly specified outcomes and
  confounders.

## 9. Sources

- CEPII, [BACI dataset page](https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37):
  HS6 bilateral coverage, 202601 release, Etalab 2.0 licence, and BACI
  reconciliation methodology. Recommended reference: Gaulier, G. & Zignago, S.
  (2010), *BACI: International Trade Database at the Product-Level*, CEPII
  Working Paper 2010-23.
- CEPII, [BACI technical documentation](https://www.cepii.fr/DATA_DOWNLOAD/baci/doc/baci_webpage.html):
  file schema, units, positive-flow storage, and country/product metadata.
- UN Statistics Division, [UN Comtrade API documentation](https://comtrade.un.org/en/api-docs)
  and [license agreement](https://comtrade.un.org/en/license-agreement).
- OECD, [Inter-Country Input-Output tables](https://www.oecd.org/en/data/datasets/inter-country-input-output-tables.html).
- WTO, [Global trade statistics](https://www.wto.org/english/res_e/statis_e.htm).
- International Energy Agency, [Oil Security and Emergency Response](https://www.iea.org/about/oil-security-and-emergency-response):
  background for treating crude oil as a relevant supply-disruption pilot, not
  evidence that this trade panel models stockholding or emergency response.
- UN Statistics Division, [M49 standard](https://unstats.un.org/unsd/methodology/m49/overview/).
- Supplied `simulation-updated.zip`, including its `GEOGRAPHY.md`, README,
  JavaScript source/tests, Natural Earth-derived map file, and build tool.

## 10. Completed milestone and exact next milestone

The multi-year, one-product, 40-node panel milestone is complete: the selected
product and rationale, 238-code crosswalk, annual reconciliation, directed-edge
source checks, and reproducibility manifest are recorded above and in the
generated outputs. The original supplied ZIP is not available at its supplied
path, so the crosswalk uses the hash-locked reconstruction described above; do
not silently replace it with the stale 38-node workspace geography.

**Next milestone: define a versioned simulator-input schema and a separate,
explicit calibration plan for node-level demand, production, capacity, and
inventories.** First test whether a published production/consumption source can
support the same product and years on the fixed 40-node geography. Keep those
observations and estimates separate from BACI trade, document units and
uncertainty, and create a small validation fixture before any core-model
integration. Do not equate exports with capacity or present scenario outputs
as predictions.

Completed milestone acceptance checks (satisfied):

1. Publish the reviewed source-country-ID → ISO2 → node crosswalk and list
   every unresolved/residual code; do not silently map it.
2. For every year, reconcile all selected source rows into inter-node,
   same-node or unmapped categories and report counts and trade value for each.
3. Verify that every directed regional edge equals the sum of its unique
   underlying exporter/importer rows, with reverse-direction flows kept
   distinct and internal regional flows excluded from external routes.
4. Save deterministic edge CSV plus manifest containing release/hash,
   geography hash, product, units and schema version; include tests for the
   reconciliation and mapping rules.
5. Keep the observed edge panel separate from all production, demand,
   inventory and capacity assumptions; do not change simulator mechanics in
   this milestone.
