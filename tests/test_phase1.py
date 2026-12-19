"""Rule checks using small made-up numbers. None of these numbers are results."""
import sys
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import events  # noqa: E402
import hs_codes  # noqa: E402
import validate  # noqa: E402

TABLES = {
    "H6": pd.DataFrame({"other": ["100001", "100002", "200000", "200000", "300009"],
                        "hs17": ["100000", "100000", "200000", "200001", "300000"]}),
    "H4": pd.DataFrame({"other": ["100000"], "hs17": ["100000"]}),
}


def rows(*items):
    return pd.DataFrame(items, columns=["reporterCode", "cmdCode", "primaryValue", "netWgt"])


class CodeMatching(unittest.TestCase):
    def test_clean_split_is_added_up(self):
        self.assertEqual(hs_codes.match("100000", "H6", TABLES),
                         hs_codes.Match(("100001", "100002"), "exact"))

    def test_changed_definition_is_partial(self):
        self.assertEqual(hs_codes.match("200000", "H6", TABLES).quality, "partial")

    def test_partial_needs_same_version_both_years(self):
        self.assertEqual(validate.usable_codes("200000", "H6", "H6", TABLES)[0].quality, "partial")
        self.assertEqual(validate.usable_codes("200000", "H5", "H6", TABLES)[0].quality, "none")


class CountryComparison(unittest.TestCase):
    def test_missing_report_is_not_zero(self):
        r = validate.compare_country(1, "100000", ({1: "H5"}, {}), (rows(), rows()), TABLES)
        self.assertEqual(r["status"], "not_reported")

    def test_no_row_from_a_reporting_country_is_zero(self):
        r = validate.compare_country(1, "100000", ({1: "H5"}, {1: "H5"}),
                                     (rows((1, "100000", 50.0, 5.0)), rows()), TABLES)
        self.assertEqual((r["usd_base"], r["usd_event"]), (50.0, 0.0))

    def test_missing_weight_is_unknown(self):
        self.assertIsNone(validate.total(rows((1, "100000", 50.0, None)), ("100000",))[1])


class Decision(unittest.TestCase):
    def test_statuses(self):
        self.assertEqual(validate.judge(0.9, 0.1, 0.0, 0.30), "confirmed")
        self.assertEqual(validate.judge(0.9, 0.1, 0.0, 0.29), "not_confirmed")
        self.assertEqual(validate.judge(0.4, 0.6, 0.0, 0.90), "insufficient_data")
        self.assertEqual(validate.judge(0.4, 0.1, 0.5, 0.90), "code_mapping_problem")
        self.assertEqual(validate.judge(0.9, 0.1, 0.0, None), "no_importer_baseline")


class EventRules(unittest.TestCase):
    def test_spike_is_rejected_and_steady_exporter_kept(self):
        def t(q, v):
            i = pd.MultiIndex.from_tuples([(1, 10), (1, 20)], names=["k", "i"])
            return pd.DataFrame({"q": q, "v": v, "buyers": 9}, index=i)
        base, after = t([100.0, 100.0], [20000.0, 20000.0]), t([40.0, 40.0], [8000.0, 8000.0])
        found = events.find_strict_events(t([100.0, 10.0], [1.0, 1.0]), base, after, 2019)
        self.assertEqual(found["i"].tolist(), [10])


if __name__ == "__main__":
    unittest.main()
