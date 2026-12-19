"""Aggregate one BACI HS6 product into the simulator's geographic nodes.

This is a data-ingestion prototype only. It does not create demand, production,
capacity, or any of the other simulation assumptions.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import subprocess
import zipfile
from pathlib import Path
from typing import Any

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BACI = ROOT / "data" / "raw" / "baci" / "BACI_HS17_V202601.zip"
SOURCE_URL = "https://www.cepii.fr/DATA_DOWNLOAD/baci/data/BACI_HS17_V202601.zip"
GEOGRAPHY_MEMBER = "simulation/js/geography.js"
COUNTRY_CODES_MEMBER = "country_codes_V202601.csv"
PRODUCT_CODES_MEMBER = "product_codes_HS17_V202601.csv"
CHUNK_SIZE = 250_000
ATTACHED_ARCHIVE_SHA256 = "48d83d818fbdf47ceebec2931355d3ed640b703b52637fd94664e368f51bb956"
ATTACHED_GEOGRAPHY_JS_SHA256 = "aaa776fe837a15fe3e43fba9115fc7b5227bdc66cd9d695cb41e43a490c48352"
WORKSPACE_GEOGRAPHY_SHA256 = "368314f2998e7a3a631ce2f562f4ba95fec55d88755de809669dbe5aa49f7a38"

# BACI's 202601 country table has no ISO2 code for Namibia. This reviewed
# one-record crosswalk is deliberately explicit rather than guessed by name.
ISO2_OVERRIDES = {"516": ("NA", "Namibia")}

NODE_EXPORT = r"""
const vm = require("node:vm");
const module = { exports: {} };
const context = { module, exports: module.exports };
context.globalThis = context;
vm.runInNewContext(require("node:fs").readFileSync(0, "utf8"), context);
const geography = module.exports;
const nodes = geography.nodes.map((node) => ({
  id: node.id,
  type: node.type,
  countries: node.countries,
  territories: node.territories
}));
process.stdout.write(JSON.stringify(nodes));
"""


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def parse_geography_js(source: bytes) -> list[dict[str, Any]]:
    try:
        result = subprocess.run(
            ["node", "-e", NODE_EXPORT],
            input=source.decode("utf-8"),
            text=True,
            capture_output=True,
            check=True,
        )
    except FileNotFoundError as error:
        raise RuntimeError("Node.js is required to read simulator geography") from error
    except subprocess.CalledProcessError as error:
        raise RuntimeError(f"Could not read simulator geography: {error.stderr.strip()}") from error
    return json.loads(result.stdout)


def mapping_from_nodes(nodes: list[dict[str, Any]]) -> dict[str, str]:
    code_to_node: dict[str, str] = {}
    for node in nodes:
        for code in node["countries"] + node["territories"]:
            if code in code_to_node:
                raise ValueError(f"Geography code {code} belongs to more than one node")
            code_to_node[code] = node["id"]
    return code_to_node


def geography_from_source(path: Path) -> tuple[dict[str, str], dict[str, Any]]:
    """Load node membership from the supplied simulator ZIP or extracted project."""
    if path.is_dir():
        source_path = path / GEOGRAPHY_MEMBER
        if not source_path.is_file():
            raise ValueError(f"{path} does not contain {GEOGRAPHY_MEMBER}")
        source = source_path.read_bytes()
        source_kind = "extracted_directory"
        archive_hash = None
    else:
        with zipfile.ZipFile(path) as archive:
            try:
                source = archive.read(GEOGRAPHY_MEMBER)
            except KeyError as error:
                raise ValueError(f"{path} does not contain {GEOGRAPHY_MEMBER}") from error
        source_kind = "zip_archive"
        archive_hash = sha256(path)

    nodes = parse_geography_js(source)
    if len(nodes) != 40:
        raise ValueError(f"Expected the attached 40-node geography, found {len(nodes)} nodes")
    if sum(node["type"] == "country" for node in nodes) != 19:
        raise ValueError("The attached geography must have 19 standalone country nodes")
    if sum(node["type"] == "region" for node in nodes) != 21:
        raise ValueError("The attached geography must have 21 regional nodes")

    code_to_node = mapping_from_nodes(nodes)
    return code_to_node, {
        "node_count": len(nodes),
        "country_nodes": sum(node["type"] == "country" for node in nodes),
        "region_nodes": sum(node["type"] == "region" for node in nodes),
        "geography_js_sha256": hashlib.sha256(source).hexdigest(),
        "geography_source_kind": source_kind,
        "geography_archive_sha256": archive_hash,
    }


def reconstructed_attached_geography() -> tuple[dict[str, str], dict[str, Any]]:
    """Recreate the inspected 40-node ZIP mapping without changing stale files."""
    # The live simulator moved to 40 nodes on 2026-12-19. This v1 panel stays tied to the
    # archived 38-node file, so it can still be rebuilt exactly.
    path = ROOT / "archive" / "simulator_v2_38_nodes" / "js" / "geography.js"
    actual_hash = sha256(path)
    if actual_hash != WORKSPACE_GEOGRAPHY_SHA256:
        raise ValueError(
            "The stale workspace geography changed; refusing to apply the recorded "
            "40-node membership delta"
        )
    source = path.read_bytes()
    nodes = parse_geography_js(source)
    if len(nodes) != 38:
        raise ValueError(f"Expected the recorded 38-node workspace base, found {len(nodes)}")
    mapping = mapping_from_nodes(nodes)
    if not (
        mapping.get("MN") == "EASIA"
        and mapping.get("KP") == "EASIA"
        and mapping.get("TW") == "EASIA"
        and "MN" not in next(node for node in nodes if node["id"] == "CASIA")["countries"]
    ):
        raise ValueError("Workspace geography no longer matches the inspected base mapping")

    mapping.update({"MN": "CASIA", "KP": "PRK", "TW": "TWN"})
    if len(mapping) != 243:
        raise ValueError(f"Expected 243 mapped country/territory codes, found {len(mapping)}")
    if len(set(mapping.values())) != 40:
        raise ValueError(f"Expected 40 nodes after applying the reviewed delta")
    return mapping, {
        "node_count": 40,
        "country_nodes": 19,
        "region_nodes": 21,
        "geography_archive_sha256": ATTACHED_ARCHIVE_SHA256,
        "geography_js_sha256": ATTACHED_GEOGRAPHY_JS_SHA256,
        "workspace_base_geography_sha256": actual_hash,
        "geography_source_kind": "reconstructed_from_inspected_attachment",
        "reviewed_membership_delta": [
            "MN: EASIA -> CASIA",
            "KP: EASIA -> standalone PRK",
            "TW: EASIA -> standalone TWN",
        ],
    }


def source_country_mapping(
    country_codes: pd.DataFrame, code_to_node: dict[str, str]
) -> tuple[dict[str, str | None], dict[str, dict[str, str | None]]]:
    """Map BACI numeric codes through ISO2 membership, with one reviewed exception."""
    code_to_node_id: dict[str, str | None] = {}
    details: dict[str, dict[str, str | None]] = {}
    for row in country_codes.itertuples(index=False):
        source_code = str(row.country_code)
        name = str(row.country_name)
        iso2 = None if pd.isna(row.country_iso2) else str(row.country_iso2).strip()
        if source_code in ISO2_OVERRIDES:
            override_iso2, expected_name = ISO2_OVERRIDES[source_code]
            if name != expected_name:
                raise ValueError(
                    f"BACI code {source_code} was expected to be {expected_name}, found {name}"
                )
            iso2 = override_iso2
        code_to_node_id[source_code] = code_to_node.get(iso2) if iso2 else None
        details[source_code] = {
            "name": name,
            "iso2": iso2,
            "node_id": code_to_node_id[source_code],
        }
    return code_to_node_id, details


def aggregate_rows(
    rows: pd.DataFrame,
    code_to_node: dict[str, str | None],
    country_details: dict[str, dict[str, str | None]],
) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Aggregate one year/product without adding mirror reports or internal flows."""
    required = {"t", "i", "j", "k", "v"}
    if not required.issubset(rows.columns):
        raise ValueError(f"Input rows must contain {sorted(required)}")
    if rows.duplicated(["t", "i", "j", "k"]).any():
        raise ValueError("Duplicate BACI year/exporter/importer/product row")
    if rows.empty:
        raise ValueError("No BACI rows were found for the requested year and product")

    values = pd.to_numeric(rows["v"], errors="raise")
    if not values.map(math.isfinite).all() or (values <= 0).any():
        raise ValueError("BACI trade values must be finite and strictly positive")

    data = rows.copy()
    data["i"] = data["i"].map(lambda value: str(int(value)))
    data["j"] = data["j"].map(lambda value: str(int(value)))
    unknown = (set(data["i"]) | set(data["j"])) - set(code_to_node)
    if unknown:
        raise ValueError(f"BACI country codes are missing metadata: {sorted(unknown)}")
    active_by_iso2: dict[str, list[str]] = {}
    for code in set(data["i"]) | set(data["j"]):
        iso2 = country_details[code]["iso2"]
        if iso2 and code_to_node[code] is not None:
            active_by_iso2.setdefault(iso2, []).append(code)
    ambiguous = {
        iso2: sorted(codes) for iso2, codes in active_by_iso2.items() if len(codes) > 1
    }
    if ambiguous:
        raise ValueError(f"Multiple active BACI country IDs map to one ISO2: {ambiguous}")
    data["origin_node"] = data["i"].map(code_to_node)
    data["destination_node"] = data["j"].map(code_to_node)

    unmapped_mask = data["origin_node"].isna() | data["destination_node"].isna()
    unmapped_codes = sorted(
        code
        for code in set(data.loc[unmapped_mask, "i"]) | set(data.loc[unmapped_mask, "j"])
        if code_to_node[code] is None
    )
    unmapped = data[unmapped_mask]
    mapped = data[~unmapped_mask].copy()
    intra_mask = mapped["origin_node"] == mapped["destination_node"]
    intra = mapped[intra_mask]
    inter = mapped[~intra_mask].copy()

    pair_counts = (
        inter[["origin_node", "destination_node", "i", "j"]]
        .drop_duplicates()
        .groupby(["origin_node", "destination_node"])
        .size()
        .rename("country_pair_count")
    )
    aggregated = (
        inter.groupby(["origin_node", "destination_node"], as_index=False)["v"]
        .sum()
        .rename(columns={"v": "trade_value_thousand_usd"})
        .join(pair_counts, on=["origin_node", "destination_node"])
        .sort_values(["origin_node", "destination_node"])
        .reset_index(drop=True)
    )
    stats = {
        "input_rows": int(len(data)),
        "input_trade_value_thousand_usd": float(data["v"].sum()),
        "inter_node_rows": int(len(inter)),
        "inter_node_trade_value_thousand_usd": float(inter["v"].sum()),
        "inter_node_edges": int(len(aggregated)),
        "unmapped_rows": int(len(unmapped)),
        "unmapped_trade_value_thousand_usd": float(unmapped["v"].sum()),
        "unmapped_source_codes": [
            {"source_code": code, **country_details[code]} for code in unmapped_codes
        ],
        "within_node_rows_excluded": int(len(intra)),
        "within_node_trade_value_thousand_usd": float(intra["v"].sum()),
        "within_node_source_codes": sorted(
            set(intra["i"].astype(str)) | set(intra["j"].astype(str))
        ),
    }
    return aggregated, stats


