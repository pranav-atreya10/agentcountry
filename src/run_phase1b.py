"""Run all of Phase 1B:  .venv/bin/python src/run_phase1b.py"""
import hashlib
import json
import logging

import pandas as pd

import config as c
import config_v2 as v2
import hs_codes
import phase1b_base_rate
import phase1b_diagnose
import phase1b_exposure as exposure
import phase1b_sample
import phase1b_universe as universe

log = logging.getLogger(__name__)
ARCHIVE = c.ROOT / "archive" / "phase1_original"


def digest(path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check_nothing_changed() -> None:
    """Stop if the original results or the locked version 2 rules were edited."""
    for line in (ARCHIVE / "SHA256SUMS").read_text().splitlines():
        expected, name = line.split(maxsplit=1)
        if digest(ARCHIVE / name) != expected:
            raise RuntimeError(f"The archived original {name} was changed")
    live = {c.ROOT / "src" / "config.py": ARCHIVE / "config.py",
            c.REPORTS / "phase1_validation.md": ARCHIVE / "phase1_validation.md"}
    for folder in ("validation", "processed"):
        live |= {c.ROOT / "data" / folder / p.name: p for p in (ARCHIVE / folder).glob("*.csv")}
    for now, original in live.items():
        if digest(now) != digest(original):
            raise RuntimeError(f"{now} no longer matches the original Phase 1 result")
    for line in (v2.OUT / "definition_v2.lock").read_text().splitlines()[1:]:
        expected, name = line.split(maxsplit=1)
        if digest(c.ROOT / name) != expected:
            raise RuntimeError(f"{name} was edited after version 2 was locked")


def check_against_phase1(u: pd.DataFrame) -> None:
    """The new code must give the original 30 events the same importer fall and coverage."""
    old = pd.read_csv(c.VALIDATION / "event_validation.csv")
    m = u.dropna(subset=["phase1_id"]).merge(old, left_on="phase1_id", right_on="event_id")
    gap = max((m["phase1_importer_fall"] - m["importer_value_fall"]).abs().max(),
              (m["phase1_coverage"] - m["coverage"]).abs().max())
    same = (m["phase1_confirmed"] == (m["status"] == "confirmed")).all()
    if len(m) != c.SAMPLE_SIZE or not same or gap > 1e-4:
        raise RuntimeError(f"New code disagrees with Phase 1 on the original events (gap {gap})")
    log.info("The original 30 events give the same answers as in Phase 1")


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    check_nothing_changed()
    tables = hs_codes.load_tables()
    _, p = phase1b_diagnose.run()
    phase1b_base_rate.run()
    u = universe.run(tables)
    check_against_phase1(u)

    x, hits = exposure.build()
    key = ["k", "i", "event_year"]
    groups = {"all 689 (version 1)": u, "version 2": u[u["qualifies_v2"]],
              "loosest both-books rule (information only)": u[u["loosest"]]}
    for rule in universe.RULES:
        others = [r for r in universe.RULES if r != rule]
        groups[f"version 2 without {rule} (information only)"] = u[u[others].all(axis=1)]
    counts = {name: exposure.usable(g[key], x, hits)[0] for name, g in groups.items()}
    exposure.usable(u.loc[u["qualifies_v2"], key], x, hits)[1].to_csv(
        v2.OUT / "step3_usable_product_years.csv", index=False)

    main_count = counts["version 2"]
    enough = (main_count["usable_product_years"] >= v2.MIN_PRODUCT_YEARS
              and main_count["usable_exporter_years"] >= v2.MIN_EXPORTER_YEARS)
    summary = {"definition": v2.VERSION, "diagnosis_p_values": p, "counts": counts, "enough_data": enough,
               "first_rule_failed": u["first_rule_failed"].value_counts().to_dict(),
               "passes_each_rule": {r: int(u[r].sum()) for r in universe.RULES},
               "frame": int(u["frame"].sum()),
               "frame_importers_confirm": int((u["frame"] & u["phase1_confirmed"]).sum()),
               "sample_confirmed": None}
    if enough:
        result = phase1b_sample.validate(phase1b_sample.draw(u), tables)
        summary["sample_confirmed"] = int((result["status"] == "confirmed").sum())
        go = summary["sample_confirmed"] >= v2.STOP_BELOW_CONFIRMED
        summary["decision"] = "CONTINUE" if go else "STOP: too few of the fresh sample confirmed"
    else:
        summary["decision"] = "STOP: too little usable data, so no fresh sample was drawn"
    (v2.OUT / "summary.json").write_text(json.dumps(summary, indent=2, default=float))
    log.info(summary["decision"])


if __name__ == "__main__":
    main()
