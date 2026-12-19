# Phase 3B: controlled experiment design

**Status:** proposals only. No experiment was run and no result is claimed.
The Phase 2 edge panel was not inspected; the experiments depending on its
individual edges are explicitly conditional on later review.

## Common protocol

- Use the same reviewed 40-node geography version, product definition, time
  period, physical unit, and starting inventory across paired runs.
- Use one annual network at a time. Repeat each experiment across every usable
  year in 2017–2024 rather than treating a pooled multiyear graph as observed.
- A run is admissible only after physical shipment quantities, production,
  and demand are in compatible units and the no-shock baseline passes node
  mass balance or reports its reconciliation residual.
- Keep target, severity, duration, recovery curve, switching, spare capacity,
  inventory, and delivery-lag settings fixed except for the named independent
  variable.
- Use a single optimization for all buyers and suppliers in a run. Verify
  supplier-wide production/export limits and order-change caps before comparing
  outputs.
- Compare cumulative unmet demand, maximum monthly unmet-demand share,
  affected nodes under a predeclared threshold, and sustained time to recovery.
  Report results by node as well as network total.
- All numeric parameter levels below are **design values**, not measured
  estimates. Pilot with deterministic runs; repeat over annual networks and
  parameter ranges before interpreting patterns.

## Experiments

### 1. Large versus small production-supplier disruption

- **Independent variable:** disrupted node's share/rank of observed crude
  production; compare selected high-, middle-, and low-production nodes.
- **Dependent variables:** cumulative unmet volume, peak shortage share,
  affected-node count, and recovery time.
- **Controls:** same severity (for example 30%), duration (3 months), repair
  curve, starting year/network, spare capacity, stocks, switching, and
  allocation weights.
- **Measurable outcome:** difference and ratio in each outcome across
  production-size classes, repeated by baseline year.
- **Panel dependency:** BACI edge weights alone cannot identify “large
  producer”. This classification requires independent production data.

### 2. Concentrated versus diversified supplier network

- **Independent variable:** importer supplier concentration, measured by
  `HHI[j] = sum_i share[i,j]^2`, using physical import shares where available.
- **Dependent variables:** buyer-specific and total unmet volume, worst-case
  disruption loss, and recovery time.
- **Controls:** total imports, supplier production and capacity, domestic
  demand, inventory, shock target/severity/duration, and switching rate.
- **Method:** compare observed networks with counterfactual rewires that
  preserve importer totals and supplier export totals while changing
  concentration. Any rewiring algorithm and new-edge assumptions must be
  published. Do not silently create “backup” suppliers.
- **Measurable outcome:** slope of loss metrics against HHI and whether it is
  robust to network year and source-coverage limits.
- **Panel dependency:** exact edge values, active supplier sets, and physical
  shares must be inspected. Dollar-value HHI is a separate price-sensitive
  descriptive statistic, not a physical sourcing share.

### 3. Low versus high supplier-switching flexibility

- **Independent variable:** per-step order-reallocation cap `kappa`, for
  example 0, 0.10, 0.25, and 0.50 of baseline physical imports.
- **Dependent variables:** total and node-level unmet demand, peak shortfall,
  and recovery time.
- **Controls:** network and year, shock, production capacities, lane set,
  inventory, lag, and allocation objective.
- **Measurable outcome:** marginal reduction (or increase) in shortage per
  increase in switching flexibility; identify whether supplier capacity or
  switching friction is binding.
- **Caution:** these levels are illustrative. Coordinated allocation may
  overstate real substitution; include no-switch and bounded-switch cases.

### 4. No spare capacity versus explicit spare-capacity ranges

- **Independent variable:** effective production headroom `(K-P0)/P0`, for
  example 0, 0.05, 0.10, and 0.20 as scenario-only settings where capacity is
  unknown.
- **Dependent variables:** shortage, alternative supplier utilization, and
  recovery time.
- **Controls:** production baseline, demand, network/year, shock and switching.
- **Measurable outcome:** threshold at which added headroom changes the
  shortage trajectory or ceases to help because the disrupted node or route is
  binding.
- **Panel dependency:** trade does not establish headroom. Replace assumed
  values with a source only after its capacity definition and country coverage
  are reviewed.

### 5. Short-lived versus prolonged disruption

- **Independent variable:** full-severity duration, for example 1, 3, 6, and
  12 months.
- **Dependent variables:** cumulative unmet volume, maximum monthly shortage,
  inventory depletion, and time to sustained recovery.
- **Controls:** node, severity, network year, repair time after event,
  production capacity, switching, inventory level, and allocation rule.
