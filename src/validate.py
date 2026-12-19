"""Compare each BACI event with what the importing countries reported themselves."""
import logging

import pandas as pd

import comtrade
import config as c
from hs_codes import HS12, HS17, HS22, Match, match

log = logging.getLogger(__name__)


def usable_codes(hs17: str, version_base: str, version_event: str, tables: dict) -> tuple[Match, Match]:
    """Codes to use in each year. A partial match is only fair if the version did not change."""
    a, b = match(hs17, version_base, tables), match(hs17, version_event, tables)
    partial = "partial" in (a.quality, b.quality)
    if "none" in (a.quality, b.quality) or (partial and version_base != version_event):
        return Match((), "none"), Match((), "none")
    return a, b


def total(rows: pd.DataFrame, codes: tuple[str, ...]) -> tuple[float, float | None]:
    """(USD, kg) for one country. No rows means zero trade. kg is None if a weight is missing."""
    r = rows[rows["cmdCode"].isin(codes)]
    if r.empty:
        return 0.0, 0.0
    weights = pd.to_numeric(r["netWgt"], errors="coerce")
    kg = float(weights.sum()) if (weights > 0).all() else None
    return float(r["primaryValue"].sum()), kg


def fall(base: float, after: float) -> float | None:
    return 1 - after / base if base > 0 else None


def compare_country(code: int, hs17: str, versions: tuple[dict, dict],
                    rows: tuple[pd.DataFrame, pd.DataFrame], tables: dict) -> dict:
    """One country's own reports in the baseline and event years."""
    in_base, in_event = code in versions[0], code in versions[1]
    if not (in_base and in_event):
        years = [n for n, ok in (("baseline", in_base), ("event", in_event)) if not ok]
        return {"status": "not_reported", "note": "no Comtrade data: " + " and ".join(years) + " year"}
    a, b = usable_codes(hs17, versions[0][code], versions[1][code], tables)
    out = {"hs_version_base": versions[0][code], "hs_version_event": versions[1][code]}
    if a.quality == "none":
        return out | {"status": "code_problem", "note": "product code cannot be matched fairly"}
    usd0, kg0 = total(rows[0][rows[0]["reporterCode"] == code], a.codes)
    usd1, kg1 = total(rows[1][rows[1]["reporterCode"] == code], b.codes)
    quality = "partial" if "partial" in (a.quality, b.quality) else "exact"
    return out | {"status": "comparable", "code_match": quality, "usd_base": usd0, "usd_event": usd1,
                  "kg_base": kg0, "kg_event": kg1,
                  "note": "BACI lists a purchase, but importer reported none" if usd0 == 0 else ""}


def exporter_check(event: pd.Series, versions: tuple[dict, dict], codes: list[str],
                   tables: dict) -> tuple[str, float | None]:
    """What the exporter itself reported selling to the world. partnerCode 0 = World."""
    code = int(event.exporter_code)
    if not all(code in v for v in versions):
        return "not_reported", None
    rows = []
    for year in (event.baseline_year, event.event_year):
        x = comtrade.trade(year, "X", codes, reporterCode=code)
        rows.append(x[x["partnerCode"] == 0])
    r = compare_country(code, event.hs17_code, versions, (rows[0], rows[1]), tables)
    if r["status"] != "comparable":
        return r["status"], None
    drop = fall(r["usd_base"], r["usd_event"])
    if drop is None:
        return "no_baseline_exports", None
    return ("fall_confirmed" if drop >= c.CONFIRM_FALL else "fall_not_confirmed"), drop


def judge(coverage: float, missing: float, code_problem: float, drop: float | None) -> str:
    """Final status. Events with too little data are kept apart from real failures."""
    if coverage < c.MIN_COVERAGE:
        return "code_mapping_problem" if code_problem > missing else "insufficient_data"
    if drop is None:  # importers reported, but none of them recorded a baseline purchase
        return "no_importer_baseline"
    return "confirmed" if drop >= c.CONFIRM_FALL else "not_confirmed"


