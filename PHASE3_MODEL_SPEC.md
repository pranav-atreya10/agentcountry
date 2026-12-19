# Phase 3A: proposed crude-oil disruption model

**Status:** design proposal only. No simulator code was changed, and this
specification is not calibrated or validated against real disruptions.

## 1. Purpose and design rules

The model should answer conditional questions such as: *Given these observed
trade links and these explicitly stated production, demand, storage, and
switching assumptions, how do supply shortfalls propagate?* It must not be
presented as a forecast of real-world shortages.

Keep the existing 40-node geography as the intended analytical geography, but
pin its version before implementation. The accessible workspace
`simulation/js/geography.js` currently has 38 nodes (17 standalone countries,
21 regions); the Phase 2 manifest describes a reconstructed 40-node mapping
(19 country nodes, 21 regions). Do not silently substitute the 38-node source
for the 40-node crosswalk.

Core rules:

1. A recorded BACI value is trade, not production capacity, domestic demand,
   inventories, or spare supply.
2. Keep every observed field separate from derived measurements and scenario
   assumptions.
3. Use a single physical unit and time step in the dynamic solver. Until
   physical bilateral quantities and compatible production/demand data are
   reviewed, do not report simulated shortages in barrels or tonnes.
4. Enforce mass balance and finite supplier capacity at every step.
5. Treat switching as a constrained, gradual counterfactual, not a free
   instantaneous search for unlimited suppliers.

## 2. Directed network from trade observations

For country or territory `c`, let `g(c)` be its reviewed node assignment. For
country pair `a,b` in year `y`, BACI reports an exporter `a`, importer `b`,
product, value `v`, and (in the source schema) a quantity field. The generated
Phase 2 panel and its manifest specify `v` in thousands of current USD.

For a directed inter-node edge from node `i` to node `j`, derive:

```text
V[i,j,y] = sum(v[a,b,y] for unique BACI rows where
               g(a)=i, g(b)=j, i != j)
Q[i,j,y] = sum(q[a,b,y] for those same rows)
```

`Q` is usable only after the raw quantity field, units, and completeness have
been checked. For any compatible country-level physical source `Z[c]`, derive
a node total as `Z[i] = sum(Z[c] for countries c where g(c)=i)`; apply the same
reviewed mapping to production, demand, inventory, and capacity. Do not add a
country observation twice or spread a national total across a territory.

Apply the following rules:

- `i -> j` means exports from `i` to importer `j`; the reverse direction is
  separate. A reconciled BACI row is counted once. Do not add a mirrored
  importer report.
- A pair whose exporter and importer map to the same region contributes to
  within-node trade accounting, not an external network edge. The aggregate
  model cannot resolve shortages or substitution inside that region.
- A missing BACI row is not a measured zero. Keep a separate distinction
  between a positive observed edge, a row absent in the release, and an
  unresolved source code. For a conservative first run, permit switching only
  over positive eligible edges in that year's reviewed network. New lanes
  belong in a separately labelled counterfactual.
- The accessible crosswalk leaves residuals unresolved, including BACI code
  490 (“Other Asia, nes”) and ISO2 `IO` (British Indian Ocean Territory), and
  contains a reviewed Namibia ISO2 override. Preserve those decisions unless
  a documented review changes them.

For any country-level physical table, aggregate additive measures with the same
reviewed membership function:

```text
production[i,t] = sum(production[c,t] for member countries c of i)
demand[i,t]     = sum(demand[c,t] for member countries c of i)
stocks[i,t]     = sum(stocks[c,t] for member countries c of i)
capacity[i,t]   = sum(capacity[c,t] for member countries c of i)
Q[i,j,y]        = sum(q[a,b,y] for g(a)=i, g(b)=j, i != j)
```

Only sum quantities with the same definition, unit, period, and coverage.
Exclude country-level flows whose ends map to the same node from node-level
imports and exports. They are internal transfers: they cancel at the regional
boundary, not an external supply edge. Record them separately if useful, but
do not add them to regional imports or exports a second time.

Aggregation loses the identity of the producing and consuming member country,
internal regional routes and bottlenecks, subregional stock differences,
country-level supplier choice, and the location of a disruption within a
region. A regional node may therefore appear supplied when one member is
short and another has surplus. A region-wide shock is a scenario applied to
the aggregate, not a measured simultaneous outage in all members.

