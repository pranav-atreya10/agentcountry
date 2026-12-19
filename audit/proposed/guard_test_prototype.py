"""Prototype: tests the guard itself on small invented files, so it needs nothing private.
Run: .venv/bin/python audit/proposed/guard_test_prototype.py src
"""
import hashlib, sys, tempfile, unittest
from pathlib import Path
from unittest import mock
sys.path.insert(0, sys.argv.pop(1))
import run_phase1b as r
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()

class Guard(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup); root = Path(self.tmp.name)
        self.archive, self.root = root / "archive", root
        files = {"config.py": "A = 1\n", "phase1_validation.md": "report\n", "validation/events.csv": "id,value\nINVENTED,1\n", "processed/base.csv": "id\nINVENTED\n"}
        for name, text in files.items():
            for p in (self.archive / name, {"config.py": root / "src" / name, "phase1_validation.md": root / "reports" / name}.get(name, root / "data" / name)):
                p.parent.mkdir(parents=True, exist_ok=True); p.write_text(text)
        (self.archive / "SHA256SUMS").write_text("".join(f"{sha(self.archive / n)}  {n}\n" for n in files))
        (root / "lock").mkdir(); (root / "src/config_v2.py").write_text("B = 2\n")
        (root / "lock/definition_v2.lock").write_text(f"date\n{sha(root / 'src/config_v2.py')}  src/config_v2.py\n")
        for obj, name, value in ((r, "ARCHIVE", self.archive), (r.c, "ROOT", root), (r.c, "REPORTS", root / "reports"), (r.v2, "OUT", root / "lock")):
            p = mock.patch.object(obj, name, value); p.start(); self.addCleanup(p.stop)
    def test_untouched_files_pass(self): r.check_nothing_changed()
    def test_every_kind_of_edit_is_caught(self):
        for name in ("archive/validation/events.csv", "data/validation/events.csv", "src/config.py", "src/config_v2.py"):
            p = self.root / name; old = p.read_text(); p.write_text(old + "x")
            with self.subTest(name), self.assertRaises(RuntimeError): r.check_nothing_changed()
            p.write_text(old)
unittest.main()