- **Measurable outcome:** nonlinear change in cumulative shortage as duration
  crosses the time required to use stocks or spare capacity.
- **Caution:** duration levels are experimental settings unless an event
  history provides observed start/end dates.

### 6. No buffer versus inventory buffer

- **Independent variable:** initial crude stock expressed in days of the
  node's baseline crude use, with 0, 30, and 90 days as **illustrative
  assumptions**, not claims about actual countries.
- **Dependent variables:** first month of unmet demand, cumulative shortage,
  stock depletion, and recovery time.
- **Controls:** event, production, demand, supplier network, replenishment,
  switching, and lag.
- **Measurable outcome:** how much inventory delays shortages and whether
  stock replenishment prolongs or shortens recovery.
- **Panel dependency:** BACI contains no inventory measure. Use crude-only
  inventory observations if available; do not substitute the IEA 90-day
  obligation for observed stocks.

### 7. Annual network stability (optional, after panel review)

- **Independent variable:** network year, 2017 through 2024, or a declared
  earlier-versus-later grouping.
- **Dependent variables:** HHI, degree, weighted betweenness or other
  predeclared network statistics, and paired shock losses.
- **Controls:** same shock definition, node production/demand scale, unit,
  inventory, and parameter settings.
- **Measurable outcome:** whether the same shock has different modeled
  consequences under observed annual structures.
- **Panel dependency:** all year-specific edge coverage and value/quantity
  semantics require inspection. Do not infer a trend from a handful of
  missing-row-sensitive summaries.

### 8. Fixed imports versus bounded import expansion

- **Independent variable:** order mode: fixed baseline imports (`sum orders =
  baseline imports`) versus expansion with declared per-node `Gmax` and
  per-step ramp `gamma`.
- **Dependent variables:** unmet demand, additional imports requested and
  delivered, alternative supplier utilization, inventory depletion, and
  recovery time.
- **Controls:** same production shock, demand, supplier eligibility, network
  year, capacity, inventory, switching friction, and allocation objective.
- **Measurable outcome:** how much import expansion changes shortages before
  supplier production/export capacity binds.
- **Panel/source dependency:** `Gmax` and `gamma` are not in BACI. The
  expansion result is only a scenario until a defensible estimate is sourced.
  Orders and actual shipments must remain distinct.

### 9. Conservative versus expanded historical supplier eligibility

- **Independent variable:** eligibility rule: (a) positive physical edge in
  the current baseline year; (b) current-year edges plus positive edges from
  up to three prior years; (c) separately reported hypothetical new links.
- **Dependent variables:** unmet demand, unmet demand by buyer, supplier
  utilization, number of active alternative sources, and recovery time.
- **Controls:** supplier production/export capacity, shock, switching cap,
  order mode, demand, inventory, and baseline year.
- **Measurable outcome:** whether shortage rankings and totals are robust to
  the conservative-versus-expanded candidate set.
- **Interpretation:** prior trade is evidence of a past relationship, not
  present spare supply. An absent edge is unknown, not impossible. The new-link
  case is hypothetical and must not be mixed into observed-network results.
- **Panel dependency:** cannot construct either observed set until physical
  edges and years are reviewed.

### 10. Monthly uniform-flow versus annual-step timing

- **Independent variable:** time resolution: monthly dynamics with annual
  physical flows divided uniformly by 12, versus annual-step dynamics using
  annual quantities and annual shocks.
- **Dependent variables:** annual-summed unmet volume, peak shortage at each
  model's native resolution, storage drawdown, and recovery duration.
- **Controls:** same annual total shipments, production, demand, event volume,
  initial stocks, supplier eligibility, and capacity assumptions.
- **Measurable outcome:** divergence in annual loss, peak shortage, and
  recovery caused by time aggregation. Monthly output must not be described as
  observed monthly bilateral trade.
- **Limitation:** annual-step runs cannot represent short-lived disruptions,
  monthly order changes, or within-year stock drawdown. BACI does not supply
  monthly lane flows.

## Analysis and reporting

For the first pass, show paired tables and time-series lines for each scenario,
not just a map animation. Report parameter settings, year/network hash,
geography version, source version, model version, and random seed if any
stochastic extension is ever added. Use a small grid over assumed values;
then use a global sensitivity method only after the model and parameter
distributions are justified. Report uncertainty ranges and rank reversals,
not only the “most dramatic” setting.

Do not claim these experiments establish that diversification, inventories,
or spare capacity cause resilience in the real world. They estimate
conditional model outcomes under controlled assumptions.
