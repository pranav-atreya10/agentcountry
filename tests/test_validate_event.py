"""Checks the validation arithmetic on made-up numbers. No real event is used here."""
import sys
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from oil_benchmark import load_scenario
from validate_event import missing_fields, node_change, predicted_change, score, verdict


class Validation(unittest.TestCase):
    def test_an_empty_event_is_refused(self):
        self.assertIn("target", missing_fields({"name": "x"}))

    def test_change_and_score_by_hand(self):
        monthly = pd.DataFrame({"a": [100.0, 50.0, 300.0], "b": [80.0, 40.0, 300.0]}, index=["X1", "X2", "Y1"])
        t = node_change(monthly, {"X1": "X", "X2": "X", "Y1": "Y"}, ["a"], ["b"])
        self.assertAlmostEqual(t.loc["X", "observed"], -0.2)
        t["zero"], t["exact"] = 0.0, t["observed"]
        errors = score(t, ["zero", "exact"])
        self.assertAlmostEqual(errors["zero"], 0.2 * 150 / 450)
        self.assertEqual(errors["exact"], 0)

    def test_pass_rule(self):
        self.assertTrue(verdict({"model": 0.89, "proportional": 1.0, "nothing_changes": 1.2}))
        self.assertFalse(verdict({"model": 0.95, "proportional": 1.0, "nothing_changes": 1.2}))

    def test_without_switching_the_loss_is_the_suppliers_share(self):
        settings = {"year": 2019, "target": "MEX", "switching": 0, "spare": 0, "homePriority": 0, "shockPath": [0, 0.3, 0], "steps": 3}
        sc = load_scenario(settings)
        change = predicted_change(sc, 1)
        for i, node in enumerate(sc["ids"]):
            bought = sum(r["flow"] for r in sc["routes"] if r["to"] == i and r["from"] == sc["target"])
            if sc["importsOf"][i] > 1 and node != "MEX":
                self.assertAlmostEqual(change[node], -0.3 * bought / sc["importsOf"][i], places=3, msg=node)


if __name__ == "__main__":
    unittest.main()
