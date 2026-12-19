"""Small synthetic fixtures for the BACI-to-node aggregation rules."""
import sys
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from aggregate_baci_network import (
    aggregate_rows,
    reconstructed_attached_geography,
    source_country_mapping,
)
from build_baci_panel import verify_directed_edges, verify_reconciliation


class GeographyCrosswalk(unittest.TestCase):
    def test_namibia_missing_iso2_uses_explicit_reviewed_override(self):
        countries = pd.DataFrame(
            [
                ("516", "Namibia", pd.NA),
                ("490", "Other Asia, nes", pd.NA),
            ],
            columns=["country_code", "country_name", "country_iso2"],
        )
        code_to_node, details = source_country_mapping(
            countries, {"NA": "SAFR"}
        )
        self.assertEqual(code_to_node, {"516": "SAFR", "490": None})
        self.assertEqual(details["516"]["iso2"], "NA")

    def test_unknown_geographic_residual_stays_unmapped(self):
        countries = pd.DataFrame(
            [("490", "Other Asia, nes", pd.NA)],
            columns=["country_code", "country_name", "country_iso2"],
        )
        code_to_node, _ = source_country_mapping(countries, {"HK": "EASIA"})
        self.assertIsNone(code_to_node["490"])


class RegionalAggregation(unittest.TestCase):
    def setUp(self):
        self.mapping = {
            "156": "CHN",
            "8": "BALKAN",
            "191": "BALKAN",
            "642": "BALKAN",
            "999": None,
        }
        self.details = {
            code: {"name": code, "iso2": None, "node_id": node}
            for code, node in self.mapping.items()
        }

    def test_sums_member_flows_once_per_direction_and_excludes_internal_flow(self):
        rows = pd.DataFrame(
            [
                (2024, 156, 8, "270900", 10.0),
                (2024, 156, 191, "270900", 20.0),
                (2024, 8, 156, "270900", 3.0),
                (2024, 8, 191, "270900", 4.0),
                (2024, 156, 999, "270900", 5.0),
            ],
            columns=["t", "i", "j", "k", "v"],
        )
        aggregated, stats = aggregate_rows(rows, self.mapping, self.details)

        flows = {
            (row.origin_node, row.destination_node): row.trade_value_thousand_usd
            for row in aggregated.itertuples()
        }
        self.assertEqual(flows, {("BALKAN", "CHN"): 3.0, ("CHN", "BALKAN"): 30.0})
        self.assertEqual(stats["within_node_rows_excluded"], 1)
        self.assertEqual(stats["within_node_trade_value_thousand_usd"], 4.0)
        self.assertEqual(stats["unmapped_rows"], 1)
        self.assertEqual(stats["unmapped_trade_value_thousand_usd"], 5.0)
        self.assertEqual(stats["inter_node_rows"], 3)
        self.assertEqual(
            [item["source_code"] for item in stats["unmapped_source_codes"]], ["999"]
        )

    def test_duplicate_source_flow_is_rejected(self):
        rows = pd.DataFrame(
            [
                (2024, 156, 8, "270900", 10.0),
                (2024, 156, 8, "270900", 10.0),
            ],
            columns=["t", "i", "j", "k", "v"],
        )
        with self.assertRaisesRegex(ValueError, "Duplicate BACI"):
            aggregate_rows(rows, self.mapping, self.details)

    def test_conflicting_active_source_ids_are_rejected(self):
        rows = pd.DataFrame(
            [
                (2024, 156, 8, "270900", 10.0),
                (2024, 157, 8, "270900", 12.0),
            ],
            columns=["t", "i", "j", "k", "v"],
        )
        mapping = {**self.mapping, "157": "CHN"}
        details = {**self.details, "157": {"name": "China old code", "iso2": "CN"}}
        self.details["156"]["iso2"] = "CN"
        with self.assertRaisesRegex(ValueError, "Multiple active BACI"):
            aggregate_rows(rows, mapping, details)


class PanelIntegrity(unittest.TestCase):
    def test_reconstructed_geography_matches_reviewed_40_node_assignments(self):
        mapping, metadata = reconstructed_attached_geography()

        self.assertEqual(metadata["node_count"], 40)
        self.assertEqual(len(mapping), 243)
        self.assertEqual(len(set(mapping.values())), 40)
        self.assertEqual(
            {code: mapping[code] for code in ("US", "CN", "IN", "AU", "TW", "KP")},
            {
                "US": "USA",
                "CN": "CHN",
                "IN": "IND",
                "AU": "AUS",
                "TW": "TWN",
                "KP": "PRK",
            },
        )
        self.assertEqual(mapping["MN"], "CASIA")
        self.assertEqual(mapping["IT"], "SEUR")
        self.assertEqual(mapping["AR"], "SCONE")
        self.assertEqual(
            {code for code, node in mapping.items() if node == "EASIA"},
            {"HK", "MO"},
        )

    def test_directed_edges_are_reconciled_to_source_rows(self):
        rows = pd.DataFrame(
            [
                (2024, 156, 8, "270900", 10.0),
                (2024, 156, 191, "270900", 20.0),
                (2024, 8, 156, "270900", 3.0),
            ],
            columns=["t", "i", "j", "k", "v"],
        )
        mapping = {
            "156": "CHN",
            "8": "BALKAN",
            "191": "BALKAN",
        }
        details = {
            "156": {"name": "China", "iso2": "CN", "node_id": "CHN"},
            "8": {"name": "Albania", "iso2": "AL", "node_id": "BALKAN"},
            "191": {"name": "Croatia", "iso2": "HR", "node_id": "BALKAN"},
        }
        edges, _ = aggregate_rows(rows, mapping, details)

        verify_directed_edges(rows, edges, mapping)
        edges.loc[edges["origin_node"] == "CHN", "trade_value_thousand_usd"] += 1
        with self.assertRaisesRegex(AssertionError, "trade value differs"):
            verify_directed_edges(rows, edges, mapping)

    def test_annual_reconciliation_checks_both_rows_and_values(self):
        stats = {
            "input_rows": 6,
            "inter_node_rows": 3,
            "within_node_rows_excluded": 2,
            "unmapped_rows": 1,
            "input_trade_value_thousand_usd": 21.0,
            "inter_node_trade_value_thousand_usd": 12.0,
            "within_node_trade_value_thousand_usd": 7.0,
            "unmapped_trade_value_thousand_usd": 2.0,
        }
        verify_reconciliation(stats)

        stats["unmapped_rows"] = 2
        with self.assertRaisesRegex(AssertionError, "row counts"):
            verify_reconciliation(stats)
        stats["unmapped_rows"] = 1
        stats["unmapped_trade_value_thousand_usd"] = 3.0
        with self.assertRaisesRegex(AssertionError, "trade values"):
            verify_reconciliation(stats)


if __name__ == "__main__":
    unittest.main()