def run(
    baci_path: Path,
    geography_source: Path,
    year: int,
    product_code: str,
    output_path: Path | None = None,
    overwrite: bool = False,
) -> tuple[Path, Path]:
    """Build deterministic CSV and provenance manifest for one product-year."""
    if not product_code.isdigit() or len(product_code) != 6:
        raise ValueError("Product code must be a six-digit HS17 code")
    if output_path is None:
        output_path = (
            ROOT
            / "data"
            / "prototype"
            / f"baci_{year}_hs17_{product_code}_node_flows.csv"
        )
    output_path = output_path.resolve()
    manifest_path = output_path.with_suffix(".manifest.json")
    if output_path == manifest_path:
        raise ValueError("CSV and manifest paths must be different")
    if not overwrite and (output_path.exists() or manifest_path.exists()):
        raise FileExistsError(
            f"Output exists ({output_path} or {manifest_path}); use --overwrite to replace it"
        )

    source_note_path = baci_path.with_name(baci_path.name + ".source.json")
    if not source_note_path.exists():
        raise FileNotFoundError(f"Missing BACI provenance file: {source_note_path}")
    source_note = json.loads(source_note_path.read_text(encoding="utf-8"))
    actual_baci_hash = sha256(baci_path)
    if source_note.get("sha256") != actual_baci_hash:
        raise ValueError("BACI archive hash does not match its saved source record")

    code_to_node, geography = geography_from_source(geography_source)
    with zipfile.ZipFile(baci_path) as archive:
        countries = pd.read_csv(
            archive.open(COUNTRY_CODES_MEMBER),
            dtype={"country_code": "string", "country_iso2": "string"},
        )
        if countries["country_code"].duplicated().any():
            raise ValueError("BACI country metadata contains duplicate source IDs")
        products = pd.read_csv(
            archive.open(PRODUCT_CODES_MEMBER),
            dtype={"code": "string"},
        )
        product_matches = products[products["code"].str.zfill(6) == product_code]
        if len(product_matches) != 1:
            raise ValueError(f"Expected one product description for HS17 {product_code}")
        product_name = str(product_matches.iloc[0]["description"])
        source_code_to_node, country_details = source_country_mapping(countries, code_to_node)

        member = f"BACI_HS17_Y{year}_V202601.csv"
        if member not in archive.namelist():
            raise ValueError(f"BACI archive has no year {year}")
        selected: list[pd.DataFrame] = []
        seen_rows: set[tuple[int, int, str, int]] = set()
        for chunk in pd.read_csv(
            archive.open(member),
            usecols=["t", "i", "j", "k", "v"],
            dtype={"k": "string"},
            chunksize=CHUNK_SIZE,
        ):
            subset = chunk[(chunk["t"] == year) & (chunk["k"] == product_code)]
            if subset.empty:
                continue
            keys = zip(subset["t"], subset["i"], subset["j"], subset["k"])
            for raw_key in keys:
                key = (int(raw_key[0]), int(raw_key[1]), str(raw_key[2]), int(raw_key[3]))
                if key in seen_rows:
                    raise ValueError(f"Duplicate BACI row encountered: {key}")
                seen_rows.add(key)
            selected.append(subset)

    if not selected:
        raise ValueError(f"No BACI rows found for {year}, HS17 {product_code}")
    raw_rows = pd.concat(selected, ignore_index=True)
    aggregated, stats = aggregate_rows(raw_rows, source_code_to_node, country_details)
    output = aggregated.copy()
    output.insert(0, "hs17_product_code", product_code)
    output.insert(0, "year", year)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output.to_csv(output_path, index=False, float_format="%.6f")

    manifest = {
        "prototype": "baci-40-node-aggregation-v1",
        "source": "CEPII BACI",
        "source_url": SOURCE_URL,
        "source_version": "HS17_V202601",
        "source_archive": baci_path.name,
        "source_archive_sha256": actual_baci_hash,
        "source_retrieved_at": source_note.get("retrieved_at"),
        "year": year,
        "hs_revision": "HS17",
        "hs6_product_code": product_code,
        "product_description": product_name,
        "input_measure": "BACI v, thousands of current USD, reconciled bilateral flow",
        "output_measure": "sum of country-level BACI flows, thousands of current USD",
        "geography": geography,
        "aggregation_rule": (
            "Sum each unique exporter-importer-product-year BACI row once by directed "
            "origin_node,destination_node; do not add importer mirror reports; omit "
            "same-node flows from inter-node edges and report them separately."
        ),
        "absent_row_rule": (
            "No row is emitted for an absent flow. An absent row is not converted into "
            "an assumed measured zero."
        ),
        "capacity_rule": "No production, demand, inventory, spare capacity, or route capacity inferred.",
        "output_csv": output_path.name,
        **stats,
    }
    manifest_path.write_text(
        json.dumps(manifest, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )
    return output_path, manifest_path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baci-zip", type=Path, default=DEFAULT_BACI)
    parser.add_argument(
        "--geography-source",
        required=True,
        type=Path,
        help="The authoritative simulator ZIP or extracted project directory",
    )
    parser.add_argument("--year", type=int, default=2024)
    parser.add_argument("--product", default="270900", help="Six-digit HS17 product code")
    parser.add_argument(
        "--output",
        type=Path,
        default=None,
    )
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()
    csv_path, manifest_path = run(
        args.baci_zip,
        args.geography_source,
        args.year,
        args.product,
        args.output,
        args.overwrite,
    )
    print(f"Wrote {csv_path}")
    print(f"Wrote {manifest_path}")


if __name__ == "__main__":
    main()
