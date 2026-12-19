"""Phase 1B, step 3: apply definition version 2 to all 689 candidate events."""
import logging
import zipfile

import pandas as pd

import comtrade
import config as c
import config_v2 as v2
from events import load_year
from hs_codes import HS12, HS17, HS22, match
from validate import compare_country, fall

log = logging.getLogger(__name__)
MAX_CODES = 12   # products per request; a request that fills up is split in two
RULES = ["B1", "B2", "B3", "B4", "B5", "B6", "C1", "C2", "C3"]


def load_candidates() -> tuple[pd.DataFrame, pd.DataFrame]:
    """The 689 strict events and every baseline importer of each one."""
    e = pd.read_csv(c.PROCESSED / "strict_events.csv")
    if len(e) != c.EXPECTED_STRICT_EVENTS:
        raise RuntimeError(f"Expected {c.EXPECTED_STRICT_EVENTS} strict events, found {len(e)}")
    e = e.sort_values(["event_year", "k", "i"]).reset_index(drop=True)
    e.insert(0, "event_id", [f"U{n:03d}" for n in range(1, len(e) + 1)])
    e["hs17_code"] = e["k"].astype(str).str.zfill(6)
    old = pd.read_csv(c.VALIDATION / "selected_events.csv", dtype={"hs17_code": str})
    old = old.rename(columns={"event_id": "phase1_id", "exporter_code": "i"})
    e = e.merge(old[["phase1_id", "i", "hs17_code", "event_year"]], how="left", on=["i", "hs17_code", "event_year"])
    if e["phase1_id"].notna().sum() != c.SAMPLE_SIZE:
        raise RuntimeError("The original 30 events do not all match the candidate list")
    buyers = []
    with zipfile.ZipFile(c.BACI_ZIP) as z:
        names = pd.read_csv(z.open("country_codes_V202601.csv")).set_index("country_code")["country_iso3"]
        for year, g in e.groupby("event_year"):
            buyers.append(load_year(z, year - 1).merge(g[["event_id", "k", "i"]], on=["k", "i"]))
    b = pd.concat(buyers, ignore_index=True)[["event_id", "j", "v"]]
    b["importer"] = b["j"].map(names)
    e["exporter"] = e["i"].map(names)
    return e, b


def fetch(year: int, flow: str, codes: list[str], **country: int) -> pd.DataFrame:
    """Several products in one official request. Split it if the 500-row limit is reached."""
    if len(codes) > MAX_CODES:
        return pd.concat([fetch(year, flow, codes[:MAX_CODES], **country),
                          fetch(year, flow, codes[MAX_CODES:], **country)], ignore_index=True)
    rows = comtrade.get("preview/C/A/HS", {
        "period": str(year), "flowCode": flow, "cmdCode": ",".join(codes), "partner2Code": "0",
        "customsCode": "C00", "motCode": "0", **{k: str(v) for k, v in country.items()}})
    if len(rows) >= c.COMTRADE_ROW_LIMIT:
        if len(codes) == 1:
            raise RuntimeError(f"Result for {codes}, {year}, {country} may be cut off")
        half = len(codes) // 2
        return pd.concat([fetch(year, flow, codes[:half], **country),
                          fetch(year, flow, codes[half:], **country)], ignore_index=True)
    df = pd.DataFrame(rows, columns=comtrade.COLUMNS)
    if df.duplicated(["reporterCode", "partnerCode", "cmdCode"]).any():
        raise RuntimeError(f"Duplicate Comtrade rows for {codes}, {year}, {country}")
    return df


def event_codes(hs17: str, tables: dict) -> list[str]:
    return sorted({k for v in (HS12, HS17, HS22) for k in match(hs17, v, tables).codes} | {hs17})


def collect(e: pd.DataFrame, tables: dict) -> dict[tuple[int, int, str], pd.DataFrame]:
    """All importer (M) and exporter (X) reports needed, keyed by (exporter, year, flow)."""
    need: dict[tuple[int, int], set[str]] = {}
    for r in e.itertuples():
        for year in (r.event_year - 1, r.event_year):
            need.setdefault((r.i, year), set()).update(event_codes(r.hs17_code, tables))
    out = {}
    for n, ((exporter, year), codes) in enumerate(sorted(need.items()), 1):
        listed = sorted(codes)
        out[exporter, year, "M"] = fetch(year, "M", listed, partnerCode=exporter)
        out[exporter, year, "X"] = fetch(year, "X", listed, reporterCode=exporter, partnerCode=0)
        if n % 20 == 0:
            log.info("Collected %d of %d exporter-years", n, len(need))
    return out


