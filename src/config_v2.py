"""Event definition, version 2.0 (Phase 1B). Reasons: docs/event-definition-v2.md

Locked before any event outside the original 30 was looked up in UN Comtrade.
Version 1 (config.py) is unchanged. Never edit this file after the run: a new
idea needs a new file, a new version number and a new sample.
"""
import config as v1

VERSION = "2.0"
OUT = v1.ROOT / "data" / "phase1b"

# A. Starting list: the 689 strict BACI events, rules unchanged (config.py).

# B. Record checks. They use only the baseline year and who reported, so they
#    cannot peek at whether trade fell.
ALLOWED_CODE_MATCH = ("exact",)            # same product in both years, nothing redefined
BOOK_RATIO_RANGE = v1.BASELINE_RATIO_RANGE  # each book within 2x of BACI's starting level
MIN_COVERAGE = v1.MIN_COVERAGE             # importers holding half of the baseline must report
MIN_REPORTING_IMPORTERS = v1.MIN_BUYERS    # 5 importers that recorded a baseline purchase

# C. The fall, in both books.
MIN_EXPORTER_FALL = v1.CONFIRM_FALL        # 30% in the exporter's own report
MIN_IMPORTER_FALL = v1.CONFIRM_FALL        # 30% in the importers' own reports
WORST_CASE_MISSING = True                  # and still 30% if every missing importer had no change

# D. Fresh sample. Drawn from events that pass A, B and the EXPORTER fall only.
#    The importer fall is held out, because it is the thing being tested.
RANDOM_SEED = 20261213
SAMPLE_SIZE = 30
EXCLUDE_ORIGINAL_SAMPLE = True

# E. Requirements, unchanged from docs/final-feasibility-audit.md.
STOP_BELOW_CONFIRMED = v1.STOP_BELOW       # 21 of 30
MIN_PRODUCT_YEARS = 100
MIN_EXPORTER_YEARS = 50
# A product-year is usable if it has enough never-buyers with different exposure,
# and no other BACI collapse in the same product and year that fails version 2.
MIN_IMPORT_VALUE = 1000                    # thousand USD, importer's total for the product
MIN_NEVER_BUYERS = 10
MIN_EXPOSURE_SPREAD = 0.05                 # gap between the 25th and 75th percentile
# If A-C leave too few product-years or exporter-years, STOP: no sample is drawn.

# F. Reported for information only. It cannot rescue the project.
#    "Loosest both-books rule": Phase 1 matching, coverage 50%, both falls 30%,
#    no other record check. It shows whether a STOP is caused by strict rules in B.
