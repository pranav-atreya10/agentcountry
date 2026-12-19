"""Build the physical crude-oil network (thousand barrels a day) for the 40 nodes, 2017-2024.

Sources, each kept separate in the outputs:
  trade       CEPII BACI, HS17 270900, tonnes (q) and value (v)
  production  U.S. EIA International data, crude oil including lease condensate
  checks      JODI-Oil: refinery intake, direct use, imports and closing stocks

Rules, all fixed here before any simulation was run on the result:
  1. BACI code 490 ("Other Asia, nes") is Taiwan. CEPII documents it as a reliable proxy.
  2. A quantity is replaced when it is missing, or when its implied price is below half or above
     twice that year's median price. The replacement is value / median price. Every one is logged.
  3. Crude use is DERIVED: production + imports - exports. It is not a measurement.
     If it comes out negative, use is set to 0 and the gap is reported, never hidden.
  4. JODI never changes a number. It only grades how far the derived numbers can be trusted.

Run: .venv/bin/python src/build_oil_network.py
"""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW, OUT = ROOT / "data" / "raw", ROOT / "data" / "oil"
BACI = RAW / "baci" / "BACI_HS17_V202601.zip"
EIA = RAW / "eia" / "INTL.zip"
PRODUCT, YEARS = "270900", range(2017, 2025)
BARRELS_PER_TONNE = 7.33          # one world-average factor. Real crudes run from about 6.5 to 8
PRICE_LOW, PRICE_HIGH = 0.5, 2.0  # rule 2
MIN_FLOW = 1.0                    # thousand barrels a day. Smaller routes are left out of the simulator
ISO2_FIXES = {490: "TW", 516: "NA"}
GRADES = [(0.15, "good"), (0.30, "fair")]   # gap between derived use and JODI
MIN_COVERAGE = 0.8                # share of a node's use that JODI must cover before it is graded


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def check_source(path: Path) -> dict:
    note = json.loads(path.with_name(path.name + ".source.json").read_text())
    if note["sha256"] != sha256(path):
        raise ValueError(f"{path.name} does not match its saved source record")
    return {"file": path.name, "url": note["url"], "sha256": note["sha256"], "retrieved_at": note["retrieved_at"]}


