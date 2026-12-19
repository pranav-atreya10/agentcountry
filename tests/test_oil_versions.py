"""Checks for the version 4 data files and for the planner with spare capacity placed by country."""
import csv
import json
import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
import build_oil_network as b
import build_oil_versions as v
from oil_benchmark import benchmark, compare


class Versions(unittest.TestCase):
    def test_each_version_replaces_only_what_it_says(self):
        rows = pd.DataFrame({"v": [500.0] * 3 + [50.0] * 3, "q": [1000.0] * 3 + [1000.0, 10.0, None]})
        out = b.screen_quantities(rows)
        self.assertEqual(v.tonnes_for(out, "reported").tolist(), [1000.0] * 4 + [10.0, 0.0])
        self.assertEqual(v.tonnes_for(out, "corrected").tolist(), [1000.0] * 3 + [100.0] * 3)
        self.assertEqual(v.tonnes_for(out, "low_only").tolist(), [1000.0] * 3 + [100.0, 10.0, 0.0])
        self.assertEqual(v.tonnes_for(out, "low_and_missing").tolist(), [1000.0] * 3 + [100.0, 10.0, 100.0])

    def test_impossible_exporters(self):
        flows = pd.DataFrame({"from_iso": ["A", "B"], "to_iso": ["B", "C"], "kbd": [1000.0, 2000.0]})
        made = pd.Series({"A": 600.0, "B": 400.0})          # A lacks 400 (allowed). B lacks 2000 - 400 - 1000 = 600
        self.assertEqual(v.impossible_exporters(flows, made), [{"country": "B", "unexplained_kbd": 600}])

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


def four(**settings):
    """A sells 10 to C and is disrupted. B sells 10 to D and may sell 10 to C. Goods already sent cover step 0."""
    return {"settings": {"stockDays": 0, "stepDays": 1000, "spare": 0, "exportHit": 0, "targetSpare": 1, "spareAt": None, **settings}, "ids": list("ABCD"), "demand": [0, 0, 10, 10],
            "production": [10, 10, 0, 0], "exportsOf": [10, 10, 0, 0], "importsOf": [0, 0, 10, 10], "target": 0, "shock": [1, 1, 1],
            "routes": [{"from": 0, "to": 2, "capacity": 20}, {"from": 1, "to": 3, "capacity": 20}, {"from": 1, "to": 2, "capacity": 20}]}


class Tables(unittest.TestCase):
    def test_published_tables_load_with_full_rows(self):
        for f in [*(ROOT / "regression").glob("*.csv"), *(ROOT / "data/oil_v4").glob("*.csv"), *(ROOT / "experiments/output").glob("*.csv")]:
            with f.open(newline="") as lines:
                rows = list(csv.reader(lines))
            self.assertEqual({len(r) for r in rows}, {len(rows[0])}, f.name)


class Planner(unittest.TestCase):
    def lost(self, sc):
        return round(benchmark(sc)["lost_million_barrels"], 4)

    def test_limits_by_hand(self):
        self.assertEqual(self.lost(four()), 20)                                   # 10 for 20 of demand, two steps
        self.assertEqual(self.lost(four(spareAt={"B": 5})), 10)                   # 15 for 20
        half = {**four(spareAt={"A": 4}), "shock": [.5, .5, .5]}
        self.assertEqual(self.lost(half), 6)                                      # A can make (10 + 4) x 0.5 = 7
        half["settings"]["targetSpare"] = 0
        self.assertEqual(self.lost(half), 10)                                     # only 5
        # B also uses 10 at home. With 50% spare it can make 30 but export only 15, so the export limit decides.
        self.assertEqual(self.lost({**four(spare=.5), "demand": [0, 10, 10, 10], "production": [10, 20, 0, 0]}), 10)

    def test_never_worse_than_the_simulation_with_version_4_settings(self):
        for where in ("even", "saudi", "middle_east"):
            for target in ("SAU", "RUS"):
                r = compare({"year": 2019, "target": target, "data": "low_only", "sellerRule": "gradual", "sellerStrength": 10,
                             "spareWhere": where, "spareShare": 0.03, "targetSpare": 0, "steps": 17})
                self.assertGreaterEqual(r["extra_from_no_coordination"], -1e-3, r)


if __name__ == "__main__":
    unittest.main()
