# Crude-oil cascade simulator

An interactive map of how a loss of crude-oil production in one place can leave other places short, as buyers compete for what is left.

**Question:** when does switching suppliers reduce shortages, and when does it pass them on to somebody else?

**Status: a working prototype, not a validated model.** Trade and production come from real data. How countries react is assumed. The main experiments and the test against a real event have not been run, so there are no findings yet.

**Version 4 is a draft waiting for approval.** The page still opens with version 3's rules. Version 4 adds a new rule for choosing sellers, three places to put spare capacity and four versions of the trade quantities, under "Model assumptions". See `CHANGELOG.md`, `docs/model-v4.md` and `docs/D1_D8_COMPLETION_REPORT.md`.

## Run it
Download the repository and double-click `simulation/index.html`. No install is needed.

Choose a year (2017 to 2024) or the older synthetic network, pick a place to disrupt, and press **Start**. Click any place to see its suppliers and how far its data can be trusted.

## What is data and what is assumed

| | Source |
|---|---|
| Trade between places | CEPII BACI, HS17 270900, in tonnes |
| Production | U.S. EIA, crude oil including lease condensate |
| Crude use | Worked out: production + imports − exports |
| Data-quality grades, reported stocks | JODI-Oil |
| Spare capacity, switching speed, rationing, usable stocks, route limits, repair time | **Assumed.** Adjustable or listed in `simulation/js/oil-network.js` |

Known data problems:
- Some BACI quantities are impossible. They are replaced by a fixed price rule, and each one is listed in `data/oil/replaced_quantities.csv`.
- BACI gives yearly trade, so every month of a year looks the same.
- Trade by sanctioned exporters can be missing or recorded under another country.
- Crude use is graded good for places that make up 66% to 78% of world use, depending on the year. Places graded poor in a year are left out of conclusions about single places for that year. Turkey and Taiwan always are.

## Folders

| Folder | Contents |
|---|---|
| `simulation/` | The page, the model and its tests. See `simulation/README.md` |
| `src/build_oil_network.py` | Builds `data/oil/` and the page's data file |
| `src/build_oil_versions.py` | Builds `data/oil_v4/`: the same trade with four ways of treating doubtful quantities |
| `src/oil_benchmark.py` | The smallest shortage possible if everybody coordinated perfectly |
| `experiments/` | Experiment plans. `main_v4.json` (864 runs) and `sensitivity_v4.json` (416) wait for the student's approval and have not been run. `main.json` is version 3's and is refused |
| `regression/` | How much each version 4 change moves the 2019 results. Not findings |
| `audit/` | Scripts and output behind `docs/DATA_MODEL_AUDIT.md`. They read the frozen version 3 copy in `archive/` |
| `validation/` | The test against one real event. The event must be chosen first |
| `PHASE3_*.md`, `docs/` | Earlier design documents. Where they differ from the code, the code is newer |
| `archive/` | Earlier versions, kept unchanged |

## Check it
```
node --test simulation/tests/*.test.js
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m unittest discover -s tests
```
To rebuild the data, download the files named in the `data/raw/**/*.source.json` records into the same folders, then run `.venv/bin/python src/build_oil_network.py`. Raw files are not included because of their size and terms.

## Sources
- Gaulier, G. and Zignago, S. (2010). *BACI: International Trade Database at the Product-Level.* CEPII Working Paper 2010-23. Release 202601, Etalab Open Licence 2.0.
- U.S. Energy Information Administration, International Energy Data, bulk file downloaded 19 December 2026.
- International Energy Forum (IEF). Joint Organizations Data Initiative (JODI) Database. JODI Oil and Gas World Databases: www.jodidata.org, accessed 19 December 2026.
- Natural Earth 1:50m map units, public domain.

AI tools wrote much of the code. What they did is recorded in `docs/ai-use-log.md`.
