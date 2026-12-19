"""All settings and decision rules for Phase 1.

These rules were fixed before any of the 30 events was drawn or looked up in
UN Comtrade. Do not change them after seeing results.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
PROCESSED = ROOT / "data" / "processed"
VALIDATION = ROOT / "data" / "validation"
REPORTS = ROOT / "reports"

# --- Data sources -----------------------------------------------------------
BACI_VERSION = "HS17_V202601"
BACI_URL = f"https://www.cepii.fr/DATA_DOWNLOAD/baci/data/BACI_{BACI_VERSION}.zip"
BACI_ZIP = RAW / "baci" / f"BACI_{BACI_VERSION}.zip"
BACI_YEARS = range(2017, 2025)

HS_TABLE_URL = "https://unstats.un.org/unsd/classifications/Econ/tables"
HS_TABLES = {  # file name -> official UN correlation table
    "HS2022toHS2017.xlsx": f"{HS_TABLE_URL}/HS2022toHS2017ConversionAndCorrelationTables.xlsx",
    "HS2017toHS2012.xlsx": f"{HS_TABLE_URL}/HS2017toHS2012ConversionAndCorrelationTables.xlsx",
}

COMTRADE_API = "https://comtradeapi.un.org/public/v1"  # official, free, no key
COMTRADE_ROW_LIMIT = 500        # preview responses stop at 500 rows
COMTRADE_SECONDS_BETWEEN_CALLS = 5.0

# --- Event rules (same as docs/final-feasibility-audit.md) --------------------
MIN_WORLD_SHARE = 0.10          # exporter's share of world export quantity
MIN_BASELINE_VALUE = 10_000     # thousand USD, so USD 10 million
MIN_BUYERS = 5
MIN_QUANTITY_FALL = 0.50
MIN_VALUE_FALL = 0.30
SPIKE_RATIO = 1.5               # baseline more than 1.5x the year before = spike
EXCLUDED_YEARS = (2020, 2022)
EXPECTED_STRICT_EVENTS = 689    # count in the feasibility audit

# --- Sample -------------------------------------------------------------------
RANDOM_SEED = 20261212
SAMPLE_SIZE = 30

# --- Confirmation rules ---------------------------------------------------------
# Main measure: import VALUE, because weights are often missing or estimated by
# the UN. Weight is reported as a second check and never changes the decision.
CONFIRM_FALL = 0.30
MIN_COVERAGE = 0.50             # comparable importers must hold at least half of
                                # the baseline value, else the event is unresolved
BASELINE_RATIO_RANGE = (0.5, 2.0)  # importer total / BACI total outside = conflict
STOP_BELOW = 21
