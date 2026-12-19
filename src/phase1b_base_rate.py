"""Phase 1B: how often does a large exporter's trade value fall 30% in an ordinary year?

Uses BACI only. It looks at no importer report and no confirmation result, so it
is a fair reason for keeping (or not keeping) the 30% limit.
"""
import json
import zipfile

import pandas as pd

import config as c
from events import exporter_totals, load_year


def run() -> dict[str, float]:
    totals, parts = {}, []
    with zipfile.ZipFile(c.BACI_ZIP) as z:
        for year in c.BACI_YEARS:
            totals[year] = exporter_totals(load_year(z, year))
            if year - 2 in totals and year not in c.EXCLUDED_YEARS:
                a = totals[year - 1]
                share = a["q"] / a.groupby("k")["q"].transform("sum")
                before = totals[year - 2]["q"].reindex(a.index).fillna(0.0)
                big = a[(share >= c.MIN_WORLD_SHARE) & (a["v"] >= c.MIN_BASELINE_VALUE)
                        & (a["buyers"] >= c.MIN_BUYERS) & (a["q"] <= c.SPIKE_RATIO * before)]
                after = totals[year].reindex(big.index).fillna(0.0)
                parts.append(pd.DataFrame({"v": 1 - after["v"] / big["v"], "q": 1 - after["q"] / big["q"]}))
            totals.pop(year - 2, None)
    d = pd.concat(parts)
    out = {"large_exporter_product_years": len(d), "median_value_fall": float(d["v"].median())}
    for limit in (0.2, 0.3, 0.4, 0.5):
        out[f"share_with_value_fall_{limit}"] = float((d["v"] >= limit).mean())
    out["share_with_both_phase1_falls"] = float(
        ((d["v"] >= c.MIN_VALUE_FALL) & (d["q"] >= c.MIN_QUANTITY_FALL)).mean())
    folder = c.ROOT / "data" / "phase1b"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "base_rate.json").write_text(json.dumps(out, indent=2))
    return out


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
