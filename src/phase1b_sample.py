"""Phase 1B, step 4: draw a fresh sample and test it with the original Phase 1 procedure.

Only called when step 3 leaves enough data. Writes to data/phase1b, never to data/validation.
"""
import zipfile

import pandas as pd

import config as c
import config_v2 as v2
from events import load_year
from validate import validate_event


def draw(universe: pd.DataFrame) -> pd.DataFrame:
    """Random events that pass every rule except the importer fall, without the original 30."""
    frame = universe[universe["frame"]]
    if v2.EXCLUDE_ORIGINAL_SAMPLE:
        frame = frame[frame["phase1_id"].isna()]
    frame = frame.sort_values(["event_year", "k", "i"]).reset_index(drop=True)
    if len(frame) < v2.SAMPLE_SIZE:
        raise RuntimeError(f"Only {len(frame)} events to draw from")
    return frame.sample(n=v2.SAMPLE_SIZE, random_state=v2.RANDOM_SEED).sort_values(["event_year", "k", "i"])


def validate(sample: pd.DataFrame, tables: dict) -> pd.DataFrame:
    strict = pd.read_csv(c.PROCESSED / "strict_events.csv")
    s = sample[["event_id", "event_year", "exporter", "i", "k", "hs17_code"]].merge(
        strict[["k", "i", "event_year", "quantity_fall", "value_fall"]], on=["k", "i", "event_year"])
    s = s.rename(columns={"quantity_fall": "baci_quantity_fall", "value_fall": "baci_value_fall"})
    s["baseline_year"], s["exporter_code"] = s["event_year"] - 1, s["i"]
    results, details = [], []
    with zipfile.ZipFile(c.BACI_ZIP) as z:
        names = pd.read_csv(z.open("country_codes_V202601.csv")).set_index("country_code")["country_iso3"]
        for year, g in s.groupby("event_year"):
            key = g[["event_id", "k", "i"]]
            base = load_year(z, year - 1).merge(key, on=["k", "i"])
            after = load_year(z, year).merge(key, on=["k", "i"])[["event_id", "j", "v"]]
            b = base.merge(after, on=["event_id", "j"], how="left", suffixes=("_base", "_event"))
            b = b.fillna({"v_event": 0.0}).assign(importer=b["j"].map(names))
            for e in g.itertuples(index=False):
                r, d = validate_event(e, b[b["event_id"] == e.event_id], tables)
                results.append(r)
                details.append(d)
    out = pd.DataFrame(results)
    s.to_csv(v2.OUT / "step4_selected_events.csv", index=False)
    out.to_csv(v2.OUT / "step4_event_validation.csv", index=False)
    pd.concat(details, ignore_index=True).to_csv(v2.OUT / "step4_importer_detail.csv", index=False)
    return out
