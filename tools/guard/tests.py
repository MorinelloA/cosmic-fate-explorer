"""The guard has to refuse whenever it can't tell. These tests need neither AnTT nor Rattle:  python3 tools/guard/tests.py"""

import contextlib
import io
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.dont_write_bytecode = True  # The guard would refuse the files that Python writes.

import common
import kernel
import proofs
import statements
from common import Fault

CLEAN = {
    "antt": {}, "arena": {}, "cache_write_failure": None, "caught": [], "exit_status": 0, "libraries": [], "limits": {},
    "modules": [{"came": "elaborated", "kernel_checked": True}], "only": None, "project": "", "seconds": 1, "started_over": False,
    "sums": {"admitted": 1, "libraries": 1, "modules": 1, "not_admitted": 0},
    "trust": {"assumed": [], "cached_with_natives": [], "clean": False, "native_answers": [], "native_extensions": ["nat"],
              "native_extensions_by_the_project_file": ["nat"], "native_operations": [], "native_warnings": [], "on_trust_by_module": []},
    "verdict": "accepted",
}


def quiet(function, *arguments):
    with contextlib.redirect_stdout(io.StringIO()):
        return function(*arguments)


class Guard(unittest.TestCase):
    def test_a_clean_report_passes(self):
        self.assertEqual(list(proofs.report_faults(CLEAN)), [])

    def test_a_report_may_not_say_less_or_more(self):
        for part in (CLEAN, CLEAN["trust"], CLEAN["sums"]):
            for field in [*part, "something_new"]:
                if field in ("antt", "arena", "clean", "libraries", "limits", "native_answers", "native_operations", "project",
                             "seconds", "started_over") and part is not CLEAN["sums"]:
                    continue  # Facts about the run that decide nothing
                changed = {**part, field: 7} if field == "something_new" else {key: part[key] for key in part if key != field}
                if part is CLEAN["sums"] and field == "not_admitted":
                    changed[field] = 1
                report = changed if part is CLEAN else {**CLEAN, next(key for key in ("trust", "sums") if CLEAN[key] is part): changed}
                with self.subTest(field=field):
                    self.assertTrue(list(proofs.report_faults(report)))

    def test_an_empty_report_is_refused(self):
        self.assertTrue(list(proofs.report_faults({})))

    def test_a_canary_has_to_be_caught_by_its_own_checks(self):
        found = [Fault("C5", ""), Fault("C7", "")]
        self.assertTrue(quiet(common.judge, "", found, {"C5", "C7"}))
        self.assertFalse(quiet(common.judge, "", [], {"C5", "C7"}), "it got through")
        self.assertFalse(quiet(common.judge, "", found[:1], {"C5", "C7"}), "one check stopped working")
        self.assertFalse(quiet(common.judge, "", found, {"C5"}), "one check catches what it shouldn't")
        self.assertFalse(quiet(common.judge, "", found), "an honest result was refused")

    def test_every_canary_has_to_be_there(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(common, "REPO", Path(folder).parent):
            Path(folder, "one").mkdir()
            self.assertEqual(quiet(common.planted, Path(folder), {"one"}), (True, ["one"]))
            self.assertEqual(quiet(common.planted, Path(folder), {"one", "two"}), (False, ["one"]), "a canary was removed")
            self.assertEqual(quiet(common.planted, Path(folder), set()), (False, []), "the guard doesn't know this one")

    def test_the_canaries_of_this_repository(self):
        self.assertTrue(common.planted(common.CANARIES / "proofs", proofs.FAKES)[0])
        self.assertTrue(common.planted(common.CANARIES / "programs", kernel.FAKES)[0])
        self.assertIn("\nclaim : ", (common.CANARIES / "proofs/weakened/reviewed.txt").read_text(encoding="utf-8"))

    def test_what_was_not_reviewed_is_refused(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(common, "REVIEWED", Path(folder)):
            file = Path(folder, "claim.txt")
            self.assertTrue(list(common.differences(file, "1 ≤ 2\n")), "there is no reviewed text")
            file.write_text("1 ≤ 2\n", encoding="utf-8")
            self.assertFalse(list(common.differences(file, "1 ≤ 2\n")))
            self.assertTrue(list(common.differences(file, "1 ≤ 3\n")), "one character is another")
            self.assertTrue(list(common.differences(file, "")), "the claim is gone")

    def test_only_proofs_and_bodies_may_change_freely(self):
        free = ["lemmas/Fractions.antt", "probe/proofs/Lib.antt", "proofs/Lib.antt", "src/lib.rt", "src/part/more.rt",
                "reviewed/contracts.txt", "reviewed/files.sha256", "reviewed/statements/a.b.txt"]  # The guard compares these itself.
        pinned = [".bazelrc", "REPO.bazel", "canaries/x/src/main.rt", "lemmas/more.rt", "probe/proofs/Guarantee.antt", "probe/src/main.rt",
                  "proofs/BUILD.bazel", "reviewed/.gitattributes", "reviewed/more.txt", "reviewed/statements/a.text",
                  "reviewed/statements/part/a.txt", "second/src/lib.rt", "specs/Lib.antt", "specs/__pycache__/a.antt", "src/more.antt", "src/more.bzl"]
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(common, "REPO", Path(folder)):
            for name in free + pinned:
                Path(folder, "kernel", name).parent.mkdir(parents=True, exist_ok=True)
                Path(folder, "kernel", name).touch()
            self.assertEqual([line.split("  kernel/")[1] for line in common.pinned_files().splitlines()], sorted(pinned))

    def test_a_link_is_refused(self):
        for name, target in [("tools/guard/filecmp", "../../docs"), ("kernel/lemmas/A.antt", "../../docs/a"), ("kernel/reviewed/statements", "../../docs"),
                             ("kernel/specs/gone", "nowhere"), ("toolchain", "docs")]:
            with self.subTest(name), self.repository() as folder:
                Path(folder, "docs").mkdir()
                Path(folder, "docs/a").write_text("a\n", encoding="utf-8")
                self.assertEqual(list(common.pin_faults()), [])
                if name == "toolchain":
                    Path(folder, "toolchain/Dockerfile").rename(Path(folder, "docs/Dockerfile"))
                    Path(folder, "toolchain").rmdir()
                Path(folder, name).parent.mkdir(parents=True, exist_ok=True)
                Path(folder, name).symlink_to(target)
                self.assertEqual([fault.check for fault in common.pin_faults()], ["C14"])

    def test_a_text_for_review_is_whole(self):
        def answer(*words, **_):
            hashed = "--hashes" in words
            text = ('-- content hash of "us.A": 1\n-- content hash of "std.B": 2\n-- content hash of the statement of "us.c": 3\n'
                    '-- content hash of "us.body": 4\n' if hashed
                    else f'"std.B" = 1\n\n{definition}\n\n-- a comment\n"us.c" : "us.A"\n\n')
            return mock.Mock(returncode=0, stderr="", stdout=f"{text}-- it rests on 1 other item; axioms: none\npassed\n")
        with mock.patch.object(statements, "run", answer):
            definition = '"us.A" = "std.B"'
            faults, text = proofs.second_opinion(Path("cache"), "us.c")
            self.assertEqual(faults, [])
            self.assertIn('\n\n-- a comment\nc : A\n\nA = B\n\nThese names in full:\n\nA is us.A\nB is std.B\nc is us.c\n\n'
                          'SHA-256 of the hashes of all 3 definitions beneath it: ', text)
            for definition in ('Sealed: "us.A" = "std.B"', '"us.A" : Type 0', '"us.A" : "us.B" = 1',
                               'sealed "us.A" : Sub (Type 0) ["us.A.@unfolding"]\n\n"us.A.@unfolding" = "std.B"'):
                with self.subTest(definition):
                    faults, text = proofs.second_opinion(Path("cache"), "us.c")
                    self.assertEqual(([fault.check for fault in faults], text), (["C14"], ""))

    def test_a_short_name_means_one_thing(self):
        _, text = statements.explained('"us.f" = λ x. "one.A" "two.A" "us.x" "us.g.@abbrev" "std.B"\n\n"us.g.@abbrev" = B1\n\n"us.x" = 1',
                                       '-- content hash of "us.f": 1 2\n', [], ["us.f"], "us.")
        self.assertEqual(text.partition("\n\nSHA")[0], 'f = λ x. "one.A" "two.A" "us.x" g B\n\n"us.x" = 1\n\ng = B1\n\n'
                                                       'These names in full:\n\nB is std.B\nf is us.f\ng is us.g.@abbrev')

    def test_a_character_or_a_text_hides_no_name(self):
        for literal in (r'\char "\""', r'\string "a\"b"', r'\string "\\"', r'\string ""', r'\string "\"us.g\""'):
            with self.subTest(literal):
                printed = f'"us.f" = {literal} "us.g"\n\n"us.g" = {literal} "std.A" "us.h"\n\n"std.A" = "std.B"\n\n"us.h" = 1'
                hashes = "".join(f'-- content hash of "{name}": 1\n' for name in ("std.A", "std.B", "std.C", "us.f", "us.g", "us.h"))
                faults, text = statements.explained(printed, hashes, [], ["us.f"], "us.")
                self.assertEqual(faults, [])
                self.assertIn(f"f = {literal} g\n\ng = {literal} A h\n\nh = 1\n\nThese names", text)
                self.assertIn("all 5 definitions", text)

    def test_another_toolchain_is_refused(self):
        answers = {"rev-parse": "", "status": "", "--check": ""}
        def run(*words, **_):
            return mock.Mock(returncode=0, stderr="", stdout=next(text for word, text in answers.items() if word in words))
        with mock.patch.object(common, "run", run), mock.patch.object(common, "differences", lambda *_: []):
            commit = common.re.search("RATTLE_COMMIT=(.*)", (common.REPO / "toolchain/Dockerfile").read_text(encoding="utf-8"))[1]
            for answers["rev-parse"], faults in [(commit, 0), ("", 1), ("0" * 40, 1), (commit[:10], 1)]:
                self.assertEqual(len(list(common.pin_faults())), faults, answers)

    LOG = """INFO: Analyzed target //probe:probe
ERROR: /k/BUILD.bazel:3:15: Checking the theorem of //:kernel failed: (Exit 1): rattle failed

error: `at_most` has goals that its tactic doesn't prove
 --> src/lib.rt:6:1
    goal returns-clause-exact, line 10 : A
ERROR: /k/probe/BUILD.bazel:3:14: Checking the theorem of //probe:probe failed: (Exit 1): rattle failed

error: `part::two` has goals that its tactic doesn't prove
  --> probe/src/main.rt:9:1
    goal returns-then-d-gt20-clause-small, line 33 : B where d = args.d
      goal a-remark, line 1 : C
    goal two-ends, line 13 : C → D
error: the two types differ
  --> probe/proofs/Guarantee.antt:19:13
Target //probe:probe failed to build
ERROR: Build did NOT complete successfully
    goal returns-clause-late, line 1 : D
"""

    def test_the_complaints_about_one_target(self):
        self.assertEqual(kernel.complaints(self.LOG, "//:kernel"), {"at_most returns-clause-exact"})
        self.assertEqual(kernel.complaints(self.LOG, "//probe"),
                         {"part-two returns-clause-small", "part-two two-ends", "probe/proofs/Guarantee.antt"})
        self.assertEqual(kernel.complaints(self.LOG, "//other"), set())

    def test_a_damage_counts_only_for_the_right_reason(self):
        class Bazel:
            """The honest contract says A. A build says what `answers` has for the damaged text."""
            log = ""
            def refusal(self, target):
                check, goals, self.contract = answers[Path(self.folder, "file").read_text(encoding="utf-8")]
                self.log = f"ERROR: Checking the theorem of {target}:{target[2:]} failed\nerror: `f` has goals\n" + goals
                return check and Fault(check, "")

        right = "    goal returns-clause-one, line 1 : A\n"
        wanted = {("C15", "//it", "f returns-clause-one")}
        damage = kernel.Damage("C15", "f is wrong", "file", "good", "bad", "//it")
        for reason, damages, answer, faults in [
            ("the clause fails", [damage], ("C2", right, "A"), []),
            ("nothing fails", [damage], (None, "", "A"), ["C15", "C15"]),
            ("something else fails", [damage], ("C2", "    goal overflow_mul, line 1 : A\n", "A"), ["C15", "C15"]),
            ("it doesn't compile", [damage], ("C0", right, "A"), ["C0", "C15"]),
            ("the contract is another one now", [damage], ("C2", right, "B"), ["C15", "C15"]),
            ("a damage for another check", [damage._replace(check="C10")], ("C2", right, "B"), ["C10", "C15"]),
            ("a damage to another target", [damage._replace(stops="//that")], ("C2", right, "A"), ["C15", "C15"]),
            ("there is no damage", [], None, ["C15"]),
        ]:
            with (self.subTest(reason), tempfile.TemporaryDirectory() as folder,
                  mock.patch.object(kernel, "contract_files", lambda bazel: getattr(bazel, "contract", "A"))):
                answers = {"bad": answer}
                bazel = Bazel()
                bazel.folder = Path(folder)
                Path(folder, "file").write_text("good", encoding="utf-8")
                found = quiet(lambda: list(kernel.damage_faults(bazel, damages, wanted)))
                self.assertEqual([fault.check for fault in found], faults, found)
                self.assertEqual(Path(folder, "file").read_text(encoding="utf-8"), "good", "the damage stays")

    def test_a_weaker_contract_and_a_weaker_claim(self):
        contract = kernel.Damage("C10", "the contract says less", "src/lib.rt", "good", "bad", "//probe")
        claim = kernel.Damage("C9", "the claim says less", "probe/src/main.rt", "good", "bad", "//probe")
        guarantee = "probe/proofs/Guarantee.antt"
        for damage, complaint, changed, faults in [
            (contract, "part-two two-ends", True, 0), (contract, "part-two two-ends", False, 2), (claim, guarantee, False, 0),
            (claim, guarantee, True, 2), (claim._replace(file=guarantee), guarantee, False, 2),
        ]:
            with (self.subTest(damage, changed=changed), tempfile.TemporaryDirectory() as folder,
                  mock.patch.object(kernel, "contract_files", mock.Mock(side_effect=["A", "B" if changed else "A"]))):
                Path(folder, damage.file).parent.mkdir(parents=True)
                Path(folder, damage.file).write_text("good", encoding="utf-8")
                bazel = mock.Mock(folder=Path(folder), log=self.LOG, refusal=lambda target: Fault("C2", ""))
                found = quiet(lambda: list(kernel.damage_faults(bazel, [damage], {(damage.check, "//probe", complaint)})))
                self.assertEqual(len(found), faults, found)

    def test_every_public_function_promises_something(self):
        parts = {"contract", "requires", "ensures", "ensures-as-written"}
        for exports, faults, functions in [
            ({f"f-{part}" for part in parts | {"ensures-one"}}, 0, {"f": ["one"]}),
            ({f"part-f-{part}" for part in parts | {"ensures-one", "ensures-two"}}, 0, {"part-f": ["one", "two"]}),
            ({f"f-{part}" for part in parts}, 1, {"f": []}),
            ({f"f-{part}" for part in parts | {"ensures-one", "ensures-value"}}, 1, {"f": ["one", "value"]}),
            ({f"f-{part}" for part in parts | {"ensures-one", "ensures-unnamed-2"}}, 1, {"f": ["one", "unnamed-2"]}),
            ({f"f-{part}" for part in parts | {"ensures-one"}} | {"Thing"}, 1, {"f": ["one"]}),
        ]:
            with self.subTest(exports), self.library(exports) as bazel:
                found = kernel.contracts(bazel)
                self.assertEqual((len(found[0]), found[1]), (faults, functions))

    def test_nothing_else_is_public(self):
        for line, faults in [
            ("pub fn f() -> u8 {", 0), ("pub mod part;", 0), ("pub(crate) fn g() {}", 0), ("fn public() {}", 0), ("    pub(super) const A: u8 = 1;", 0),
            ("pub static F: fn() = f;", 1), ("pub use std::cmp::max;", 1), ("pub const A: u8 = 1;", 1), ("pub struct A;", 1), ("pub", 1),
            ("hide!(pub A);", 1), ("macro_rules! hide {", 1), ("#[unsafe(no_mangle)]", 1), ('#[unsafe(export_name = "f")]', 1), ('pub extern "C" fn f() {}', 1),
        ]:
            with self.subTest(line), self.library({"f-contract", "f-ensures-one"}) as bazel:
                for name in ("part.rt", "more/part.rs"):
                    Path(bazel.folder, "src", name).write_text(f"//! Part\n{line}\n", encoding="utf-8")
                self.assertEqual([fault.check for fault in kernel.contracts(bazel)[0]], ["C10"] * 2 * faults)

    @contextlib.contextmanager
    def library(self, exports):
        """A build of a kernel that exports these names."""
        text = "--@ interface " + kernel.json.dumps({"exports": [{"spelling": name} for name in exports]})
        with (tempfile.TemporaryDirectory() as folder, mock.patch.object(kernel, "second_kernel", lambda *_: ([], "", "")),
              mock.patch.object(kernel, "explained", lambda *_: ([], "")),
              mock.patch.object(kernel, "contract_files", lambda _: {"Rattle-kernel-contracts.oantt": f"-- first\n{text}\n".encode()})):
            Path(folder, "src/more").mkdir(parents=True)
            Path(folder, "kernel.rti").touch()
            yield mock.Mock(folder=Path(folder), output=Path(folder), refusal=lambda _: None)

    @contextlib.contextmanager
    def repository(self):
        """An empty one with the pinned toolchain, whose hashes nobody compares."""
        with (tempfile.TemporaryDirectory() as folder, mock.patch.object(common, "REPO", Path(folder)),
              mock.patch.object(common, "differences", lambda *_: []),
              mock.patch.object(common, "run", lambda *_: mock.Mock(returncode=0, stdout="", stderr=""))):
            Path(folder, "toolchain").mkdir()
            Path(folder, "toolchain/Dockerfile").write_text("RATTLE_COMMIT=\n", encoding="utf-8")
            yield folder

    def test_a_reviewed_file_looks_like_what_it_is(self):
        with self.repository() as folder:
            self.assertEqual(list(common.pin_faults()), [])
            Path(folder, "kernel/src").mkdir(parents=True)
            Path(folder, "kernel/src/lib.rt").write_text("\t", encoding="utf-8")
            self.assertEqual(list(common.pin_faults()), [], "nobody has to read this one")
            for bad in ("\t", "\r", "\r\n", "\x0c", "\u00a0", "\u0430", "\u200b", "\u2028", "\u202e", "\ufffd"):
                Path(folder, "kernel/a.antt").write_text(f"a{bad}b\n", encoding="utf-8", newline="")
                with self.subTest(ascii(bad)):
                    self.assertEqual([fault.check for fault in common.pin_faults()], ["C14"])
            Path(folder, "kernel/a.antt").write_bytes(b"\xff")
            self.assertEqual([fault.check for fault in common.pin_faults()], ["C14"], "this isn't text")


if __name__ == "__main__":
    unittest.main()
