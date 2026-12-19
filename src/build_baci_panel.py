"""Build the reproducible 2017-2024 BACI panel for one HS17 product."""
from __future__ import annotations

import argparse
import json
import math
import zipfile
from pathlib import Path
from typing import Any

import pandas as pd

from aggregate_baci_network import (
    CHUNK_SIZE,
    COUNTRY_CODES_MEMBER,
    DEFAULT_BACI,
    ISO2_OVERRIDES,
    PRODUCT_CODES_MEMBER,
    ROOT,
    SOURCE_URL,
    aggregate_rows,
    reconstructed_attached_geography,
    sha256,
    source_country_mapping,
)

YEARS = range(2017, 2025)
PRODUCT_SELECTION_RATIONALE = (
    "HS17 270900 is crude petroleum, a globally traded energy input with a clear "
    "six-digit definition relevant to supply-resilience questions. The pilot "
    "requires positive BACI bilateral rows in every HS17 year 2017-2024 and "
    "retains the same product code throughout. This is a pipeline/research "
    "candidate, not a representative sample of all goods or a prediction."
)


def load_product_rows(
    archive: zipfile.ZipFile, year: int, product_code: str
) -> pd.DataFrame:
    member = f"BACI_HS17_Y{year}_V202601.csv"
    if member not in archive.namelist():
        raise ValueError(f"BACI archive has no year {year}")
    selected: list[pd.DataFrame] = []
    seen: set[tuple[int, int, int, str]] = set()
    for chunk in pd.read_csv(
        archive.open(member),
        usecols=["t", "i", "j", "k", "v"],
        dtype={"k": "string"},
        chunksize=CHUNK_SIZE,
    ):
        subset = chunk[(chunk["t"] == year) & (chunk["k"] == product_code)]
        if subset.empty:
            continue
        for raw in zip(subset["t"], subset["i"], subset["j"], subset["k"]):
            key = (int(raw[0]), int(raw[1]), int(raw[2]), str(raw[3]))
            if key in seen:
                raise ValueError(f"Duplicate BACI row encountered: {key}")
            seen.add(key)
        selected.append(subset)
    if not selected:
        raise ValueError(f"No BACI rows found for {year}, HS17 {product_code}")
    return pd.concat(selected, ignore_index=True)


def crosswalk_table(
    countries: pd.DataFrame,
    country_details: dict[str, dict[str, str | None]],
) -> pd.DataFrame:
    rows = []
    for row in countries.sort_values("country_code").itertuples(index=False):
        source_code = str(row.country_code)
        detail = country_details[source_code]
        if source_code in ISO2_OVERRIDES:
            method = "reviewed ISO2 override"
            note = "BACI metadata omits Namibia ISO2; reviewed mapping to NA."
        elif detail["node_id"]:
            method = "BACI ISO2 to attached geography"
            note = ""
        elif detail["iso2"]:
            method = "unmapped ISO2"
            note = "ISO2 is not assigned to a node in the supplied geography."
        else:
            method = "unmapped source aggregate/code"
            note = "No ISO2 in BACI metadata; no geographic assignment inferred."
        rows.append(
            {
                "baci_country_code": source_code,
                "baci_country_name": detail["name"],
                "baci_iso2": detail["iso2"],
                "node_id": detail["node_id"],
                "mapping_method": method,
                "review_note": note,
            }
        )
    return pd.DataFrame(rows)