The annual reconciliation and manifest describe eight separate networks for
2017–2024. The recommended research design is to keep each year as its own
baseline and compare scenario results across years. Do not sum the years into
one fictitious network or call repeated annual observations independent
replicates. Do not choose a single representative year until edge coverage,
product quantity availability, and geography version can be reviewed. A
single-year teaching example must be labelled and sensitivity-checked against
other years.

The simulator proposal uses monthly steps, but BACI links are annual. If
physical `Q[i,j,y]` is eventually validated, dividing it by 12 gives a
**uniform-month average assumption**, not observed monthly bilateral trade.
Use monthly JODI production/demand/stock series where coverage permits, but do
not pretend they reveal which bilateral lane changed in a month. This
assumption smooths seasonal peaks, makes every lane appear active in every
month, and can move a disruption's apparent shortage onset or recovery.

An annual-step model instead uses annual production, demand, stock changes,
and trade quantities and measures annual unmet supply. It aligns naturally
with BACI's time resolution, but cannot resolve a one-month disruption,
within-year inventory drawdown, monthly supplier switching, or shipment delay;
an event shorter than a year is diluted into an annual total. Compare the
monthly model's annual-summed outcomes with annual-step outcomes under the
same yearly shock and resource totals. Treat differences as temporal
aggregation sensitivity, not new observed data.

**Important unit boundary:** `V[i,j,y]` is monetary value. It may be used for
descriptive topology or concentration statistics, with price-composition
caveats. It must not be inserted as a physical shipment in the supply solver.
The source documentation lists quantity in metric tonnes, but the generated
node panel is documented as value-based. Before using physical bilateral
shipments, inspect the raw BACI quantity field and coverage, product definition,
and aggregation output in an authorized review. Do not convert trade dollars
to barrels using a guessed price.

## 3. Variables and units

Use node `i,j`, month `t`, and (for repeated historical baselines) year `y`.
Physical volumes should be one consistent unit such as thousand barrels (kbbl)
per month; production and demand may then be kbbl/month. Convert data only
with documented unit conversions.

| Symbol | Meaning | Status/source |
|---|---|---|
| `V[i,j,y]` | Summed directed BACI trade value | Observed/derived; thousand current USD |
| `Q[i,j,y]` | Summed directed physical crude quantity | Not present in the generated panel; requires source-field review |
| `D[i,t]` | Crude demand/use at node `i` | Additional observed estimate; define as refinery crude intake plus documented direct crude use, not finished-product demand |
| `P0[i,t]` | Baseline crude production | Additional observed estimate |
| `p[i,t]` | Actual production chosen by the allocator | Decision variable, bounded by `K` and the disruption |
| `K[i,t]` | Maximum effective production available in the step | Published estimate if defensible; otherwise scenario assumption |
| `I[i,t]` | Crude inventory at start of step | Additional reported data; unavailable observations stay unknown |
| `Imax[i]` | Storage limit | Separate observed/estimated parameter; do not infer from stocks |
| `Imin[i]` | Protected inventory floor, if justified | Published/assumed policy constraint; default zero |
| `z[i,t]` | Fraction of production capability disrupted, from 0 to 1 | Scenario input or independently sourced event estimate |
| `x[i,j,t]` | Physical shipment from `i` to `j` during step `t` | Model decision |
| `A[i,t]` | Arrivals from shipments dispatched in prior steps | Derived from `x` and `tau` |
| `tau[i,j]` | Shipment delay in steps | Assumption until lane-specific data exist |
| `kappa[j]` | Hard maximum reallocation per step, as a share of baseline imports | Assumption initially; range tested |
| `o[i,j,t]` | Planned import order from eligible supplier `i` to buyer `j` | Model decision; separate from delivered shipment |
| `M0[j,y]` | Baseline physical imports ordered by buyer `j` per model step | Derived from physical trade quantities only after review and unit normalization |
| `Gmax[j]` | Maximum additional import order allowed in expansion mode | Explicit scenario assumption or independently supported estimate |
| `gamma[j]` | Maximum import-order expansion per step as a share of demand | Assumption initially; range tested |
| `spill[i,t]` | Forced surplus not consumed, exported, or stored | Diagnostic slack; must be minimized and reported |
| `H`, `beta` | Optimization look-ahead horizon and discount factor | Scenario settings; foresight sensitivity |
| `Emax[i,t]` | Separate maximum export ceiling, if known | Additional observed estimate or explicit assumption; never inferred from BACI flow |
| `u[i,t]` | Unmet demand at node `i` | Model result |
| `c[i,t]` | Demand served/consumed at node `i` | Model result |
| `w[i]` | Shortage priority weight | Assumption; use equal weights initially and test alternatives |
| `L[i,j]` | Maximum lane flow, if represented | Not observed by BACI; omit or scenario-test rather than equate to past flow |

