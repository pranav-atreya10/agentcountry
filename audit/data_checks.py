"""Checks the 2017-2024 data against JODI, country by country, and writes the 40-node coverage table.
Reads only. Needs the raw downloads (data/raw). Output: audit/output/.

Run: .venv/bin/python audit/data_checks.py
"""
import json, sys, zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
import build_oil_network as b

OUT = ROOT / "audit" / "output"
pct = lambda a, c: f"{100 * (a / c - 1):+.0f}%" if c and c > 0 and pd.notna(a) else "no data"


def main():
    nodes, node_of = b.load_geography()
    with zipfile.ZipFile(b.BACI) as z:
        codes = pd.read_csv(z.open("country_codes_V202601.csv"), keep_default_na=False)
    iso2 = {**dict(zip(codes.country_code, codes.country_iso2)), **b.ISO2_FIXES}
    iso3 = {r.country_iso3: iso2[r.country_code] for r in codes.itertuples() if iso2[r.country_code] in node_of} | {"TWN": "TW"}
    production = b.load_production(iso3).set_index(["year", "iso2"]).production
    with ProcessPoolExecutor(4) as pool:
        raw = dict(zip(b.YEARS, pool.map(b.load_crude_year, b.YEARS)))
    flows, jodi = [], []
    for y in b.YEARS:
        s = b.screen_quantities(raw[y]).assign(year=y)
        s["f"], s["t"] = s.i.map(iso2), s.j.map(iso2)
        scale = b.BARRELS_PER_TONNE / b.days_in(y) / 1000
        s["used"], s["reported"] = s.tonnes.astype(float) * scale, s.q.astype(float) * scale
        flows.append(s)
        d = pd.read_csv(b.RAW / "jodi" / f"{y}.csv", keep_default_na=False)
        d = d[d.ENERGY_PRODUCT == "CRUDEOIL"].copy()
        d["x"], d["year"] = pd.to_numeric(d.OBS_VALUE, errors="coerce"), y
        jodi.append(d)
    flows, jodi = pd.concat(flows), pd.concat(jodi)

    def yearly(flow, unit="KBD"):
        g = jodi[(jodi.FLOW_BREAKDOWN == flow) & (jodi.UNIT_MEASURE == unit)].groupby(["year", "REF_AREA"]).x
        return g.mean()[g.count() == 12]
    j = {k: yearly(v) for k, v in dict(made="INDPROD", imports="TOTIMPSB", exports="TOTEXPSB", refinery="REFINOBS", direct="DIRECUSE").items()}
    ours = {"imports": flows.groupby(["year", "t"]).used.sum(), "exports": flows.groupby(["year", "f"]).used.sum(), "made": production}

    print("A. Trade and production against JODI, countries above 100 kb/d")
    for name in ("imports", "exports", "made"):
        a = ours[name].rename_axis(["year", "c"]); z = pd.DataFrame({"ours": a, "jodi": j[name].rename_axis(["year", "c"])}).dropna()
        z = z[z.jodi > 100]; z["gap"] = z.ours / z.jodi - 1
        n = z.groupby("year").gap.agg(lambda g: f"{(g.abs() <= .15).sum()}/{len(g)}")
        print(f"   {name}: countries within 15%:", n.to_dict())
        wide = z.gap.unstack(0); wide[(wide.abs() > .3).any(axis=1)].round(2).to_csv(OUT / f"{name}_off_by_30pct.csv")

    print("B. Does replacing a quantity move the country total closer to JODI? (changes above 20 kb/d)")
    rows = []
    for side, flow in (("t", "imports"), ("f", "exports")):
        total = flows.groupby(["year", side]).used.sum()
        for reason in ("implied price too low", "implied price too high", "quantity missing"):
            g = flows[flows.reason == reason].groupby(["year", side])[["used", "reported"]].sum()
            for k, r in g.iterrows():
                if abs(r.used - r.reported) > 20 and k in j[flow].index and j[flow][k] > 100:
                    a, c = total[k] / j[flow][k] - 1, (total[k] - r.used + r.reported) / j[flow][k] - 1
                    rows.append({"side": flow, "reason": reason, "year": k[0], "country": k[1], "jodi_kbd": j[flow][k], "gap_with_replacement": a, "gap_with_reported": c, "replacement_closer": abs(a) < abs(c)})
    rules = pd.DataFrame(rows); rules.to_csv(OUT / "replacement_rule_test.csv", index=False, float_format="%.3f")
    print(rules.groupby(["side", "reason"]).replacement_closer.agg(["sum", "count"]).to_string())

    print("C. Barrels per tonne reported by JODI (the project uses 7.33 for all)")
    c = jodi[(jodi.UNIT_MEASURE == "CONVBBL") & (jodi.FLOW_BREAKDOWN == "TOTEXPSB") & jodi.x.between(6000, 8500)].groupby("REF_AREA").x.median() / 1000
    print("  ", c[["SA", "RU", "IQ", "AE", "NG", "DZ", "CA", "CO", "EC", "VE", "BR"]].round(2).to_dict())
    x = flows[(flows.year == 2019)]; own = x.used / b.BARRELS_PER_TONNE * x.f.map(c).fillna(b.BARRELS_PER_TONNE)
    print(f"   2019 world trade {x.used.sum():.0f} kb/d with 7.33, {own.sum():.0f} with each exporter's own factor")

    print("D. Stock change inside a year, 2019 and 2020 (kb/d, countries over 50)")
    s = jodi[(jodi.FLOW_BREAKDOWN == "CLOSTLV") & (jodi.UNIT_MEASURE == "KBBL")].pivot_table(index="REF_AREA", columns="TIME_PERIOD", values="x")
    for y in (2018, 2019, 2020):
        ch = (s[f"{y + 0}-12"] - s[f"{y - 1}-12"]) / b.days_in(y); print("  ", y, ch[ch.abs() > 50].round(0).to_dict())

    print("E. Saudi Arabia around the September 2019 attack (JODI, kb/d; stocks in thousand barrels)")
    q = jodi[(jodi.REF_AREA == "SA") & jodi.TIME_PERIOD.between("2019-07", "2019-12")]
    t = q[q.UNIT_MEASURE == "KBD"].pivot_table(index="TIME_PERIOD", columns="FLOW_BREAKDOWN", values="x")[["INDPROD", "TOTEXPSB"]]
    t["stock"] = q[(q.UNIT_MEASURE == "KBBL") & (q.FLOW_BREAKDOWN == "CLOSTLV")].set_index("TIME_PERIOD").x; print(t.to_string())

    bal = pd.read_csv(b.OUT / "node_balances.csv"); table, y = [], 2019
    for node in nodes:
        m = [k for k, v in node_of.items() if v == node["id"]]; r = bal[(bal.year == y) & (bal.node == node["id"])].iloc[0]
        def against(name):                  # only members that JODI covers, both sides
            ok = [k for k in m if (y, k) in j[name].index]; ref = sum(j[name][(y, k)] for k in ok); mine = sum(ours[name].get((y, k), 0) for k in ok)
            whole = sum(ours[name].get((y, k), 0) for k in m)
            cover = mine / whole if whole else 0
            return (pct(mine, ref) if ref >= 20 else "small" if ok else "no data") + (f" ({100 * cover:.0f}% covered)" if ok and whole > 20 and cover < .95 else "")
        table.append({"node": node["id"], "name": node["name"], "members": len(node["countries"]) + len(node["territories"]),
                      "production_kbd": round(r.production_eia_kbd), "production_vs_jodi": against("made"),
                      "imports_kbd": round(r.imports_baci_kbd), "imports_vs_jodi": against("imports"), "exports_kbd": round(r.exports_baci_kbd), "exports_vs_jodi": against("exports"),
                      "use_derived_kbd": round(r.use_derived_kbd), "use_vs_jodi": f"{100 * r.gap_vs_jodi:+.0f}%" if pd.notna(r.gap_vs_jodi) else "no data", "use_jodi_coverage": f"{100 * r.jodi_coverage:.0f}%",
                      "grade_2019": r.grade, "grades_2017_2024": " ".join({"good": "G", "fair": "F", "poor": "P", "unchecked": "?", "no crude use": "0"}[v] for v in bal[bal.node == node["id"]].sort_values("year").grade),
                      "stock_days_jodi": "" if pd.isna(r.stock_days_jodi) else round(r.stock_days_jodi), "spare_capacity_data": "none"})
    table = pd.DataFrame(table).sort_values("use_derived_kbd", ascending=False); table.to_csv(OUT / "node_coverage_2019.csv", index=False)
    print("F. Coverage table"); print(table.to_string(index=False))
    plan = json.loads((ROOT / "experiments/main.json").read_text())["grid"]; g = bal.set_index(["year", "node"]).grade
    cells = [(y, t, g[(y, t)]) for y in plan["year"] for t in plan["target"]]
    print("G. Planned target-years by grade:", pd.Series([x[2] for x in cells]).value_counts().to_dict(), "of", len(cells))
    # For the region test: the same year as a country-by-country network
    c19 = flows[(flows.year == 2019) & (flows.used > 0)].groupby(["f", "t"]).used.sum().reset_index(); c19 = c19[(c19.used >= 1) & (c19.f != c19.t)]
    keep = flows[(flows.year == 2019)].copy()          # the same year if "price too high" rows had kept their reported quantity
    high = keep.reason == "implied price too high"; keep.loc[high, "used"] = keep.loc[high, "reported"]
    keep = keep.groupby(["f", "t"]).used.sum().reset_index(); keep = keep[(keep.used >= 1) & (keep.f != keep.t)]
    (OUT / "countries_2019.json").write_text(json.dumps({"node_of": node_of, "production": {k[1]: v for k, v in production.items() if k[0] == 2019}, "routes": [[r.f, r.t, round(r.used, 3)] for r in c19.itertuples()],
        "routes_reported_high": [[r.f, r.t, round(r.used, 3)] for r in keep.itertuples()]}))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True); main()