def validate_event(event: pd.Series, buyers: pd.DataFrame, tables: dict) -> tuple[dict, pd.DataFrame]:
    hs17 = event.hs17_code
    years = (int(event.baseline_year), int(event.event_year))
    versions = tuple(comtrade.reporting_versions(y) for y in years)
    codes = sorted({code for v in (HS12, HS17, HS22) for code in match(hs17, v, tables).codes})
    rows = tuple(comtrade.trade(y, "M", codes, partnerCode=int(event.exporter_code)) for y in years)

    detail = pd.DataFrame([
        {"event_id": event.event_id, "importer": b.importer, "importer_code": b.j,
         "baci_usd_base": b.v_base * 1000, "baci_usd_event": b.v_event * 1000,
         "hs_version_base": None, "hs_version_event": None, "code_match": None,
         "usd_base": None, "usd_event": None, "kg_base": None, "kg_event": None}
        | compare_country(int(b.j), hs17, versions, rows, tables)
        for b in buyers.itertuples()])

    all_baci = detail["baci_usd_base"].sum()
    share = detail.groupby("status")["baci_usd_base"].sum() / all_baci
    ok = detail[detail["status"] == "comparable"]
    usd0, usd1 = ok["usd_base"].astype(float).sum(), ok["usd_event"].astype(float).sum()
    drop = fall(usd0, usd1)
    coverage = float(share.get("comparable", 0.0))
    status = judge(coverage, float(share.get("not_reported", 0.0)),
                   float(share.get("code_problem", 0.0)), drop)

    weighed = ok.dropna(subset=["kg_base", "kg_event"])
    kg_drop = fall(weighed["kg_base"].astype(float).sum(), weighed["kg_event"].astype(float).sum())
    kg_coverage = weighed["baci_usd_base"].sum() / all_baci

    everyone = [compare_country(r, hs17, versions, rows, tables)
                for r in set(versions[0]) & set(versions[1])]
    everyone = [r for r in everyone if r["status"] == "comparable"]
    all_drop = fall(sum(r["usd_base"] for r in everyone), sum(r["usd_event"] for r in everyone))

    exporter_status, exporter_drop = exporter_check(event, versions, codes, tables)
    ratio = usd0 / ok["baci_usd_base"].sum() if len(ok) else None
    conflicts = []
    if ratio is not None and not c.BASELINE_RATIO_RANGE[0] <= ratio <= c.BASELINE_RATIO_RANGE[1]:
        conflicts.append("importer baseline total differs from BACI by more than 2x")
    if status == "confirmed" and exporter_status == "fall_not_confirmed":
        conflicts.append("importers report a fall, exporter does not")
    if status == "not_confirmed" and exporter_status == "fall_confirmed":
        conflicts.append("exporter reports a fall, importers do not")

    partial_share = ok.loc[ok["code_match"] == "partial", "baci_usd_base"].sum() / all_baci
    result = {
        "event_id": event.event_id, "event_year": event.event_year, "exporter": event.exporter,
        "hs17_code": hs17, "status": status, "importer_value_fall": drop,
        "coverage": coverage, "importers_total": len(detail), "importers_comparable": len(ok),
        "importers_not_reported": int((detail["status"] == "not_reported").sum()),
        "importers_code_problem": int((detail["status"] == "code_problem").sum()),
        "importers_reporting_no_baseline": int((ok["usd_base"] == 0).sum()),
        "unseen_baseline_share": ok.loc[ok["usd_base"] == 0, "baci_usd_base"].sum() / all_baci,
        "importer_usd_baseline": usd0, "importer_usd_event": usd1,
        "baci_value_fall": event.baci_value_fall, "baci_quantity_fall": event.baci_quantity_fall,
        "importer_weight_fall": kg_drop, "weight_coverage": kg_coverage,
        "all_reporters_value_fall": all_drop,
        "exporter_report": exporter_status, "exporter_value_fall": exporter_drop,
        "importer_to_baci_baseline_ratio": ratio, "partial_code_share": partial_share,
        "comtrade_codes": " ".join(codes), "conflicts": "; ".join(conflicts)}
    log.info("%s %s %s %s: %s", event.event_id, event.exporter, hs17, event.event_year, status)
    return result, detail


def run(events: pd.DataFrame, importers: pd.DataFrame, tables: dict) -> pd.DataFrame:
    results, details = [], []
    for event in events.itertuples(index=False):
        r, d = validate_event(event, importers[importers["event_id"] == event.event_id], tables)
        results.append(r)
        details.append(d)
    out = pd.DataFrame(results)
    out.to_csv(c.VALIDATION / "event_validation.csv", index=False)
    pd.concat(details, ignore_index=True).to_csv(c.VALIDATION / "importer_detail.csv", index=False)
    return out