Production, consumption, capacity, inventories, and trade quantities must have
their own source, release, unit, time basis, geographic mapping, and
uncertainty. A value from one category must never silently fill another.

## 4. Proposed monthly dynamics

### 4.1 Production and disruption

Separate normal production from capability. Let `P0[i,t]` be normal output and
`K[i,t] >= P0[i,t]` be estimated effective capacity. Let `r[i,t]` be
additional output above normal:

```text
P[i,t] = P0[i,t] * (1 - z[i,t]) + r[i,t]
0 <= r[i,t] <= max(0, K[i,t] - P0[i,t]) * (1 - z[i,t])
```

This allows measured or assumed spare capacity to be used, but the shock also
reduces the affected capability. If capacity data are absent, set `r=0` in the
base case; test spare capacity only as an explicit scenario. A production
shock changes production, not demand or every trade lane automatically.
Transport/export-route disruptions are a different event type and require
separate lane assumptions.

For severity `s`, start month `t0`, full-disruption duration `d`, and recovery
length `R`, a transparent scenario curve is:

```text
z[i,t] = 0                                      before t0
z[i,t] = s                                      t0 <= t < t0+d
z[i,t] = s * max(0, 1 - (t-(t0+d)+1)/R)        t >= t0+d, R > 0
z[i,t] = 0                                      after t0+d, R = 0
```

This linear repair is an assumption, not a fitted law. Test step recovery,
linear recovery, and a slower tail if historical observations can support
them. For a region-wide node, applying one fraction to the node total hides
which member country is disrupted; report this as an aggregation limitation.

### 4.2 Deliveries, inventories, and demand

Arrivals are lagged shipments:

```text
A[i,t] = sum(x[k,i,t-tau[k,i]] for eligible suppliers k)
```

For the first monthly prototype, use one common one-step lag only as a declared
assumption and compare it with zero- and two-step cases. Seed the initial
pipeline with a warm-up period or a balanced baseline; do not create an
artificial first-month shortage.

Demand is initially fixed and inelastic:

```text
D[i,t] = D0[i,t]
0 <= c[i,t] <= D[i,t]
u[i,t] = D[i,t] - c[i,t]
```

Do not call unmet demand “demand destruction.” An optional later price-response
extension could use `D[i,t] = D0[i,t] * (price[i,t]/price0[i])^(-epsilon[i])`,
but it requires price observations, an elasticity source, a price-clearing
mechanism, and sensitivity analysis; it is not part of the initial model.

Inventory balance is:

```text
p[i,t] + I[i,t] + A[i,t]
    = c[i,t] + sum(x[i,j,t] for j) + I[i,t+1] + spill[i,t]
0 <= I[i,t+1] <= Imax[i]
spill[i,t] >= 0
```

This equation prevents crude from being simultaneously consumed, exported,
and stored. If inventories or storage limits are unknown, run a separate
zero-stock case and labelled stock sensitivity scenarios; do not interpret the
zero case as evidence countries have no stocks. `spill` is an explicit
diagnostic for forced excess (for example, in-transit oil arriving when storage
is full); minimize it after unmet demand, report it, and reject runs where it
is material rather than silently discarding crude.

### 4.3 Supplier selection, constraints, and allocation

#### Historical relationship versus available supply

Define separate supplier sets for buyer `j` and baseline year `y`:

- **Conservative set `E_C(j,y)`:** inter-node supplier links with a positive,
  reviewed physical BACI quantity in year `y`.
- **Expanded-history set `E_H(j,y)`:** `E_C` plus suppliers with a positive
  reviewed physical quantity in one of the preceding three years. Use only
  prior years, so the scenario does not use future information. For the first
  years with insufficient history, record the shorter lookback.
