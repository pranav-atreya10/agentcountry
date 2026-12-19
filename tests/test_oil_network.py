"""Checks for the physical oil network and the coordination benchmark."""
import json
import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
import build_oil_network as b
from oil_benchmark import benchmark, compare


class Screening(unittest.TestCase):
    def test_bad_and_missing_quantities_are_replaced_at_the_median_price(self):
        rows = pd.DataFrame({"v": [500.0, 500.0, 500.0, 50.0, 50.0, 50.0], "q": [1000.0, 1000.0, 1000.0, 1000.0, 10.0, None]})
        out = b.screen_quantities(rows)          # median price = 0.5 thousand USD a tonne
        self.assertEqual(out["reason"].tolist(), ["", "", "", "implied price too low", "implied price too high", "quantity missing"])
        self.assertEqual(out["tonnes"].tolist(), [1000.0] * 3 + [100.0] * 3)

    def test_grades(self):
        self.assertEqual([b.grade(g, c) for g, c in ((0.1, 1), (-0.2, 1), (0.5, 1), (0.0, 0.5), (None, 1))],
                         ["good", "fair", "poor", "unchecked", "unchecked"])


class Outputs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.manifest = json.loads((b.OUT / "manifest.json").read_text())
        cls.flows = pd.read_csv(b.OUT / "node_flows.csv")
        cls.balances = pd.read_csv(b.OUT / "node_balances.csv")

    def test_files_match_the_manifest_and_the_live_geography(self):
        for name, digest in self.manifest["outputs"].items():
            self.assertEqual(b.sha256(ROOT / name), digest, name)
        self.assertEqual(b.sha256(ROOT / "simulation/js/geography.js"), self.manifest["geography_sha256"])

    def test_node_balance_identity(self):
        d = self.balances
        left = d.production_eia_kbd + d.imports_baci_kbd - d.exports_baci_kbd
        self.assertLess((left - (d.use_derived_kbd - d.balance_gap_kbd)).abs().max(), 0.001)

    def test_value_matches_the_earlier_panel_except_for_taiwan(self):
        """Two separate programs must agree on trade value wherever Taiwan is not involved."""
        old = pd.read_csv(ROOT / "data/prototype/baci_2017_2024_hs17_270900_40node_flows.csv")
        old = old.set_index(["year", "origin_node", "destination_node"])["trade_value_thousand_usd"]
        new = self.flows[(self.flows.from_node != "TWN") & (self.flows.to_node != "TWN")].set_index(["year", "from_node", "to_node"])["value_thousand_usd"]
        self.assertEqual(set(old.index), set(new.index))
        self.assertLess((old - new).abs().max(), 0.01)


class Benchmark(unittest.TestCase):
    def test_four_node_example_worked_by_hand(self):
        # A sold 10 to C and stops. B sells 10 to D and may sell to C. Goods already sent cover step 0.
        # Afterwards 10 units a step must serve 20 of demand: 10 short a step, and the fairest split is half each.
        sc = {"settings": {"stockDays": 0, "stepDays": 1000, "spare": 0, "exportHit": 1}, "ids": list("ABCD"), "demand": [0, 0, 10, 10],
              "production": [10, 10, 0, 0], "exportsOf": [10, 10, 0, 0], "importsOf": [0, 0, 10, 10], "target": 0, "shock": [1, 1, 1],
              "routes": [{"from": 0, "to": 2, "capacity": 10}, {"from": 1, "to": 3, "capacity": 10}, {"from": 1, "to": 2, "capacity": 10}]}
        best = benchmark(sc)
        self.assertAlmostEqual(best["lost_million_barrels"], 20, places=4)
        self.assertAlmostEqual(best["worst_monthly_share"], 0.5, places=4)

    def test_the_planner_is_never_worse_than_the_simulation(self):
        for target in ("SAU", "RUS", "MEX"):
            for switching, stock in ((0, 0), (0.6, 15)):
                r = compare({"year": 2019, "target": target, "switching": switching, "stockDays": stock, "steps": 16})
                self.assertGreaterEqual(r["extra_from_no_coordination"], -1e-3, r)


if __name__ == "__main__":
    unittest.main()
