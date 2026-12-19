"""Build four versions of the crude-oil network, so that no version is silently declared right.

  reported   quantities exactly as published in BACI. Missing ones stay missing (no barrels).
  corrected  low, high and missing quantities replaced by value / median price (the version 3 rule)
  low_only   only quantities whose implied price is too low are replaced
  low_and_missing   low and missing ones are replaced, high ones are kept as reported

Each version is also checked country by country: a country cannot export far more than it produced and imported.
Adding countries into regions hides such cases, so they are listed as "impossible" and experiments refuse them.

The version 3 files in data/oil/ and simulation/js/oil-data.js are NOT touched. Every quantity where the
versions differ is listed in data/oil_v4/changed_quantities.csv with the original next to the replacement.

Also fixes one label (audit finding B5): a place whose calculated use is 0 although JODI reports use, or whose
exports exceed its known supply, is now "poor". Version 3 called it "no crude use".

Run: .venv/bin/python src/build_oil_versions.py
"""
from __future__ import annotations

import json
import zipfile
from concurrent.futures import ProcessPoolExecutor

import pandas as pd

import build_oil_network as b

OUT = b.ROOT / "data" / "oil_v4"
PAGE = b.ROOT / "simulation" / "js" / "oil-data-v4.js"
REPLACES = {"reported": [], "corrected": ["implied price too low", "implied price too high", "quantity missing"], "low_only": ["implied price too low"],
            "low_and_missing": ["implied price too low", "quantity missing"]}
IMPOSSIBLE = 500.0       # thousand barrels a day of exports with no known source. Chosen before the full
                         # list was seen: well above the largest gap in "corrected" (150). It is a judgement
JODI_SMALL = 20.0        # thousand barrels a day. Below this, "no crude use" is a fair label


def fixed_grade(row: dict) -> str:
    if row["grade"] != "no crude use":
        return row["grade"]
    reported = row["use_jodi_kbd"]
    if reported is not None and pd.notna(reported) and reported >= JODI_SMALL:
        return "poor"
    return "poor" if row["balance_gap_kbd"] >= b.MIN_FLOW else "no crude use"


def impossible_exporters(flows: pd.DataFrame, made: pd.Series) -> list[dict]:
    """Countries whose exports exceed production + imports by more than IMPOSSIBLE."""
    out, into = flows.groupby("from_iso")["kbd"].sum(), flows.groupby("to_iso")["kbd"].sum()
    gap = out.sub(made, fill_value=0).sub(into, fill_value=0)
    return [{"country": c, "unexplained_kbd": round(float(x))} for c, x in gap[gap > IMPOSSIBLE].sort_values(ascending=False).items()]


def tonnes_for(rows: pd.DataFrame, version: str) -> pd.Series:
    """Original tonnes, except where this version replaces them. Missing originals count as no barrels."""
    return rows["tonnes"].where(rows["reason"].isin(REPLACES[version]), rows["q"]).astype("Float64").fillna(0.0).astype(float)


def compare_with_jodi(year: int, flows: pd.DataFrame, reports: pd.DataFrame, version: str) -> list[dict]:
    out = []
    for side, column in (("imports", "to_iso"), ("exports", "from_iso")):
        ours, theirs = flows.groupby(column)["kbd"].sum(), reports[side].dropna()
        theirs = theirs[theirs > 100]
        gap = ours.reindex(theirs.index).fillna(0.0) - theirs
        out.append({"year": year, "version": version, "side": side, "countries_over_100_kbd": len(theirs),
                    "within_15_percent": int((gap.abs() / theirs <= 0.15).sum()), "total_error_kbd": float(gap.abs().sum()),
                    "median_error_percent": float(100 * (gap.abs() / theirs).median())})
    return out


def jodi_trade(year: int) -> pd.DataFrame:
    d = pd.read_csv(b.RAW / "jodi" / f"{year}.csv", keep_default_na=False)
    d = d[(d["ENERGY_PRODUCT"] == "CRUDEOIL") & (d["UNIT_MEASURE"] == "KBD")].copy()
    d["x"] = pd.to_numeric(d["OBS_VALUE"], errors="coerce")
    g = {name: d[d["FLOW_BREAKDOWN"] == code].groupby("REF_AREA")["x"] for name, code in (("imports", "TOTIMPSB"), ("exports", "TOTEXPSB"))}
    return pd.DataFrame({name: x.mean()[x.count() == 12] for name, x in g.items()})