def verify_directed_edges(
    source_rows: pd.DataFrame,
    edges: pd.DataFrame,
    code_to_node: dict[str, str | None],
) -> None:
    """Recalculate node-pair amounts independently from the output edge table."""
    data = source_rows.copy()
    data["i"] = data["i"].map(lambda value: str(int(value)))
    data["j"] = data["j"].map(lambda value: str(int(value)))
    data["origin_node"] = data["i"].map(code_to_node)
    data["destination_node"] = data["j"].map(code_to_node)
    expected_source = data[
        data["origin_node"].notna()
        & data["destination_node"].notna()
        & (data["origin_node"] != data["destination_node"])
    ]
    expected = expected_source.groupby(
        ["origin_node", "destination_node"]
    ).agg(
        trade_value_thousand_usd=("v", "sum"),
        country_pair_count=("i", "size"),
    )
    actual = edges.set_index(["origin_node", "destination_node"]).sort_index()
    expected = expected.sort_index()
    if not actual.index.equals(expected.index):
        raise AssertionError("Directed node-edge keys do not match source aggregation")
    for field in ("trade_value_thousand_usd", "country_pair_count"):
        for actual_value, expected_value in zip(actual[field], expected[field]):
            if field == "country_pair_count":
                if int(actual_value) != int(expected_value):
                    raise AssertionError("Node-edge country-pair count differs from source")
            elif not math.isclose(
                float(actual_value), float(expected_value), rel_tol=1e-12, abs_tol=1e-6
            ):
                raise AssertionError("Node-edge trade value differs from source rows")


def verify_reconciliation(stats: dict[str, Any]) -> None:
    if stats["input_rows"] != (
        stats["inter_node_rows"]
        + stats["within_node_rows_excluded"]
        + stats["unmapped_rows"]
    ):
        raise AssertionError("Source row counts do not reconcile")
    accounted_value = (
        stats["inter_node_trade_value_thousand_usd"]
        + stats["within_node_trade_value_thousand_usd"]
        + stats["unmapped_trade_value_thousand_usd"]
    )
    if not math.isclose(
        stats["input_trade_value_thousand_usd"],
        accounted_value,
        rel_tol=1e-12,
        abs_tol=1e-6,
    ):
        raise AssertionError("Source trade values do not reconcile")


