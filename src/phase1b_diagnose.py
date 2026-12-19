"""Phase 1B, step 1: why did exporter and importer reports disagree in the first 30 events?

Reads the original Phase 1 results and never changes them. Adds one new source:
each exporter's own partner-by-partner export report.
"""
import logging

import numpy as np
import pandas as pd

import comtrade
import config as c
import hs_codes
from validate import compare_country, fall

log = logging.getLogger(__name__)
OUT = c.ROOT / "data" / "phase1b"
REGION = {  # exporters in the original sample only
    **dict.fromkeys(["NLD", "CZE", "FIN", "DEU"], "EU"), **dict.fromkeys(["USA", "CAN", "MEX"], "North America"),
    **dict.fromkeys(["CHN", "JPN"], "East Asia"), **dict.fromkeys(["KEN", "MLI", "BFA"], "Africa"),
}


def exporter_partner_report(event: pd.Series, tables: dict) -> dict[int, tuple[float, float]] | None:
    """Partner -> (baseline USD, event USD) as reported by the exporter. None if unusable."""
    code = int(event.exporter_code)
    years = (int(event.baseline_year), int(event.event_year))
    versions = [comtrade.reporting_versions(y) for y in years]
    if not all(code in v for v in versions):
        return None
    codes = sorted({k for v in (hs_codes.HS12, hs_codes.HS17, hs_codes.HS22)
                    for k in hs_codes.match(event.hs17_code, v, tables).codes})
    rows = [comtrade.trade(y, "X", codes, reporterCode=code) for y in years]
    out = {}
    for partner in set(rows[0]["partnerCode"]) | set(rows[1]["partnerCode"]):
        pair = tuple(r[r["partnerCode"] == partner] for r in rows)
        got = compare_country(code, event.hs17_code, tuple(versions), pair, tables)
        if got["status"] != "comparable":
            return None
        out[int(partner)] = (got["usd_base"], got["usd_event"])
    return out


def shuffle_p(x: np.ndarray, yes: np.ndarray, seed: int = 1, n: int = 20_000) -> float:
    """Chance that random shuffling gives a gap in averages at least this big."""
    rng = np.random.default_rng(seed)
    gap = abs(x[yes].mean() - x[~yes].mean())
    hits = 0
    for _ in range(n):
        s = rng.permutation(yes)
        hits += abs(x[s].mean() - x[~s].mean()) >= gap - 1e-12
    return (hits + 1) / (n + 1)


def cluster_p(group: pd.Series, yes: pd.Series, seed: int = 1, n: int = 20_000) -> float:
    """Chance that random shuffling spreads confirmations across groups this unevenly."""
    rng = np.random.default_rng(seed)
    g, y = pd.factorize(group)[0], yes.to_numpy(float)
    size = np.bincount(g)
    spread = lambda v: ((np.bincount(g, v) / size - v.mean()) ** 2 * size).sum()
    real = spread(y)
    return (sum(spread(rng.permutation(y)) >= real - 1e-12 for _ in range(n)) + 1) / (n + 1)


def cause(r: pd.Series) -> str:
    """Plain label, from fixed rules that use the Phase 1 limits (2x agreement)."""
    if r["status"] == "code_mapping_problem":
        return "product code changed"
    lo, hi = c.BASELINE_RATIO_RANGE
    ratio = r["importer_to_baci_baseline_ratio"]
    if not lo <= ratio <= hi:
        return "books disagree on the starting level"
    if r["status"] == "confirmed":
        return "books agree, fall confirmed"
    return "books agree, but importers saw a smaller fall or none"


def run() -> tuple[pd.DataFrame, dict[str, float]]:
    events = pd.read_csv(c.VALIDATION / "selected_events.csv", dtype={"hs17_code": str})
    results = pd.read_csv(c.VALIDATION / "event_validation.csv", dtype={"hs17_code": str})
    detail = pd.read_csv(c.VALIDATION / "importer_detail.csv")
    tables = hs_codes.load_tables()
    rows, pairs = [], []
    for e in events.itertuples(index=False):
        d = detail[(detail["event_id"] == e.event_id) & (detail["status"] == "comparable")].copy()
        x = exporter_partner_report(e, tables)
        row = {"event_id": e.event_id, "exporter_detail": x is not None}
        if x is not None and len(d):
            d["x_base"] = [x.get(int(k), (0.0, 0.0))[0] for k in d["importer_code"]]
            d["x_event"] = [x.get(int(k), (0.0, 0.0))[1] for k in d["importer_code"]]
            pairs.append(d)
            m, s, b = d["usd_base"].sum(), d["x_base"].sum(), d["baci_usd_base"].sum()
            row |= {"importer_kusd": m / 1e3, "exporter_kusd": s / 1e3, "baci_kusd": b / 1e3,
                    "seller_only_share": d.loc[(d["usd_base"] == 0) & (d["x_base"] > 0), "baci_usd_base"].sum() / b,
                    "same_partner_exporter_fall": fall(s, d["x_event"].sum())}
        rows.append(row)
    t = results.merge(pd.DataFrame(rows), on="event_id")
    t["cause"] = t.apply(cause, axis=1)
    t["region"] = t["exporter"].map(REGION).fillna("Other")
    t["product_group"] = pd.cut(t["hs17_code"].str[:2].astype(int), [0, 24, 40, 49, 67, 83, 97],
                                labels=["food/farm", "minerals/chemicals", "wood", "textiles/clothes",
                                        "stone/glass/metals", "machines/other"]).astype(str)
    yes = t["status"] == "confirmed"
    solved = t["status"].isin(["confirmed", "not_confirmed"])
    agree = t["importer_to_baci_baseline_ratio"].between(*c.BASELINE_RATIO_RANGE)
    p = {"year": cluster_p(t["event_year"], yes), "region": cluster_p(t["region"], yes),
         "product_group": cluster_p(t["product_group"], yes),
         "coverage_all": shuffle_p(t["coverage"].to_numpy(), yes.to_numpy()),
         "coverage_resolved": shuffle_p(t.loc[solved, "coverage"].to_numpy(), yes[solved].to_numpy()),
         "unseen_share_resolved": shuffle_p(t.loc[solved, "unseen_baseline_share"].to_numpy(), yes[solved].to_numpy()),
         "agreement_resolved": shuffle_p(agree[solved].to_numpy(float), yes[solved].to_numpy())}
    OUT.mkdir(parents=True, exist_ok=True)
    t.to_csv(OUT / "step1_diagnosis.csv", index=False)
    pd.concat(pairs).to_csv(OUT / "step1_partner_detail.csv", index=False)
    return t, p


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    table, pvalues = run()
    pd.set_option("display.width", 250, "display.max_columns", 40)
    print(table[["event_id", "exporter", "event_year", "status", "cause", "importer_kusd", "exporter_kusd", "baci_kusd",
                 "seller_only_share", "importer_value_fall", "exporter_value_fall", "same_partner_exporter_fall"]].round(2).to_string())
    print(pd.crosstab(table["cause"], table["status"]))
    for g in ("event_year", "region", "product_group"):
        print(pd.crosstab(table[g], table["status"]))
    print({k: round(v, 3) for k, v in pvalues.items()})
