"""Find strict trade-collapse events in BACI and draw the random sample.

BACI columns: t year, i exporter, j importer, k product (HS 2017),
v value (thousand USD), q quantity (metric tons).
"""
import logging
import zipfile

import pandas as pd

import config as c

log = logging.getLogger(__name__)


def load_year(archive: zipfile.ZipFile, year: int) -> pd.DataFrame:
    with archive.open(f"BACI_HS17_Y{year}_V202601.csv") as f:
        df = pd.read_csv(f, usecols=["i", "j", "k", "v", "q"], skipinitialspace=True,
                         dtype={"i": "int16", "j": "int16", "k": "int32", "v": "float32"})
    df["q"] = pd.to_numeric(df["q"], errors="coerce").astype("float32")
    return df


def exporter_totals(df: pd.DataFrame) -> pd.DataFrame:
    return df.groupby(["k", "i"]).agg(q=("q", "sum"), v=("v", "sum"), buyers=("j", "nunique"))


def find_strict_events(before: pd.DataFrame, base: pd.DataFrame, event: pd.DataFrame,
                       year: int) -> pd.DataFrame:
    """Apply the strict rules. Inputs are exporter totals for three years in a row."""
    e = base.join(event[["q", "v"]].rename(columns={"q": "q_event", "v": "v_event"}))
    e = e.fillna({"q_event": 0.0, "v_event": 0.0})
    e["world_share"] = e["q"] / e.groupby("k")["q"].transform("sum")
    e["quantity_fall"] = 1 - e["q_event"] / e["q"]
    e["value_fall"] = 1 - e["v_event"] / e["v"]
    q_before = before["q"].reindex(e.index).fillna(0.0)
    keep = (
        (e["q"] > 0)
        & (e["world_share"] >= c.MIN_WORLD_SHARE)
        & (e["v"] >= c.MIN_BASELINE_VALUE)
        & (e["buyers"] >= c.MIN_BUYERS)
        & (e["quantity_fall"] >= c.MIN_QUANTITY_FALL)
        & (e["value_fall"] >= c.MIN_VALUE_FALL)
        & (e["q"] <= c.SPIKE_RATIO * q_before)
    )
    out = e[keep].reset_index()
    out["event_year"] = year
    return out


def sample_events(strict: pd.DataFrame) -> pd.DataFrame:
    """Sort first, so the same seed always draws the same events."""
    ordered = strict.sort_values(["event_year", "k", "i"]).reset_index(drop=True)
    s = ordered.sample(n=c.SAMPLE_SIZE, random_state=c.RANDOM_SEED)
    s = s.sort_values(["event_year", "k", "i"]).reset_index(drop=True)
    s.insert(0, "event_id", [f"E{n:02d}" for n in range(1, len(s) + 1)])
    return s


def build() -> tuple[pd.DataFrame, pd.DataFrame]:
    """Return (selected events, baseline importers of those events) and save both."""
    with zipfile.ZipFile(c.BACI_ZIP) as z:
        with z.open("country_codes_V202601.csv") as f:
            countries = pd.read_csv(f).set_index("country_code")
        with z.open("product_codes_HS17_V202601.csv") as f:
            products = pd.read_csv(f, dtype={"code": str}).set_index("code")["description"]

        totals, found = {}, []
        for year in c.BACI_YEARS:
            totals[year] = exporter_totals(load_year(z, year))
            if year - 2 in totals and year not in c.EXCLUDED_YEARS:
                found.append(find_strict_events(totals[year - 2], totals[year - 1],
                                                totals[year], year))
                log.info("%d: %d strict events", year, len(found[-1]))
            totals.pop(year - 2, None)
        strict = pd.concat(found, ignore_index=True)
        if len(strict) != c.EXPECTED_STRICT_EVENTS:
            raise RuntimeError(f"Found {len(strict)} strict events, but the audit found "
                               f"{c.EXPECTED_STRICT_EVENTS}. Check the rules or BACI version.")
        chosen = sample_events(strict)

        buyers = []
        for year, group in chosen.groupby("event_year"):
            keys = group[["event_id", "k", "i"]]
            base = load_year(z, year - 1).merge(keys, on=["k", "i"])
            after = load_year(z, year).merge(keys, on=["k", "i"])
            buyers.append(base.merge(after[["event_id", "j", "v", "q"]], on=["event_id", "j"],
                                     how="left", suffixes=("_base", "_event")))
        importers = pd.concat(buyers, ignore_index=True)

    importers = importers.fillna({"v_event": 0.0, "q_event": 0.0})
    importers["importer"] = importers["j"].map(countries["country_iso3"])
    chosen["hs17_code"] = chosen["k"].astype(str).str.zfill(6)
    chosen["product"] = chosen["hs17_code"].map(products)
    chosen["exporter"] = chosen["i"].map(countries["country_iso3"])
    chosen["exporter_name"] = chosen["i"].map(countries["country_name"])
    chosen["baseline_year"] = chosen["event_year"] - 1
    chosen["baci_version"] = c.BACI_VERSION
    chosen["random_seed"] = c.RANDOM_SEED
    chosen = chosen.rename(columns={
        "i": "exporter_code", "q": "baci_tons_baseline", "q_event": "baci_tons_event",
        "v": "baci_kusd_baseline", "v_event": "baci_kusd_event", "buyers": "baseline_importers",
        "quantity_fall": "baci_quantity_fall", "value_fall": "baci_value_fall"})
    chosen = chosen[["event_id", "event_year", "baseline_year", "exporter", "exporter_name",
                     "exporter_code", "hs17_code", "product", "world_share", "baseline_importers",
                     "baci_tons_baseline", "baci_tons_event", "baci_quantity_fall",
                     "baci_kusd_baseline", "baci_kusd_event", "baci_value_fall",
                     "baci_version", "random_seed"]]

    for folder in (c.PROCESSED, c.VALIDATION):
        folder.mkdir(parents=True, exist_ok=True)
    strict.sort_values(["event_year", "k", "i"]).to_csv(c.PROCESSED / "strict_events.csv", index=False)
    importers[["event_id", "importer", "j", "v_base", "v_event", "q_base", "q_event"]].to_csv(
        c.PROCESSED / "baseline_importers.csv", index=False)
    chosen.to_csv(c.VALIDATION / "selected_events.csv", index=False)
    return chosen, importers
