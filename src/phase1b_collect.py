"""Phase 1B: download the Comtrade reports for all 689 candidates (a few hours the first time).

Saved as it goes: if it stops, run it again and it continues. Prints no results.
The free service has a volume quota. When it runs out, the service says when it
resets, and this script waits until then instead of asking again.
"""
import logging
import re
import time

import hs_codes
import phase1b_universe as u

QUOTA = re.compile(r"Out of call volume quota.*?(\d+):(\d\d):(\d\d)")


def main() -> None:
    tables = hs_codes.load_tables()
    events, _ = u.load_candidates()
    while True:
        try:
            u.collect(events, tables)
            logging.info("All reports saved")
            return
        except RuntimeError as error:
            reset = QUOTA.search(str(error))
            if not reset:
                raise
            h, m, s = map(int, reset.groups())
            wait = h * 3600 + m * 60 + s + 60
            logging.warning("Quota used up. Waiting %d minutes for the reset.", wait // 60)
            time.sleep(wait)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    main()