def load_geography() -> tuple[list[dict], dict[str, str]]:
    script = "const g=require('./simulation/js/geography.js');process.stdout.write(JSON.stringify(g.nodes))"
    nodes = json.loads(subprocess.run(["node", "-e", script], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    mapping = {c: n["id"] for n in nodes for c in n["countries"] + n["territories"]}
    if len(nodes) != 40:
        raise ValueError(f"Expected 40 nodes, found {len(nodes)}")
    return nodes, mapping


def load_crude_year(year: int) -> pd.DataFrame:
    kept = []
    with zipfile.ZipFile(BACI) as archive:
        for chunk in pd.read_csv(archive.open(f"BACI_HS17_Y{year}_V202601.csv"), dtype={"k": "string", "q": "string"}, chunksize=1_000_000):
            kept.append(chunk[chunk["k"] == PRODUCT])
    rows = pd.concat(kept, ignore_index=True)
    rows["q"] = pd.to_numeric(rows["q"].str.strip(), errors="coerce")
    return rows


def screen_quantities(rows: pd.DataFrame) -> pd.DataFrame:
    """Rule 2. The median is weighted by value, so thousands of tiny rows cannot move it."""
    rows = rows.copy()
    price = rows["v"] / rows["q"]                       # thousand USD per tonne
    ranked = pd.DataFrame({"p": price, "v": rows["v"]}).dropna().sort_values("p")
    median = ranked.loc[ranked["v"].cumsum() >= ranked["v"].sum() / 2, "p"].iloc[0]
    rows["reason"] = ""
    rows.loc[price < PRICE_LOW * median, "reason"] = "implied price too low"
    rows.loc[price > PRICE_HIGH * median, "reason"] = "implied price too high"
    rows.loc[rows["q"].isna(), "reason"] = "quantity missing"
    rows["tonnes"] = rows["q"].where(rows["reason"] == "", rows["v"] / median)
    rows["implied_usd_per_barrel"] = price * 1000 / BARRELS_PER_TONNE
    rows["median_usd_per_barrel"] = median * 1000 / BARRELS_PER_TONNE
    return rows


def days_in(year: int) -> int:
    return 366 if year % 4 == 0 else 365


def load_production(iso3_to_iso2: dict[str, str]) -> pd.DataFrame:
    """EIA annual production. Codes that are not a present-day country are skipped."""
    found = []
    with zipfile.ZipFile(EIA) as archive:
        for line in archive.open("INTL.txt"):
            if b'"INTL.57-1-' not in line or b"-TBPD.A" not in line:
                continue
            series = json.loads(line)
            match = re.match(r"INTL\.57-1-(\w+)-TBPD\.A", series.get("series_id", ""))
            iso3 = match[1] if match else None      # category lines mention series but are not one
            if iso3 not in iso3_to_iso2:
                continue
            for year, value in series["data"]:
                if int(year) in YEARS and isinstance(value, (int, float)):
                    found.append((int(year), iso3_to_iso2[iso3], float(value)))
    return pd.DataFrame(found, columns=["year", "iso2", "production"])


def load_jodi(year: int) -> pd.DataFrame:
    """One row per country. A figure is used only if all 12 months were reported."""
    d = pd.read_csv(RAW / "jodi" / f"{year}.csv", keep_default_na=False)
    d = d[d["ENERGY_PRODUCT"] == "CRUDEOIL"].copy()
    d["x"] = pd.to_numeric(d["OBS_VALUE"], errors="coerce")
    def yearly(flow: str, unit: str) -> pd.Series:
        g = d[(d["FLOW_BREAKDOWN"] == flow) & (d["UNIT_MEASURE"] == unit)].groupby("REF_AREA")["x"]
        return g.mean()[g.count() == 12]
    out = pd.DataFrame({"refinery": yearly("REFINOBS", "KBD"), "direct": yearly("DIRECUSE", "KBD"),
                        "jodi_imports": yearly("TOTIMPSB", "KBD"), "stocks": yearly("CLOSTLV", "KBBL")})
    out["jodi_use"] = out["refinery"] + out["direct"].fillna(0)
    return out


def grade(gap: float | None, coverage: float) -> str:
    if gap is None or coverage < MIN_COVERAGE:
        return "unchecked"
    return next((name for limit, name in GRADES if abs(gap) <= limit), "poor")


def balance_year(year: int, flows: pd.DataFrame, production: pd.Series, jodi: pd.DataFrame, nodes: list[dict], node_of: dict[str, str]) -> list[dict]:
    """flows: country-to-country, with columns from_iso, to_iso, kbd, and node columns."""
    outside = flows[flows["from_node"] != flows["to_node"]]
    exports, imports = outside.groupby("from_node")["kbd"].sum(), outside.groupby("to_node")["kbd"].sum()
    c_exports, c_imports = flows.groupby("from_iso")["kbd"].sum(), flows.groupby("to_iso")["kbd"].sum()
    rows = []
    for node in nodes:
        members = [c for c, n in node_of.items() if n == node["id"]]
        produced = float(sum(production.get(c, 0.0) for c in members))
        x, m = float(exports.get(node["id"], 0)), float(imports.get(node["id"], 0))
        use = produced + m - x
        use_of = {c: max(0.0, production.get(c, 0.0) + c_imports.get(c, 0.0) - c_exports.get(c, 0.0)) for c in members}
        total = sum(use_of.values())
        checked = [c for c in members if c in jodi.index and pd.notna(jodi.at[c, "jodi_use"])]
        coverage = sum(use_of[c] for c in checked) / total if total > 0 else 0.0
        reported = float(sum(jodi.at[c, "jodi_use"] for c in checked))
        gap = sum(use_of[c] for c in checked) / reported - 1 if reported > 0 else None
        stocked = [c for c in checked if pd.notna(jodi.at[c, "stocks"]) and jodi.at[c, "jodi_use"] > 0]
        stock_use = sum(jodi.at[c, "jodi_use"] for c in stocked)
        stock_cover = sum(use_of[c] for c in stocked) / total if total > 0 else 0.0
        rows.append({
            "year": year, "node": node["id"], "production_eia_kbd": produced, "imports_baci_kbd": m, "exports_baci_kbd": x,
            "use_derived_kbd": max(0.0, use), "balance_gap_kbd": max(0.0, -use),
            "use_jodi_kbd": reported if checked else None, "jodi_coverage": coverage, "gap_vs_jodi": gap,
            "stock_days_jodi": sum(jodi.at[c, "stocks"] for c in stocked) / stock_use if stock_use > 0 and stock_cover >= MIN_COVERAGE else None,
            "grade": "no crude use" if use < MIN_FLOW else grade(gap, coverage),
        })
    return rows


def simulator_network(year: int, flows: pd.DataFrame, balance: pd.DataFrame) -> tuple[dict, float]:
    """Compact network for the page. Dropped routes are removed BEFORE use is worked out, so it still balances."""
    kept = flows[flows["kbd"] >= MIN_FLOW]
    dropped = float(flows["kbd"].sum() - kept["kbd"].sum())
    routes = [[r.from_node, r.to_node, round(r.kbd, 2)] for r in kept.itertuples()]
    x, m = {}, {}
    for a, b, f in routes:
        x[a] = x.get(a, 0) + f
        m[b] = m.get(b, 0) + f
    nodes = {}
    for r in balance.itertuples():
        use = r.production_eia_kbd + m.get(r.node, 0) - x.get(r.node, 0)
        blank = lambda v, n=2: None if v is None or pd.isna(v) else round(float(v), n)
        nodes[r.node] = {"demand": round(max(0.0, use), 2), "gap": round(max(0.0, -use), 2), "produced": round(r.production_eia_kbd, 2),
                         "grade": r.grade, "vsJodi": blank(r.gap_vs_jodi, 3), "stockDays": blank(r.stock_days_jodi, 0)}
    return {"nodes": nodes, "routes": routes}, dropped


def main() -> None:
    sources = [check_source(p) for p in [BACI, EIA, *(RAW / "jodi" / f"{y}.csv" for y in YEARS)]]
    nodes, node_of = load_geography()
    with zipfile.ZipFile(BACI) as archive:
        codes = pd.read_csv(archive.open("country_codes_V202601.csv"), keep_default_na=False)
    iso2 = {**dict(zip(codes["country_code"], codes["country_iso2"])), **ISO2_FIXES}
    names = {**dict(zip(codes["country_code"], codes["country_name"])), 490: "Taiwan (BACI: Other Asia, nes)"}
    iso3_to_iso2 = {r.country_iso3: iso2[r.country_code] for r in codes.itertuples() if iso2[r.country_code] in node_of}
    iso3_to_iso2["TWN"] = "TW"
    production = load_production(iso3_to_iso2)

    with ProcessPoolExecutor(4) as pool:
        raw = dict(zip(YEARS, pool.map(load_crude_year, YEARS)))
    all_flows, all_fixes, all_balances, networks, summary = [], [], [], {}, []
    for year in YEARS:
        rows = screen_quantities(raw[year])
        rows["year"] = year
        rows["exporter"], rows["importer"] = rows["i"].map(names), rows["j"].map(names)
        rows["from_iso"], rows["to_iso"] = rows["i"].map(iso2), rows["j"].map(iso2)
        rows["from_node"], rows["to_node"] = rows["from_iso"].map(node_of), rows["to_iso"].map(node_of)
        rows["kbd"] = rows["tonnes"] * BARRELS_PER_TONNE / days_in(year) / 1000
        fixes = rows[rows["reason"] != ""].copy()
        all_fixes.append(fixes)
        lost = rows[rows["from_node"].isna() | rows["to_node"].isna()]
        good = rows.drop(lost.index)
        per_year = production[production["year"] == year].set_index("iso2")["production"]
        balance = pd.DataFrame(balance_year(year, good, per_year, load_jodi(year), nodes, node_of))
        between = good[good["from_node"] != good["to_node"]]
        flows = between.groupby(["from_node", "to_node"], as_index=False).agg(
            kbd=("kbd", "sum"), tonnes=("tonnes", "sum"), value_thousand_usd=("v", "sum"), country_pairs=("i", "size"))
        flows.insert(0, "year", year)
        networks[str(year)], dropped = simulator_network(year, flows, balance)
        all_flows.append(flows)
        all_balances.append(balance)
        inside = good["kbd"].sum() - between["kbd"].sum()
        assert abs(rows["kbd"].sum() - between["kbd"].sum() - inside - lost["kbd"].sum()) < 1e-6
        summary.append({
            "year": year, "source_rows": len(rows), "quantities_replaced": len(fixes),
            "value_share_replaced": float(fixes["v"].sum() / rows["v"].sum()),
            "kbd_before_screening": float(rows["q"].sum() * BARRELS_PER_TONNE / days_in(year) / 1000), "kbd_total": float(rows["kbd"].sum()),
            "kbd_between_nodes": float(between["kbd"].sum()), "kbd_inside_nodes": float(inside), "kbd_unmapped": float(lost["kbd"].sum()),
            "kbd_dropped_small_routes": dropped, "median_usd_per_barrel": float(rows["median_usd_per_barrel"].iloc[0]),
            "world_production_kbd": float(balance["production_eia_kbd"].sum()), "balance_gap_kbd": float(balance["balance_gap_kbd"].sum()),
            "use_share_graded_good": float(balance.loc[balance["grade"] == "good", "use_derived_kbd"].sum() / balance["use_derived_kbd"].sum()),
        })

    OUT.mkdir(parents=True, exist_ok=True)
    pd.concat(all_flows).to_csv(OUT / "node_flows.csv", index=False, float_format="%.4f")
    pd.concat(all_balances).to_csv(OUT / "node_balances.csv", index=False, float_format="%.4f")
    log = pd.concat(all_fixes)[["year", "exporter", "importer", "v", "q", "tonnes", "implied_usd_per_barrel", "median_usd_per_barrel", "reason"]]
    log.rename(columns={"v": "value_thousand_usd", "q": "reported_tonnes", "tonnes": "used_tonnes"}).to_csv(OUT / "replaced_quantities.csv", index=False, float_format="%.3f")
    pd.DataFrame(summary).to_csv(OUT / "yearly_summary.csv", index=False, float_format="%.4f")
    page = ROOT / "simulation" / "js" / "oil-data.js"
    page.write_text("/* GENERATED by src/build_oil_network.py. Do not edit.\n * Thousand barrels a day. Trade: CEPII BACI (Etalab 2.0). Production: U.S. EIA. Grades and stocks: JODI.\n */\n"
                    "(function (root) {\n  const data = " + json.dumps(networks, separators=(",", ":")) + ";\n"
                    "  root.OIL_DATA = data;\n  if (typeof module !== \"undefined\") module.exports = data;\n})(typeof window !== \"undefined\" ? window : globalThis);\n")
    files = [OUT / n for n in ("node_flows.csv", "node_balances.csv", "replaced_quantities.csv", "yearly_summary.csv")] + [page]
    (OUT / "manifest.json").write_text(json.dumps({
        "schema": "oil-network-v1", "unit": "thousand barrels a day, yearly average", "product": "HS17 270900 crude petroleum",
        "barrels_per_tonne": BARRELS_PER_TONNE, "price_screen": [PRICE_LOW, PRICE_HIGH], "min_route_kbd": MIN_FLOW,
        "derived": "Crude use = EIA production + BACI imports - BACI exports. Not measured.",
        "geography_sha256": sha256(ROOT / "simulation" / "js" / "geography.js"), "sources": sources,
        "outputs": {str(f.relative_to(ROOT)): sha256(f) for f in files}}, indent=2) + "\n")
    print(pd.DataFrame(summary).round(3).T.to_string())


if __name__ == "__main__":
    main()
