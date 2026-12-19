> **Update, 19 December 2026.** This is the original Phase 3A report. Its open questions about panel access, physical quantities and the 38 or 40 nodes are now settled, and a model has been built. See `README.md` and `simulation/README.md`. The optimizer proposed in the specification is used only as a comparison (`src/oil_benchmark.py`).

# Phase 3A report: model design progress without panel access

## Completed using authorized information

- Inspected the accessible simulator model, geography, tests, and Phase 1/2
  report. The current model is deterministic and conserves its synthetic
  accounting quantities in tests, but its equal demand, invented flows,
  inferred balancing production, uniform spare capacity, and simplified
  switching are assumptions—not observed economics.
- Reviewed the Phase 2 manifest, country crosswalk, and annual reconciliation,
  but **not** the generated BACI edge panel. The manifest describes a
  2017–2024 HS17 270900 value panel in thousands of current USD and a
  reconstructed 40-node geography. The accessible workspace geography file
  contains 38 nodes; its version must not silently replace the 40-node target.
- Evaluated official public-source documentation for JODI-Oil, EIA, OPEC,
  Energy Institute, and IEA sources. No additional dataset was downloaded.
- Created [the model specification](./PHASE3_MODEL_SPEC.md),
  [data requirements](./PHASE3_DATA_REQUIREMENTS.md), and
  [experiment design](./PHASE3_EXPERIMENT_DESIGN.md). They propose a
  constrained monthly physical-flow model, separate empirical inputs from
  assumptions, give a clearly fictional worked example, and define seven
  controlled experiments.
- No simulator core or Phase 1/2 output was changed. No calibration or
  experiment is claimed.

## Pending BACI panel access

The exact directed node-pair values and row-level edge distribution remain
unreviewed. The model must not use them to choose a representative baseline,
rank suppliers, calculate a physical supplier share, or assert observed
network concentration. The generated panel is value-based; no barrel
quantities are claimed.

When access is restored, review the panel against its manifest and crosswalk,
then verify the physical quantity field in the source before deciding whether
to construct a quantity-based panel. Confirm annual coverage, node assignments,
same-node treatment, unresolved codes, and the geography hash/version. Until
then, the specifications are design documents, not a data-linked model.

## Decisions requiring later review

1. Whether raw BACI quantity `q` is complete and suitable for physical crude
   shipment estimates; the generated panel documents monetary `v`.
2. Which annual network(s) have adequate edge and country coverage; do not
   choose a single year based on unseen edges.
3. How to handle absent country-pair rows in the alternative-supplier set.
   An absent row is not a measured zero or proof that a future supplier lane
   cannot exist.
4. Whether the reconstructed 40-node crosswalk should remain the target. The
   accessible simulator file describes 38 nodes; reconcile versions before
   joining any future data.
5. Which JODI/EIA/OPEC/IEA production, demand, stock, and capacity series have
   sufficient coverage and compatible definitions across the 40 nodes.
6. Whether to use a one-step monthly shipment delay, uniform allocation
   weights, fixed demand, and assumed switching/spare-capacity ranges. These
   must be sensitivity-tested, not described as empirical estimates.

## Recommended architecture

Use a separate data-preparation layer, a transparent physical-balance
simulation engine, and a scenario/experiment layer. Keep annual BACI
observations and source hashes immutable; keep physical quantity, production,
demand, inventory, capacity, and shock assumptions in distinct versioned
tables. The engine should solve a capacity-constrained allocation each month,
enforce inventory mass balance, and produce CSV results. Integrate with the
map only after the model passes no-shock balance and sensitivity tests.

## Exact next milestone

After authorized panel access is restored, conduct a **schema and coverage
review**: verify each year's node edges and geography provenance, inspect BACI
physical quantity completeness, and decide whether the first model can use
physical flows. In parallel, obtain only the proposed eight-country,
2017–2024 JODI crude-oil sample and test units, coverage flags, licensing, and
mass-balance reconciliation. Do not implement or calibrate the core model
until those gates are passed.
