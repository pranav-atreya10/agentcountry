# Testing the model against one real event

The test asks: **does the model predict which places' crude imports fell better than two very simple rules?**

1. *Nothing changes.* Every place imports its baseline amount.
2. *Proportional.* Each buyer loses exactly its share of what the disrupted supplier stopped exporting. Nobody switches.

If the model cannot beat both, switching and rationing add nothing for that event. Report that result too.

## Steps
1. Pick one past production loss. Read about it first, and choose it for a reason that does not depend on this model.
2. Fill in `event.json`. `target` is a node id from `simulation/GEOGRAPHY.md` or `geography.js` (for example `MEX`). Months look like `"2018-03"`. Use a `network_year` before the event.
3. Commit `event.json` to Git. The commit date proves it came first.
4. Run `.venv/bin/python src/validate_event.py`.

## What is compared
- The disruption is the monthly fall in the target's production reported by JODI, compared with the baseline months.
- The outcome is the change in each place's crude imports reported by JODI, averaged over the event months.
- Only places graded good or fair that year are used, and only countries that reported every month needed.
- The error is the average gap between predicted and reported change, in percentage points, weighted by imports.

## Limits
One event cannot prove the model right. Imports also change for other reasons, such as prices, refinery repairs and sanctions, and JODI data has reporting errors. Changing settings until the test passes is fitting, not testing. After that, a new event is needed.
