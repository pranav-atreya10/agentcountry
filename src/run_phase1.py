"""Run all of Phase 1:  .venv/bin/python src/run_phase1.py

Add --select-only to stop after drawing the 30 events.
"""
import argparse
import logging

import config as c
import events
import hs_codes
import report
import validate
from sources import download


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--select-only", action="store_true", help="stop after drawing the sample")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    download(c.BACI_URL, c.BACI_ZIP)
    for name, url in c.HS_TABLES.items():
        download(url, c.RAW / "hs" / name)

    selected, importers = events.build()
    logging.info("Selected %d events with %d importer records", len(selected), len(importers))
    if args.select_only:
        return
    results = validate.run(selected, importers, hs_codes.load_tables())
    decision = report.write(results, selected)
    logging.info("Results: %s", results["status"].value_counts().to_dict())
    logging.info(decision)


if __name__ == "__main__":
    main()