def run_panel(
    baci_path: Path,
    output_dir: Path,
    product_code: str = "270900",
    overwrite: bool = False,
) -> tuple[Path, Path, Path, Path]:
    if not product_code.isdigit() or len(product_code) != 6:
        raise ValueError("Product code must be a six-digit HS17 code")
    stem = f"baci_2017_2024_hs17_{product_code}_40node"
    panel_path = output_dir / f"{stem}_flows.csv"
    crosswalk_path = output_dir / "baci_40node_country_crosswalk.csv"
    annual_path = output_dir / f"{stem}_annual_reconciliation.csv"
    manifest_path = output_dir / f"{stem}_manifest.json"
    outputs = (panel_path, crosswalk_path, annual_path, manifest_path)
    existing = [path for path in outputs if path.exists()]
    if existing and not overwrite:
        raise FileExistsError(
            f"Output exists ({existing[0]}); use --overwrite to replace generated outputs"
        )

    source_note_path = baci_path.with_name(baci_path.name + ".source.json")
    if not source_note_path.exists():
        raise FileNotFoundError(f"Missing BACI provenance file: {source_note_path}")
    source_note = json.loads(source_note_path.read_text(encoding="utf-8"))
    baci_hash = sha256(baci_path)
    if source_note.get("sha256") != baci_hash:
        raise ValueError("BACI archive hash does not match its saved source record")

    code_to_node, geography = reconstructed_attached_geography()
    with zipfile.ZipFile(baci_path) as archive:
        countries = pd.read_csv(
            archive.open(COUNTRY_CODES_MEMBER),
            dtype={"country_code": "string", "country_iso2": "string"},
        )
        if countries["country_code"].duplicated().any():
            raise ValueError("BACI country metadata contains duplicate source IDs")
        products = pd.read_csv(
            archive.open(PRODUCT_CODES_MEMBER), dtype={"code": "string"}
        )
        product_matches = products[products["code"].str.zfill(6) == product_code]
        if len(product_matches) != 1:
            raise ValueError(f"Expected one product description for HS17 {product_code}")
        product_name = str(product_matches.iloc[0]["description"])
        source_code_to_node, country_details = source_country_mapping(
            countries, code_to_node
        )
        crosswalk = crosswalk_table(countries, country_details)

        edge_frames, annual_rows = [], []
        for year in YEARS:
            source_rows = load_product_rows(archive, year, product_code)
            edges, stats = aggregate_rows(
                source_rows, source_code_to_node, country_details
            )
            verify_directed_edges(source_rows, edges, source_code_to_node)
            verify_reconciliation(stats)
            edges.insert(0, "hs17_product_code", product_code)
            edges.insert(0, "year", year)
            edge_frames.append(edges)
            annual_rows.append(
                {
                    "year": year,
                    "source_rows": stats["input_rows"],
                    "source_value_thousand_usd": stats[
                        "input_trade_value_thousand_usd"
                    ],
                    "inter_node_rows": stats["inter_node_rows"],
                    "inter_node_edges": stats["inter_node_edges"],
                    "inter_node_value_thousand_usd": stats[
                        "inter_node_trade_value_thousand_usd"
                    ],
                    "within_node_rows_excluded": stats[
                        "within_node_rows_excluded"
                    ],
                    "within_node_value_thousand_usd": stats[
                        "within_node_trade_value_thousand_usd"
                    ],
                    "unmapped_rows": stats["unmapped_rows"],
                    "unmapped_value_thousand_usd": stats[
                        "unmapped_trade_value_thousand_usd"
                    ],
                    "unmapped_source_codes": ";".join(
                        item["source_code"] for item in stats["unmapped_source_codes"]
                    ),
                }
            )

    panel = pd.concat(edge_frames, ignore_index=True).sort_values(
        ["year", "origin_node", "destination_node"]
    )
    annual = pd.DataFrame(annual_rows)
    output_dir.mkdir(parents=True, exist_ok=True)
    panel.to_csv(panel_path, index=False, float_format="%.6f")
    crosswalk.to_csv(crosswalk_path, index=False)
    annual.to_csv(annual_path, index=False, float_format="%.6f")

    manifest = {
        "schema_version": "baci-40node-product-panel-v1",
        "source": "CEPII BACI",
        "source_url": SOURCE_URL,
        "source_release": "HS17_V202601",
        "source_archive": baci_path.name,
        "source_archive_sha256": baci_hash,
        "source_retrieved_at": source_note.get("retrieved_at"),
        "product": {
            "hs_revision": "HS17",
            "hs6_code": product_code,
            "description": product_name,
            "selection_rationale": PRODUCT_SELECTION_RATIONALE,
        },
        "years": list(YEARS),
        "geography": geography,
        "crosswalk_file": crosswalk_path.name,
        "crosswalk_rows": int(len(crosswalk)),
        "crosswalk_sha256": sha256(crosswalk_path),
        "panel_file": panel_path.name,
        "panel_sha256": sha256(panel_path),
        "annual_reconciliation_file": annual_path.name,
        "annual_reconciliation_sha256": sha256(annual_path),
        "trade_measure": "BACI v, thousands of current USD, reconciled bilateral flow",
        "edge_measure": "sum of contributing country-pair BACI values",
        "production_capacity_demand_rule": (
            "Not observed or inferred from trade; remains outside this data panel."
        ),
        "absent_row_rule": (
            "BACI stores positive flows only. An absent row is not converted into "
            "an assumed measured zero."
        ),
        "aggregation_rule": (
            "Map each directed exporter-importer row once; aggregate by year and "
            "directed node pair; exclude same-node flows from inter-node edges and "
            "report them separately; do not add mirrored Comtrade reports."
        ),
        "annual_reconciliation": annual_rows,
    }
    manifest_path.write_text(
        json.dumps(manifest, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )
    return panel_path, crosswalk_path, annual_path, manifest_path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baci-zip", type=Path, default=DEFAULT_BACI)
    parser.add_argument("--product", default="270900")
    parser.add_argument(
        "--output-dir", type=Path, default=ROOT / "data" / "prototype"
    )
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()
    for path in run_panel(
        args.baci_zip, args.output_dir, args.product, overwrite=args.overwrite
    ):
        print(f"Wrote {path}")


if __name__ == "__main__":
    main()