def sums(d: pd.DataFrame, all_baci: float) -> dict:
    """Importer totals over the usable importers in d."""
    m0, m1, b0 = d["usd_base"].astype(float).sum(), d["usd_event"].astype(float).sum(), d["baci_usd_base"].sum()
    missing = all_baci - b0
    return {"coverage": b0 / all_baci, "ratio": m0 / b0 if b0 else None, "fall": fall(m0, m1),
            "worst_fall": 1 - (m1 + missing) / (m0 + missing) if m0 > 0 else None,
            "buyers": int((d["usd_base"].astype(float) > 0).sum())}


def evaluate(r, buyers: pd.DataFrame, data: dict, tables: dict) -> tuple[dict, pd.DataFrame]:
    years = (r.event_year - 1, r.event_year)
    versions = tuple(comtrade.reporting_versions(y) for y in years)
    codes = event_codes(r.hs17_code, tables)
    pick = lambda flow: tuple(data[r.i, y, flow][data[r.i, y, flow]["cmdCode"].isin(codes)] for y in years)
    rows = pick("M")
    d = pd.DataFrame([{"event_id": r.event_id, "importer": b.importer, "importer_code": b.j,
                       "baci_usd_base": b.v * 1000.0, "code_match": None, "usd_base": None, "usd_event": None}
                      | compare_country(int(b.j), r.hs17_code, versions, rows, tables)
                      for b in buyers.itertuples()])
    total = d["baci_usd_base"].sum()
    ok = d[d["status"] == "comparable"]
    exact = sums(ok[ok["code_match"].isin(v2.ALLOWED_CODE_MATCH)], total)
    phase1 = sums(ok, total)

    reported = all(r.i in v for v in versions)
    x = compare_country(int(r.i), r.hs17_code, versions, pick("X"), tables) if reported else {}
    x0, x1 = x.get("usd_base"), x.get("usd_event")
    x_ratio = x0 / total if x0 is not None else None
    x_fall = fall(x0, x1) if x0 is not None else None
    lo, hi = v2.BOOK_RATIO_RANGE
    test = {
        "B1": reported,
        "B2": x.get("code_match") in v2.ALLOWED_CODE_MATCH,
        "B3": x_ratio is not None and lo <= x_ratio <= hi,
        "B4": exact["coverage"] >= v2.MIN_COVERAGE,
        "B5": exact["ratio"] is not None and lo <= exact["ratio"] <= hi,
        "B6": exact["buyers"] >= v2.MIN_REPORTING_IMPORTERS,
        "C1": x_fall is not None and x_fall >= v2.MIN_EXPORTER_FALL,
        "C2": exact["fall"] is not None and exact["fall"] >= v2.MIN_IMPORTER_FALL,
        "C3": exact["worst_fall"] is not None and exact["worst_fall"] >= v2.MIN_IMPORTER_FALL}
    phase1_confirmed = (phase1["coverage"] >= c.MIN_COVERAGE and phase1["fall"] is not None
                        and phase1["fall"] >= c.CONFIRM_FALL)
    out = {"event_id": r.event_id, "phase1_id": r.phase1_id, "event_year": r.event_year, "exporter": r.exporter,
           "i": r.i, "k": r.k, "hs17_code": r.hs17_code, "baci_usd_base": total,
           "exporter_usd_base": x0, "exporter_ratio": x_ratio, "exporter_fall": x_fall,
           "importer_coverage": exact["coverage"], "importer_ratio": exact["ratio"],
           "importers_with_baseline": exact["buyers"], "importer_fall": exact["fall"],
           "importer_worst_case_fall": exact["worst_fall"],
           "share_not_reported": d.loc[d["status"] == "not_reported", "baci_usd_base"].sum() / total,
           "share_code_problem": d.loc[(d["status"] == "code_problem") | (d["code_match"] == "partial"),
                                       "baci_usd_base"].sum() / total,
           "phase1_coverage": phase1["coverage"], "phase1_importer_fall": phase1["fall"],
           "phase1_confirmed": phase1_confirmed} | test
    out["first_rule_failed"] = next((k for k in RULES if not test[k]), "none")
    out["frame"] = all(test[k] for k in RULES[:7])            # A, B and the exporter fall
    out["qualifies_v2"] = all(test.values())
    out["loosest"] = phase1_confirmed and x_fall is not None and x_fall >= v2.MIN_EXPORTER_FALL
    return out, d


def run(tables: dict) -> pd.DataFrame:
    e, b = load_candidates()
    data = collect(e, tables)
    groups = dict(tuple(b.groupby("event_id")))
    results, details = zip(*(evaluate(r, groups[r.event_id], data, tables) for r in e.itertuples(index=False)))
    out = pd.DataFrame(results)
    v2.OUT.mkdir(parents=True, exist_ok=True)
    out.to_csv(v2.OUT / "step3_universe.csv", index=False)
    pd.concat(details, ignore_index=True).to_csv(v2.OUT / "step3_importer_detail.csv", index=False)
    return out