- **New-link counterfactual `E_N`:** explicitly chosen additional links with
  named assumed lane availability and limits. These are hypothetical edges,
  not observed relationships.

A positive historical flow demonstrates a past trade relationship only. It
does not prove current production, spare capacity, a contract, or the ability
to raise exports. Conversely, an absent row does not prove that a relationship
is impossible; it merely does not qualify under the conservative observed-edge
rule. Compare the conservative and expanded-history sets, and keep new-link
experiments separate.

#### Order modes and constraints

Let `o[i,j,t] >= 0` be buyer `j`'s planned import order from eligible supplier
`i`, and `x[i,j,t]` the shipment. Set `o=x=0` when a lane is ineligible;
require `x[i,j,t] <= o[i,j,t]`; apply `x[i,j,t] <= L[i,j]` only when a
separately supported lane capacity or an explicit scenario cap exists. BACI's
historical quantity is not lane capacity.

****Fixed-import mode** is one experimental configuration:

```text
sum_i o[i,j,t] = M0[j]
d[i,j,t] >=  o[i,j,t] - o[i,j,t-1]
d[i,j,t] >=  o[i,j,t-1] - o[i,j,t]
d[i,j,t] >= 0
0.5 * sum_i d[i,j,t] <= kappa[j] * M0[j]
```

`M0[j]` is the baseline physical import order per step. At the first step,
`o[i,j,0]` is initialized to that year's observed physical lane quantities.
The first constraint fixes total imports while allowing a bounded shift
between eligible suppliers. The half absolute-change sum counts an order
transfer once, because one lane's order decrease matches another lane's
increase. The linear program minimizes `sum(d)` in its tie-break objective, so
the auxiliary variables equal the absolute changes. `kappa` is a scenario
parameter, not a fitted coefficient.

**Import-expansion mode** is a distinct alternative for a disruption that
reduces domestic production or raises import need:

```text
m[j,t] = sum_i o[i,j,t]
0 <= m[j,t] <= M0[j] + Gmax[j]
m[j,t] - m[j,t-1] <= gamma[j] * D[j,t]
increase[i,j,t] >= o[i,j,t] - o[i,j,t-1]
increase[i,j,t] >= 0
sum_i increase[i,j,t] <= kappa[j] * M0[j] + gamma[j] * D[j,t]
```

At `t=0`, use `m[j,0]=M0[j]`. `Gmax` caps the total additional imports;
`gamma` caps how quickly total imports may rise. The last three constraints
bound lane order increases, preventing an instantaneous jump to an arbitrary
order book. As in fixed mode, minimize `sum(increase)` in the tie-break
objective so these auxiliaries equal positive order changes. Values for
`Gmax`, `gamma`, and `kappa` require data or sensitivity ranges; they are not
derived from BACI. Both modes use the same supplier eligibility sets and
shared seller limits.

#### Shared-capacity allocation and objective

Optimize all buyers and suppliers together over a finite horizon `H`. At each
month, re-solve and implement only the first month's production, order,
shipment, and inventory decisions (a receding-horizon linear program). The
scenario's disruption path is supplied over `H`; this assumes the allocator
knows that path, so compare `H=1` with longer horizons and describe longer
horizons as planning foresight, not buyer knowledge.

For every seller `i` and month `t`, impose:

```text
0 <= p[i,t] <= K[i,t] * (1 - z[i,t])
X[i,t] = sum_j x[i,j,t]
X[i,t] <= p[i,t] + I[i,t] + A[i,t] - Imin[i]
P[i,t] + I[i,t] + A[i,t]
    = c[i,t] + X[i,t] + I[i,t+1] + spill[i,t]
```

Also impose `0 <= c[i,t] <= D[i,t]`, `u[i,t] = D[i,t]-c[i,t] >= 0`,
`Imin[i] <= I[i,t+1] <= Imax[i]`, order eligibility, order-increase
constraints, and any supported lane limits. The export bound is shared by all
buyers: each buyer's shipment is one term in the same `X[i,t]`. It is also
bounded by the seller's resource balance. Thus ten buyers cannot each claim
the same ten units of spare capacity. If an effective export ceiling is
known, add `X[i,t] <= Emax[i,t]`; do not derive it from a past BACI flow.
`spill` is an explicit diagnostic for forced excess after storage is full; it
must be minimized and reported, not silently discarded.