def main() -> None:
    sources = [b.check_source(p) for p in [b.BACI, b.EIA, *(b.RAW / "jodi" / f"{y}.csv" for y in b.YEARS)]]
    nodes, node_of = b.load_geography()
    with zipfile.ZipFile(b.BACI) as archive:
        codes = pd.read_csv(archive.open("country_codes_V202601.csv"), keep_default_na=False)
    iso2 = {**dict(zip(codes["country_code"], codes["country_iso2"])), **b.ISO2_FIXES}
    names = {**dict(zip(codes["country_code"], codes["country_name"])), 490: "Taiwan (BACI: Other Asia, nes)"}
    iso3 = {r.country_iso3: iso2[r.country_code] for r in codes.itertuples() if iso2[r.country_code] in node_of} | {"TWN": "TW"}
    production = b.load_production(iso3)
    with ProcessPoolExecutor(4) as pool:
        raw = dict(zip(b.YEARS, pool.map(b.load_crude_year, b.YEARS)))

    networks, flows_all, balances_all, changed, checks, impossible_all = {v: {} for v in REPLACES}, [], [], [], [], []
    for year in b.YEARS:
        rows = b.screen_quantities(raw[year])
        rows["from_iso"], rows["to_iso"] = rows["i"].map(iso2), rows["j"].map(iso2)
        rows["from_node"], rows["to_node"] = rows["from_iso"].map(node_of), rows["to_iso"].map(node_of)
        made = production[production["year"] == year].set_index("iso2")["production"]
        use_reports, trade_reports = b.load_jodi(year), jodi_trade(year)
        log = rows[rows["reason"] != ""]
        changed.append(pd.DataFrame({"year": year, "exporter": log["i"].map(names), "importer": log["j"].map(names), "reason": log["reason"],
                                     "value_thousand_usd": log["v"], "reported_tonnes": log["q"], "corrected_tonnes": log["tonnes"],
                                     "low_only_tonnes": tonnes_for(log, "low_only").where(log["q"].notna())}))
        for version in REPLACES:
            rows["used"] = tonnes_for(rows, version)
            rows["kbd"] = rows["used"] * b.BARRELS_PER_TONNE / b.days_in(year) / 1000
            good = rows[rows["from_node"].notna() & rows["to_node"].notna()]
            balance = b.balance_year(year, good, made, use_reports, nodes, node_of)
            for row in balance:
                row["grade"] = fixed_grade(row)
            balance = pd.DataFrame(balance)
            impossible = impossible_exporters(good, made)
            flows = good[good["from_node"] != good["to_node"]].groupby(["from_node", "to_node"], as_index=False).agg(kbd=("kbd", "sum"))
            networks[version][str(year)], _ = b.simulator_network(year, flows, balance)
            networks[version][str(year)]["impossible"] = impossible
            impossible_all += [{"version": version, "year": year, **x} for x in impossible]
            flows.insert(0, "version", version); flows.insert(1, "year", year)
            balance.insert(0, "version", version)
            flows_all.append(flows); balances_all.append(balance)
            checks += compare_with_jodi(year, rows, trade_reports, version)

    OUT.mkdir(parents=True, exist_ok=True)
    pd.concat(flows_all).to_csv(OUT / "node_flows.csv", index=False, float_format="%.4f")
    pd.concat(balances_all).to_csv(OUT / "node_balances.csv", index=False, float_format="%.4f")
    pd.concat(changed).to_csv(OUT / "changed_quantities.csv", index=False, float_format="%.3f")
    pd.DataFrame(checks).to_csv(OUT / "version_comparison.csv", index=False, float_format="%.2f")
    pd.DataFrame(impossible_all, columns=["version", "year", "country", "unexplained_kbd"]).to_csv(OUT / "impossible_exporters.csv", index=False)
    PAGE.write_text("/* GENERATED by src/build_oil_versions.py. Do not edit.\n * Four quantity versions, thousand barrels a day. None is known to be right. Trade: CEPII BACI (Etalab 2.0).\n"
                    " * Production: U.S. EIA. Grades and stocks: JODI.\n */\n(function (root) {\n  const data = " + json.dumps(networks, separators=(",", ":")) +
                    ";\n  root.OIL_DATA_V4 = data;\n  if (typeof module !== \"undefined\") module.exports = data;\n})(typeof window !== \"undefined\" ? window : globalThis);\n")
    files = [*(OUT / n for n in ("node_flows.csv", "node_balances.csv", "changed_quantities.csv", "version_comparison.csv", "impossible_exporters.csv")), PAGE]
    (OUT / "manifest.json").write_text(json.dumps({"schema": "oil-network-v4", "replaces": REPLACES, "barrels_per_tonne": b.BARRELS_PER_TONNE,
        "geography_sha256": b.sha256(b.ROOT / "simulation/js/geography.js"), "sources": sources,
        "outputs": {str(f.relative_to(b.ROOT)): b.sha256(f) for f in files}}, indent=2) + "\n")
    t = pd.DataFrame(checks)
    print(pd.DataFrame(impossible_all).to_string())
    print(t.pivot_table(index=["side", "year"], columns="version", values=["within_15_percent", "total_error_kbd"]).round(0).to_string())


if __name__ == "__main__":
    main()
