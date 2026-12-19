"""Rule checks for Phase 1B. All numbers here are made up for testing."""
import hashlib
import sys
from unittest import mock
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import config as c
import config_v2 as v2
import phase1b_exposure as x
import phase1b_sample
import phase1b_universe as u
import run_phase1b


def importers(rows):
    return pd.DataFrame(rows, columns=["baci_usd_base", "usd_base", "usd_event"])


COMTRADE_TABLES = Path(__file__).resolve().parents[1] / "archive" / "phase1_original" / "validation"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class GuardOnInventedFiles(unittest.TestCase):
    """Tests check_nothing_changed itself on small invented files, so it runs in the public copy too."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = root = Path(folder.name)
        files = {"config.py": ("src", "A = 1\n"), "phase1_validation.md": ("reports", "report\n"),
                 "validation/events.csv": ("data", "id,value\nINVENTED,1\n"), "processed/base.csv": ("data", "id\nINVENTED\n")}
        for name, (live, text) in files.items():
            for path in (root / "archive" / name, root / live / name):
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text)
        (root / "archive" / "SHA256SUMS").write_text("".join(f"{sha(root / 'archive' / n)}  {n}\n" for n in files))
        (root / "lock").mkdir()
        (root / "src" / "config_v2.py").write_text("B = 2\n")
        (root / "lock" / "definition_v2.lock").write_text(f"date\n{sha(root / 'src' / 'config_v2.py')}  src/config_v2.py\n")
        r = run_phase1b
        for owner, name, value in ((r, "ARCHIVE", root / "archive"), (r.c, "ROOT", root), (r.c, "REPORTS", root / "reports"), (r.v2, "OUT", root / "lock")):
            patch = mock.patch.object(owner, name, value)
            patch.start()
            self.addCleanup(patch.stop)

    def test_untouched_files_pass(self):
        run_phase1b.check_nothing_changed()

    def test_every_kind_of_edit_is_caught(self):
        for name in ("archive/validation/events.csv", "data/validation/events.csv", "data/processed/base.csv",
                     "src/config.py", "reports/phase1_validation.md", "src/config_v2.py"):
            path = self.root / name
            old = path.read_text()
            path.write_text(old + "x")
            with self.subTest(name), self.assertRaises(RuntimeError):
                run_phase1b.check_nothing_changed()
            path.write_text(old)


class RealFiles(unittest.TestCase):
    def test_published_originals_and_locked_rules_unchanged(self):
        """Everything check_nothing_changed covers, except the Comtrade tables that may not be published."""
        archive = run_phase1b.ARCHIVE
        for line in (archive / "SHA256SUMS").read_text().splitlines():
            expected, name = line.split(maxsplit=1)
            if not name.removeprefix("./").startswith("validation/"):
                self.assertEqual(sha(archive / name), expected, name)
        root = archive.parents[1]
        for live, original in (("src/config.py", "config.py"), ("reports/phase1_validation.md", "phase1_validation.md"),
                               ("data/processed/strict_events.csv", "processed/strict_events.csv"),
                               ("data/processed/baseline_importers.csv", "processed/baseline_importers.csv")):
            self.assertEqual(sha(root / live), sha(archive / original), live)
        for line in (root / "data/phase1b/definition_v2.lock").read_text().splitlines()[1:]:
            expected, name = line.split(maxsplit=1)
            self.assertEqual(sha(root / name), expected, name)

    if COMTRADE_TABLES.is_dir():        # only on the student's computer: these tables may not be republished
        def test_private_comtrade_tables_unchanged_too(self):
            run_phase1b.check_nothing_changed()


class Rules(unittest.TestCase):

    def test_missing_importers_lower_the_worst_case_fall(self):
        s = u.sums(importers([(60, 60, 30)]), all_baci=100)
        self.assertAlmostEqual(s["fall"], 0.5)          # seen: 60 -> 30
        self.assertAlmostEqual(s["worst_fall"], 0.3)    # with 40 unseen and unchanged: 100 -> 70
        self.assertAlmostEqual(s["coverage"], 0.6)

    def test_no_recorded_baseline_gives_no_fall(self):
        s = u.sums(importers([(60, 0, 0)]), all_baci=100)
        self.assertIsNone(s["fall"])
        self.assertIsNone(s["worst_fall"])

    def event(self, importer_after, exporter_after=40.0, versions=None):
        """Seller 99 sells 20 to each of 5 buyers. Every country reports in HS 2017."""
        cols = u.comtrade.COLUMNS
        row = lambda rep, par, v: [rep, par, "010121", "H5", v, 1.0, False]
        m = {2018: [row(j, 99, 20.0) for j in range(1, 6)], 2019: [row(j, 99, importer_after) for j in range(1, 6)]}
        e = {2018: [row(99, 0, 100.0)], 2019: [row(99, 0, exporter_after)]}
        data = {(99, y, f): pd.DataFrame(src[y], columns=cols) for y in m for f, src in (("M", m), ("X", e))}
        old, u.comtrade.reporting_versions = u.comtrade.reporting_versions, lambda y: versions or {k: "H5" for k in [1, 2, 3, 4, 5, 99]}
        empty = pd.DataFrame(columns=["other", "hs17"])
        try:
            r = SimpleNamespace(event_id="T", phase1_id=None, event_year=2019, exporter="AAA", i=99, k=10121, hs17_code="010121")
            b = pd.DataFrame({"j": range(1, 6), "importer": list("abcde"), "v": [0.02] * 5})
            return u.evaluate(r, b, data, {"H4": empty, "H6": empty})[0]
        finally:
            u.comtrade.reporting_versions = old

    def test_both_books_fall(self):
        r = self.event(importer_after=8.0)
        self.assertEqual((r["first_rule_failed"], r["qualifies_v2"]), ("none", True))

    def test_importers_disagree_but_event_stays_in_sampling_frame(self):
        r = self.event(importer_after=19.0)
        self.assertEqual((r["first_rule_failed"], r["qualifies_v2"], r["frame"]), ("C2", False, True))

    def test_exporter_shows_no_fall(self):
        self.assertEqual(self.event(8.0, exporter_after=95.0)["first_rule_failed"], "C1")

    def test_exporter_that_never_reported_is_missing_not_failed(self):
        r = self.event(8.0, versions={k: "H5" for k in range(1, 6)})
        self.assertEqual(r["first_rule_failed"], "B1")

    def test_sample_leaves_out_original_events(self):
        f = pd.DataFrame({"frame": True, "phase1_id": ["E01"] * 5 + [None] * 40, "event_year": 2019,
                          "k": range(45), "i": 1})
        s = phase1b_sample.draw(f)
        self.assertEqual(len(s), v2.SAMPLE_SIZE)
        self.assertTrue(s["phase1_id"].isna().all())

    def test_exposure_by_hand(self):
        """Seller 1 collapses. Buyer 11 lost 50 tons and also buys from seller 2.

        Seller 2 sells 50 to buyer 11 and 50 to buyer 12, so its pressure is 50/100.
        Buyer 12 never bought from seller 1 and buys everything from seller 2: 1.0 x 0.5.
        Buyers 13-16 only make seller 1 large enough (at least 5 buyers).
        """
        rows = [(1, 11, 50), (2, 11, 50), (2, 12, 50)] + [(1, j, 10) for j in range(13, 17)]
        base = pd.DataFrame([(i, j, 7, 20_000.0, float(q)) for i, j, q in rows], columns=["i", "j", "k", "v", "q"])
        after = base[base["i"] != 1]
        out, hit = x.year_exposure(base, base, after, 2019)
        self.assertEqual(hit[["k", "i"]].values.tolist(), [[7, 1]])
        self.assertEqual(out["j"].tolist(), [12])
        self.assertAlmostEqual(out["exposure"].iloc[0], 0.5)


if __name__ == "__main__":
    unittest.main()