Use unmet-demand slack to keep the allocation problem feasible when supply is
insufficient. Initial stocks and in-transit shipments must form a valid
initial state (`Imin <= I[0] <= Imax`). If a forced arrival overflows storage,
`spill` keeps the accounting feasible; report it and do not hide it as
consumption. With a valid initial state, a feasible fallback is `p=x=c=0`,
`u=D`, `I[t+1]=Imin`, and spill any forced excess. Thus unmet demand is a
slack, not an impossible supply requirement. Linearize absolute values and
positive parts with nonnegative auxiliary variables. All capacity limits are
shared constraints inside one optimization problem, not separate per-buyer
calculations.

Use a lexicographic objective over the horizon:

1. Minimize discounted weighted unmet demand,
   `sum_h beta^h * sum_i w[i] * u[i,t+h]`.
2. Among solutions with the same minimum unmet demand, minimize `spill`.
3. Then minimize order changes from the baseline and production changes from
   normal output. Add transport costs only if lane-specific cost data are
   available.

The first objective gives a transparent shortage metric; `w[i]=1` is the
equal-priority base case. Weights express a value judgement and require
sensitivity tests. The second objective avoids unexplained disposal; the
third prevents arbitrary supplier changes and unnecessary production
variation. This allocator is a coordinated
benchmark, not a literal model of decentralized oil markets; prices,
contracts, policy, and private information are not represented.

### 4.4 Outcomes and recovery

Report physical shortfall, not just colored map labels:

```text
shortage_share[i,t] = u[i,t] / D[i,t]       (when D[i,t] > 0)
aggregate_share[t] = sum(u[i,t]) / sum(D[i,t])
cumulative_unmet = sum_t sum_i u[i,t]       (unit: volume over the run)
```

Also report maximum monthly shortfall, affected-node counts at an explicitly
chosen threshold, and the time after the disruption ends until service stays
above (for example) 95% for three consecutive months. State the threshold and
duration. Do not use the current simulator's “recovery versus worst shortage”
chart statistic as time-to-recovery.

## 5. Fictional worked example

All numbers below are invented solely to explain the equations. They are not
BACI values, country data, or model calibration. The period is one month; omit
stocks and transit lags in this static allocation example.

| Node | Normal production | Demand | Maximum production | Baseline exports |
|---|---:|---:|---:|---:|
| A | 80 | 10 | 80 | 70 |
| B | 40 | 10 | 50 | 30 |
| C | 0 | 70 | 0 | 0 |
| D | 0 | 30 | 0 | 0 |

Baseline routes are A->C 50, A->D 20, B->C 20, and B->D 10. Total
production and demand are both 120, so baseline flow balances. B has 10 units
of spare production capacity, all fictional.

Now impose a 50% production disruption at A. It can produce 40; after serving
its own demand of 10, it has at most 30 for export. If it shares that export
loss proportionally across its former orders, it sends 21.43 to C and 8.57 to
D. Let `eta=0.25`, let `kappa` be large enough not to bind in this example,
and assume the global allocator respects B's 10-unit spare limit:

- C moves `eta * (50 - 21.43) = 7.14` to B.
- D moves `eta * (20 - 8.57) = 2.86` to B.
- B produces 50, uses 10 at home, and exports 27.14 to C and 12.86 to D.
- C receives 48.57 and is short 21.43; D receives 21.43 and is short 8.57.
- Total unmet demand is 30. With no switching and no spare output, total
  shortage would be 40 in this same invented setup.

These are arithmetic illustrations of constrained substitution, not an
empirical estimate. They assume B can raise production, both B routes can
carry the reallocated volumes, and buyers can coordinate; each assumption
would need a parameter or a sensitivity case in a real run.

## 6. Decisions explicitly pending panel and geography review

1. Inspect individual edge rows and verify their aggregation, units, annual
   coverage, and hashes against the manifest; do not rank suppliers or
   calculate edge concentration before then.
2. Verify raw BACI `q` quantity coverage and product meaning. The generated
   edge panel is value-based; physical simulation is blocked until a
   quantity-based network or a different physical-flow source is validated.
