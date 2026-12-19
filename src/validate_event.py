"""Compare the model with one real event. Read validation/README.md first.

Run: .venv/bin/python src/validate_event.py
"""
from __future__ import annotations

import json
import sys

import pandas as pd

from build_oil_network import OUT, RAW, ROOT, load_geography
from oil_benchmark import load_scenario

EVENT = ROOT / "validation" / "event.json"


def missing_fields(event: dict) -> list[str]:
    needed = ["name", "why_this_event", "target", "network_year", "baseline_months", "event_months"]
    return [k for k in needed if not event.get(k)]


def jodi_monthly(flow: str, months: list[str]) -> pd.DataFrame:
    """Countries x months, thousand barrels a day. Countries missing any month are left out."""
    parts = []
    for year in sorted({m[:4] for m in months}):
        d = pd.read_csv(RAW / "jodi" / f"{year}.csv", keep_default_na=False)
        parts.append(d[(d["ENERGY_PRODUCT"] == "CRUDEOIL") & (d["FLOW_BREAKDOWN"] == flow) & (d["UNIT_MEASURE"] == "KBD")])
    d = pd.concat(parts)
    d["x"] = pd.to_numeric(d["OBS_VALUE"], errors="coerce")
    return d.pivot_table(index="REF_AREA", columns="TIME_PERIOD", values="x").reindex(columns=months).dropna()


def node_change(monthly: pd.DataFrame, node_of: dict[str, str], baseline: list[str], event: list[str]) -> pd.DataFrame:
    by_node = monthly.groupby(monthly.index.map(node_of)).sum()
    base = by_node[baseline].mean(axis=1)
    return pd.DataFrame({"normal": base, "observed": by_node[event].mean(axis=1) / base - 1})[base > 0]


def score(table: pd.DataFrame, predictions: list[str]) -> dict[str, float]:
    weight = table["normal"] / table["normal"].sum()
    return {p: float((weight * (table[p] - table["observed"]).abs()).sum()) for p in predictions}


def verdict(errors: dict[str, float]) -> bool:
    return errors["model"] <= 0.9 * min(errors["nothing_changes"], errors["proportional"])


def predicted_change(scenario: dict, months: int) -> dict[str, float]:
    """Goods take one step to arrive, so arrivals are read one step after each event month."""
    frames = scenario["arrivals"][2:2 + months]
    return {node: sum(f[i] for f in frames) / months / scenario["importsOf"][i] - 1
            for i, node in enumerate(scenario["ids"]) if scenario["importsOf"][i] > 0}


def main() -> None:
    event = json.loads(EVENT.read_text())
    if missing := missing_fields(event):
        sys.exit(f"Fill in {', '.join(missing)} in validation/event.json first. Read validation/README.md.")
    _, node_of = load_geography()
    baseline, during = event["baseline_months"], event["event_months"]
    production = jodi_monthly("INDPROD", baseline + during)
    made = production.groupby(production.index.map(node_of)).sum()
    if event["target"] not in made.index:
        sys.exit("JODI has no complete production data for this target in these months. Choose another event.")
    target = made.loc[event["target"]]
    shock = [max(0.0, min(1.0, 1 - target[m] / target[baseline].mean())) for m in during]
    if max(shock) == 0:
        sys.exit("JODI shows no production loss for this target in these months.")
    settings = {**event["settings"], "year": event["network_year"], "target": event["target"], "steps": len(during) + 2, "shockPath": [0.0, *shock, 0.0]}
    grades = pd.read_csv(OUT / "node_balances.csv").query("year == @event['network_year']").set_index("node")["grade"]
    table = node_change(jodi_monthly("TOTIMPSB", baseline + during), node_of, baseline, during)
    table = table[[grades.get(n) in ("good", "fair") and n != event["target"] for n in table.index]].copy()
    table["nothing_changes"] = 0.0
    table["proportional"] = pd.Series(predicted_change(load_scenario({**settings, "switching": 0, "spare": 0}), len(during)))
    table["model"] = pd.Series(predicted_change(load_scenario(settings), len(during)))
    table = table.dropna()
    errors = score(table, ["nothing_changes", "proportional", "model"])
    result = {"event": event, "production_loss_by_month": dict(zip(during, shock)), "places_compared": len(table),
              "average_error_percentage_points": {k: round(100 * v, 2) for k, v in errors.items()}, "passed": verdict(errors)}
    folder = ROOT / "validation" / "output"
    folder.mkdir(exist_ok=True)
    table.to_csv(folder / "by_place.csv", float_format="%.4f", index_label="node")
    (folder / "result.json").write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
