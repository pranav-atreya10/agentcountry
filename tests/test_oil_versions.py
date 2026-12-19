"""Checks for the version 4 data files and for the planner with spare capacity placed by country."""
import json
import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
import build_oil_network as b
import build_oil_versions as v
from oil_benchmark import compare


class Versions(unittest.TestCase):
    def test_each_version_replaces_only_what_it_says(self):
        rows = pd.DataFrame({"v": [500.0] * 3 + [50.0] * 3, "q": [1000.0] * 3 + [1000.0, 10.0, None]})
        out = b.screen_quantities(rows)
        self.assertEqual(v.tonnes_for(out, "reported").tolist(), [1000.0] * 4 + [10.0, 0.0])
        self.assertEqual(v.tonnes_for(out, "corrected").tolist(), [1000.0] * 3 + [100.0] * 3)
        self.assertEqual(v.tonnes_for(out, "low_only").tolist(), [1000.0] * 3 + [100.0, 10.0, 0.0])

    def test_fixed_label(self):
        row = {"grade": "no crude use", "use_jodi_kbd": 473.0, "balance_gap_kbd": 21.7}
        self.assertEqual(v.fixed_grade(row), "poor")
        self.assertEqual(v.fixed_grade({**row, "use_jodi_kbd": None}), "poor")            # exports exceed known supply
        self.assertEqual(v.fixed_grade({**row, "use_jodi_kbd": None, "balance_gap_kbd": 0.0}), "no crude use")
        self.assertEqual(v.fixed_grade({**row, "grade": "good"}), "good")


class Files(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.flows = pd.read_csv(v.OUT / "node_flows.csv")
        cls.balances = pd.read_csv(v.OUT / "node_balances.csv")

    def test_files_match_the_manifest(self):
        for name, digest in json.loads((v.OUT / "manifest.json").read_text())["outputs"].items():
            self.assertEqual(b.sha256(ROOT / name), digest, name)

    def test_corrected_equals_the_version_3_numbers(self):
        old = pd.read_csv(b.OUT / "node_flows.csv").set_index(["year", "from_node", "to_node"])["kbd"]
        new = self.flows[self.flows.version == "corrected"].set_index(["year", "from_node", "to_node"])["kbd"]
        self.assertLess((old - new).abs().max(), 1e-3)
        self.assertEqual(len(old), len(new))

    def test_only_the_wrong_labels_changed(self):
        old = pd.read_csv(b.OUT / "node_balances.csv").set_index(["year", "node"])["grade"]
        new = self.balances[self.balances.version == "corrected"].set_index(["year", "node"])["grade"]
        changed = set(old.index[old != new.reindex(old.index)])
        self.assertEqual(changed, {(2018, "TUR"), (2021, "WAFR"), (2022, "WAFR"), (2022, "CARIB"), (2024, "CARIB"), (2024, "OCEANIA")})

    def test_balance_identity_in_every_version(self):
        d = self.balances
        gap = d.production_eia_kbd + d.imports_baci_kbd - d.exports_baci_kbd - d.use_derived_kbd + d.balance_gap_kbd
        self.assertLess(gap.abs().max(), 0.001)

    def test_original_quantities_are_kept_next_to_the_replacements(self):
        new = pd.read_csv(v.OUT / "changed_quantities.csv")
        old = pd.read_csv(b.OUT / "replaced_quantities.csv")
        self.assertEqual(len(new), len(old))
        self.assertLess((new.reported_tonnes - old.reported_tonnes).abs().max(), 0.01)


class Planner(unittest.TestCase):
    def test_never_worse_than_the_simulation_with_version_4_settings(self):
        for where in ("even", "saudi", "middle_east"):
            for target in ("SAU", "RUS"):
                r = compare({"year": 2019, "target": target, "data": "low_only", "sellerRule": "gradual", "sellerStrength": 10,
                             "spareWhere": where, "spareShare": 0.03, "targetSpare": 0, "steps": 14})
                self.assertGreaterEqual(r["extra_from_no_coordination"], -1e-3, r)


if __name__ == "__main__":
    unittest.main()