3. Use separate year-specific networks as the design, but choose usable years
   only after reviewing edge and quantity coverage.
4. Finalize conservative/expanded historical supplier sets from reviewed
   positive physical edges. Missing rows remain unknown, not proved-zero
   routes and not automatic new routes.
5. Recheck within-node treatment, unresolved BACI codes, and the Namibia
   override against the authorized crosswalk. Do not assign residual code 490
   or ISO2 `IO` by guesswork.
6. Resolve which geography version is authoritative. The current workspace
   JavaScript has 38 nodes; the Phase 2 manifest refers to a reconstructed
   40-node mapping. The intended source-of-truth ZIP is not available for
   direct reinspection in this phase.
7. Decide whether fixed-import or import-expansion mode is appropriate for
   each experiment; choose `Gmax` and `gamma` from sources or sensitivity
   ranges, never from observed exports alone.
8. Select monthly uniform-flow versus annual-step modeling only after
   acknowledging temporal aggregation effects.

## 7. Model checks before implementation

- Baseline with no shock reproduces the chosen observed baseline without
  unexplained shortages; otherwise report the reconciliation residual rather
  than forcing a balancing production value.
- For every month and node, verify the inventory mass-balance equation within
  a documented numerical tolerance.
- Verify `0 <= c <= D`, `u = D-c`, production and lane capacities, inventory
  bounds, and that shipments arrive only after their declared delay.
- Test both fixed-import and import-expansion modes; verify order caps and
  aggregate seller limits with several buyers competing for the same supplier.
- Test conservative, expanded-history, and explicitly hypothetical new-link
  eligibility sets as separate runs.
- Compare monthly uniform-flow and annual-step results after aligning units
  and annual totals.
- Compare no-switch, bounded-switch, and unlimited-switch *diagnostic* cases;
  never use the unlimited case as the headline result.
- Test equal versus unequal shortage weights, alternative shock/recovery
  profiles, and plausible ranges for every assumed parameter.

## 8. Scientific validity and guardrails

The model can demonstrate how specified network structure and explicit
capacity, stock, delay, and switching assumptions interact in conditional
scenarios. It cannot predict actual prices, political responses, future
bilateral trade, or the probability and duration of a future shock. Nor can
the 40-node aggregation say which member country within a region fails first.

Possible historical validation is a retrospective, out-of-sample comparison:
choose an event with independently documented production outage and dates,
initialize the model with only information available before that event, and
compare simulated production, shipments, inventories, and crude shortfalls
with observed series. Hold out events or years for evaluation. An EIA outage
estimate can be a comparison series for the population and product scope it
covers, not a universal ground truth. Confounders include price changes,
sanctions, policy decisions, strategic releases, refinery outages, transport
constraints, reporting revisions, and changes in demand.

To keep arbitrary parameters from determining the conclusion:

- Publish plausible low/base/high ranges and data provenance for each
  parameter; mark scenario-only values as assumptions.
- Run paired parameter grids for switching, spare production, inventory,
  shipment delay, recovery curve, and allocation weights.
- Report whether the direction or rank of a result reverses across plausible
  values and across annual network baselines.
- Keep no-switch and bounded-switch results. Do not headline an
  unlimited-substitution case.
- Use one global capacity-constrained allocation, finite supplies, explicit
  unit accounting, and conservation tests. Prevent same-step circular
  re-export by the shipment-delay rule.
- Define shortage thresholds and recovery criteria before viewing results.
  Show physical shortage time series and tables beside any map animation.

A striking cascade is not evidence of scientific importance by itself. A
cascade that appears only with unlimited switching, invented capacity,
unjustified zero-filled missing edges, an unbalanced baseline, or an arbitrary
threshold should be reported as a model artifact, not a finding.

## Sources

- Existing model implementation and tests: `simulation/js/model.js`,
  `simulation/tests/model.test.js`.
- Existing geography and tests: `simulation/js/geography.js`,
  `simulation/tests/geography.test.js`.
- Phase 1/2 report: `docs/phase1-baseline-and-phase2-data-plan.md`.
- CEPII BACI documentation: https://www.cepii.fr/DATA_DOWNLOAD/baci/doc/baci_webpage.html
- JODI Oil database definitions: https://www.jodidata.org/oil/support/user-guide/data-available-in-the-jodi-oil-world-database.aspx
