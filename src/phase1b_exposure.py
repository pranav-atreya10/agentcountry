"""Phase 1B: count usable product-years and describe the spread of indirect exposure.

This is the feasibility audit's calculation, moved into the project. The exposure
number here is a DESIGN CHECK, not the project's final score. It uses baseline-year
trade only. What happened to importers afterwards is never calculated.

How exposure works: a supplier collapses. Its buyers also buy from other suppliers
and may turn to them. A country that never bought from the failed supplier is more
exposed if its own suppliers serve many of those displaced buyers.
"""
import zipfile

import pandas as pd

import config as c
import config_v2 as v2
from events import exporter_totals, load_year


def year_exposure(before: pd.DataFrame, base: pd.DataFrame, event: pd.DataFrame,
                  year: int) -> tuple[pd.DataFrame, pd.DataFrame]:
    """(exposure of each never-buyer, the BACI quantity collapses behind it) for one year."""
    a = exporter_totals(base)
    a["q1"] = event.groupby(["k", "i"])["q"].sum().reindex(a.index).fillna(0.0)
    share = a["q"] / a.groupby("k")["q"].transform("sum")
    hit = a[(share >= c.MIN_WORLD_SHARE) & (a["v"] >= c.MIN_BASELINE_VALUE) & (a["buyers"] >= c.MIN_BUYERS)
            & (a["q"] > 0) & (a["q1"] <= (1 - c.MIN_QUANTITY_FALL) * a["q"])]
    hit = hit.reset_index()[["k", "i"]].assign(hit=1)

    t = base[(base["q"] > 0) & base["k"].isin(hit["k"])].merge(hit, on=["k", "i"], how="left").fillna({"hit": 0})
    g = t.groupby(["k", "j"])
    t["share"] = t["q"] / g["q"].transform("sum")
    t["value"] = g["v"].transform("sum")
    t = t[t["value"] >= v2.MIN_IMPORT_VALUE]
    direct = (t["share"] * t["hit"]).groupby([t["k"], t["j"]]).sum().rename("direct").reset_index()
    n = t.merge(direct, on=["k", "j"])
    n = n[n["hit"] == 0].copy()
    # Tons each buyer lost, spread over its other suppliers by how much it already buys from them.
    rest = n.groupby(["k", "j"])["share"].transform("sum")
    n["pressure"] = (n["q"] / n["share"]) * n["direct"] * n["share"] / rest
    s = n.groupby(["k", "i"]).agg(pressure=("pressure", "sum"), sales=("q", "sum"))
    n = n.merge((s["pressure"] / s["sales"]).rename("supplier_pressure").reset_index(), on=["k", "i"])
    n["exposure"] = n["share"] * n["supplier_pressure"]
    out = n.groupby(["k", "j"]).agg(exposure=("exposure", "sum"), direct=("direct", "first")).reset_index()
    earlier = before.merge(hit[["k", "i"]], on=["k", "i"])[["k", "j"]].drop_duplicates().assign(old=1)
    out = out[out["direct"] == 0].merge(earlier, on=["k", "j"], how="left")
    out = out[out["old"].isna()][["k", "j", "exposure"]].assign(event_year=year)
    return out, hit[["k", "i"]].assign(event_year=year)


def build() -> tuple[pd.DataFrame, pd.DataFrame]:
    """(exposure of never-buyers, every BACI quantity collapse) for the usable years."""
    years, parts, hits = {}, [], []
    with zipfile.ZipFile(c.BACI_ZIP) as z:
        for y in c.BACI_YEARS:
            years[y] = load_year(z, y)
            if y - 2 in years and y not in c.EXCLUDED_YEARS:
                x, hit = year_exposure(years[y - 2], years[y - 1], years[y], y)
                parts.append(x)
                hits.append(hit)
            years.pop(y - 2, None)
    return pd.concat(parts, ignore_index=True), pd.concat(hits, ignore_index=True)


def usable(accepted: pd.DataFrame, exposure: pd.DataFrame, hits: pd.DataFrame) -> tuple[dict, pd.DataFrame]:
    """Count usable product-years for a list of accepted events (columns k, i, event_year)."""
    key = ["k", "event_year"]
    m = hits.merge(accepted[["k", "i", "event_year"]].assign(good=1), on=["k", "i", "event_year"], how="left")
    clean = m.groupby(key)["good"].agg(lambda s: s.notna().all())
    clean = clean[clean].reset_index()[key]
    x = exposure.merge(clean, on=key)
    q = x.groupby(key)["exposure"].quantile([0.25, 0.5, 0.75]).unstack()
    t = q.set_axis(["q25", "median", "q75"], axis=1).assign(never_buyers=x.groupby(key).size())
    t["spread"] = t["q75"] - t["q25"]
    good = t[(t["never_buyers"] >= v2.MIN_NEVER_BUYERS) & (t["spread"] >= v2.MIN_EXPOSURE_SPREAD)].reset_index()
    ev = accepted.merge(good[key], on=key)
    return {"events": len(accepted), "product_years_all": accepted.groupby(key).ngroups,
            "exporter_years_all": accepted.groupby(["i", "event_year"]).ngroups,
            "product_years_one_verified_event_only": len(clean),
            "product_years_enough_never_buyers": int((t["never_buyers"] >= v2.MIN_NEVER_BUYERS).sum()),
            "usable_product_years": len(good), "usable_exporter_years": ev.groupby(["i", "event_year"]).ngroups,
            "usable_never_buyer_cases": int(good["never_buyers"].sum()),
            "median_spread": float(good["spread"].median()) if len(good) else None}, good


if __name__ == "__main__":
    x, h = build()
    strict = pd.read_csv(c.PROCESSED / "strict_events.csv")
    print(usable(strict, x, h)[0])
