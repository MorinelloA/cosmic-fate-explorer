"""The guard has to refuse whenever it can't tell. These tests need neither AnTT nor Rattle:  python3 tools/guard/tests.py"""

import contextlib
import io
import json
import re
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.dont_write_bytecode = True  # The guard would refuse the files that Python writes.

import common
import data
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
        nowhere = Path("nowhere")
        self.assertEqual(kernel.complaints(self.LOG, "//:kernel", nowhere), {"at_most returns-clause-exact"})
        self.assertEqual(kernel.complaints(self.LOG, "//probe", nowhere),
                         {"part-two returns-clause-small", "part-two two-ends", "probe/proofs/Guarantee.antt"})
        self.assertEqual(kernel.complaints(self.LOG, "//other", nowhere), set())

    def test_an_error_in_a_proof_by_hand_leaves_its_goal_open(self):
        proofs = ("from A use b\n\nmod _ where\n\n-- a comment\npub part-two-returns-clause-small {l} : goal {l}\n"
                  "part-two-returns-clause-small known =\n    wrong known\n\nhelper : A\nhelper = b\n\npub f-returns : goal\nf-returns = b\n")
        for line, complaint in [(6, "part-two returns-clause-small"), (8, "part-two returns-clause-small"), (9, "part-two returns-clause-small"),
                                (11, "helper"), (13, "f returns"), (14, "f returns"), (1, "from"), (3, "mod")]:
            with self.subTest(line=line), tempfile.TemporaryDirectory() as folder:
                Path(folder, "proofs").mkdir()
                Path(folder, "proofs/Lib.antt").write_text(proofs, encoding="utf-8")
                log = f"ERROR: Checking the theorem of //:kernel failed\nerror: it has no field `a`\n  --> proofs/Lib.antt:{line}:5\n"
                self.assertEqual(kernel.complaints(log, "//:kernel", Path(folder)), {"proofs/Lib.antt", complaint})
                for hidden in ("{-\nf-returns\n-}\n", 'text = "\nf-returns\n"\n'):
                    Path(folder, "proofs/Lib.antt").write_text(hidden * 9 + proofs, encoding="utf-8")
                    self.assertEqual(kernel.complaints(log, "//:kernel", Path(folder)), {"proofs/Lib.antt"}, "only looks like a name")

    def test_a_damage_counts_only_for_the_right_reason(self):
        class Bazel:
            """The honest contract says A. A build says what `answers` has for the damaged text."""
            log = ""
            def refusal(self, target):
                check, goals, self.contract = answers[Path(self.folder, "src/lib.rt").read_text(encoding="utf-8")]
                self.log = f"ERROR: Checking the theorem of {target}:{target[2:]} failed\nerror: `f` has goals\n" + goals
                return check and Fault(check, "")

        honest = {"src/lib.rt": "fn f()\n    ensures one { A }\n{\n    good\n}\n\nfn g()\n    ensures one { A }\n{\n    fine\n}\n", "f.antt": "f = good\n"}
        right = "    goal returns-clause-one, line 1 : A\n"
        wanted = {("C15", "//it", "f returns-clause-one")}
        damage = kernel.Damage("C15", "f is wrong", "src/lib.rt", "good", "bad", "//it")
        for reason, damages, answer, faults in [
            ("the clause fails", [damage], ("C2", right, "A"), []),
            ("nothing fails", [damage], (None, "", "A"), ["C15", "C15"]),
            ("something else fails", [damage], ("C2", "    goal overflow_mul, line 1 : A\n", "A"), ["C15", "C15"]),
            ("it doesn't compile", [damage], ("C0", right, "A"), ["C0", "C15"]),
            ("the contract is another one now", [damage], ("C2", right, "B"), ["C15", "C15"]),
            ("a damage for another check", [damage._replace(check="C10")], ("C2", right, "B"), ["C10", "C15"]),
            ("a damage to another target", [damage._replace(stops="//that")], ("C2", right, "A"), ["C15", "C15"]),
            ("there is no damage", [], None, ["C15"]),
            ("the proof is damaged, and not the body", [damage._replace(file="f.antt")], ("C2", right, "A"), ["C15", "C15"]),
            ("a new proof comes with it", [damage._replace(proof=("f.antt", "good", "bad"))], ("C2", right, "A"), ["C15", "C15"]),
            ("another function is damaged", [damage._replace(old="fine")], ("C2", right, "A"), ["C15", "C15"]),
            ("the header is damaged, and not the body", [damage._replace(old="f()", new="f(a: u8)")], ("C2", right, "A"), ["C15", "C15"]),
        ]:
            with (self.subTest(reason), tempfile.TemporaryDirectory() as folder,
                  mock.patch.object(kernel, "contract_files", lambda bazel: getattr(bazel, "contract", "A"))):
                answers = {honest["src/lib.rt"].replace(one.old, one.new): answer for one in damages}
                bazel = Bazel()
                bazel.folder = Path(folder)
                Path(folder, "src").mkdir()
                for name, text in honest.items():
                    Path(folder, name).write_text(text, encoding="utf-8")
                found = quiet(lambda: list(kernel.damage_faults(bazel, damages, wanted)))
                self.assertEqual([fault.check for fault in found], faults, found)
                self.assertEqual(Path(folder, "src/lib.rt").read_text(encoding="utf-8"), honest["src/lib.rt"], "the damage stays")

    def test_what_a_damage_changes(self):
        source = """const K: u8 = 1;

/// Returns its argument
fn f(a: u8) -> u8
    ensures { result ≡ a }
{
    let b = a;

    b
}

// ---- Another part

#[inline]
pub fn g<level i>(
    a: u8,
) -> u8
where
    i >= 1,
    ensures {
        result ≡ 3
    }
{
    3
}
"""
        body, header, neither = ("f", "body"), ("f", "header"), ("", "")
        damage = kernel.Damage("C15", "", "src/lib.rt", "", "", "//it")
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, "src/lib.rt")
            path.parent.mkdir()
            path.write_text(source, encoding="utf-8")
            for old, new, place in [
                ("b = a", "b = 0", body), ("\n    b\n", "\n    0\n", body), ("    let b = a;\n\n    b", "    0", body), ("{\n    let b", "{\n    let c", body),
                ("    3\n", "    4\n", ("g", "body")), ("result ≡ a", "result ≡ 0", header), ("    ensures { result ≡ a }\n", "", header),
                ("(a: u8)", "(a: u16)", header), ("        result ≡ 3", "        result ≡ 4", ("g", "header")), ("i >= 1", "i >= 2", ("g", "header")),
                ("K: u8 = 1", "K: u8 = 2", neither), ("const K", "static K", neither), ("its argument", "nothing", neither), ("fn f", "fn h", neither),
                ("    3\n}", "    3", neither), ("    3\n", "    3\n}\n\nfn h() -> u8\n{\n    4\n", neither), ("    3\n", "4\n", neither),
                ("ensures { result ≡ a }\n{\n    let b = a;", "{\n    let b = 0;", neither), ("#[inline]", "", neither), ("no such text", "", neither),
                ("    b\n}\n\n// ---- Another", "    0\n}\n\n// ---- The other", neither),
                (source[:source.index("= a;")], source[:source.index("= a;")].replace("1", "2").replace("let b", "let c"), neither),
            ]:
                with self.subTest(old, new=new):
                    self.assertEqual(damage._replace(old=old, new=new).place(Path(folder)), place)
            for odd in ("fn f() -> u8\n    ensures\n{\n    a ≡ a\n}\n{\n    3\n}\n", "fn f() -> u8\n    ensures\n{\n    a ≡ a\n}\n// then\n    { 3 }\n",
                        "fn f() -> u8\n    ensures\n{\n    a ≡ a\n} {\n    3\n}\n", "fn f() -> u8\n    ensures\n{\n    a ≡ a\n}\n/* */ {\n    3\n}\n",
                        "fn f() -> u8\n    ensures\n{\n    a ≡ a\n}\nensures one { 3 ≡ 3 }\n{\n    3\n}\n",
                        "fn  f() -> u8\n{\n    a ≡ a\n}\n", "    fn f() -> u8\n{\n    a ≡ a\n}\n", "fn f() -> u8 { a ≡ a }\n"):
                with self.subTest(odd):
                    path.write_text(odd, encoding="utf-8")
                    self.assertEqual(damage._replace(old="a ≡ a", new="a ≡ a + 1").place(Path(folder)), neither, "is this a contract or a body?")
            path.write_text("fn f() -> u8 { 3 }\nfn g()\n{\n    a ≡ a\n}\n", encoding="utf-8")
            self.assertEqual(damage._replace(old="a ≡ a", new="a ≡ a + 1").place(Path(folder)), ("g", "body"), "this isn't in f")
            for name, function in [("src/main.rt", "f"), ("src/part.rt", "part-f"), ("canaries/x/src/part/more.rt", "part-more-f")]:
                Path(folder, name).parent.mkdir(parents=True, exist_ok=True)
                Path(folder, name).write_text(source, encoding="utf-8")
                self.assertEqual(damage._replace(file=name, old="b = a", new="b = 0").place(Path(folder)), (function, "body"))
            path.write_text(source.replace("\nfn f", "\npub(crate) fn f").replace("\n#[inline]\npub fn g", "\npub(crate) fn g"), encoding="utf-8")
            for old, new, place in [("b = a", "b = 0", body), ("result ≡ a", "result ≡ 0", header), ("    3\n", "    4\n", ("g", "body")),
                                    ("pub(crate) fn f", "fn f", neither)]:
                with self.subTest("for the crate only", old=old):
                    self.assertEqual(damage._replace(old=old, new=new).place(Path(folder)), place)

    def test_a_damage_with_its_proof(self):
        damage = kernel.Damage("C10", "the claim says less", "lib.rt", "a claim", "a weak claim", "//probe", ("Lib.antt", "a proof", "another proof"))
        same_file = damage._replace(proof=("lib.rt", "a proof", "another proof"))
        with tempfile.TemporaryDirectory() as folder:
            honest = {"lib.rt": "a claim, a proof", "Lib.antt": "a proof"}
            now = lambda: {name: Path(folder, name).read_text(encoding="utf-8") for name in honest}
            for name, text in honest.items():
                Path(folder, name).write_text(text, encoding="utf-8")
            with damage.done(Path(folder)):
                self.assertEqual(now(), {"lib.rt": "a weak claim, a proof", "Lib.antt": "another proof"})
            self.assertEqual(now(), honest)
            with same_file.done(Path(folder)):
                self.assertEqual(now(), {"lib.rt": "a weak claim, another proof", "Lib.antt": "a proof"})
            self.assertEqual(now(), honest)
            for wrong in (damage._replace(old="no claim"), damage._replace(proof=("Lib.antt", "no proof", "")), damage._replace(old="a")):
                with self.subTest(wrong), self.assertRaises(SystemExit), wrong.done(Path(folder)):
                    pass
                self.assertEqual(now(), honest)

    def test_the_examples_have_to_be_right(self):
        """This program says yes to everything but `quiet`."""
        for examples, exists, faults in [
            ("one = yes\ntwo = yes\n", True, 0), ("one = yes\ntwo = no\n", True, 1), ("quiet = yes\n", True, 1), ("quiet = yes\ntwo = yes\n", True, 1),
            ("one = yes\n", False, 1),
        ]:
            with self.subTest(examples, exists=exists), tempfile.TemporaryDirectory() as folder:
                Path(folder, "cli").mkdir()
                Path(folder, "cli/examples.txt").write_text(examples, encoding="utf-8")
                if exists:
                    Path(folder, "cli/cli").write_text("#!/bin/sh\nwhile read -r line; do [ $line = quiet ] || echo yes; done\n", encoding="utf-8")
                    Path(folder, "cli/cli").chmod(0o755)
                found = list(kernel.example_faults(mock.Mock(folder=Path(folder), output=Path(folder))))
                self.assertEqual([fault.check for fault in found], ["C13"] * faults, found)

    def test_every_function_has_to_be_damaged(self):
        wanted = kernel.wanted_complaints({"f": ["one", "two"]}, {"part-g": [], "h": ["three"]})
        self.assertEqual({(check, complaint) for check, _, complaint in wanted}, {
            ("C9", "probe/proofs/Guarantee.antt"), ("C9", "cli/proofs/Guarantee.antt"), ("C10", "f returns-clause-one"), ("C10", "f returns-clause-two"),
            ("C10", "f f-allowed"), ("C10", "f f-effects"), ("C10", "f f-ends"),
            ("C15", "f returns-clause-one"), ("C15", "f returns-clause-two"), ("C15", "part-g returns"), ("C15", "h returns-clause-three")})

    def test_a_weaker_contract_and_a_weaker_claim(self):
        contract = kernel.Damage("C10", "the contract says less", "src/part.rt", "good", "bad", "//probe")
        claim = kernel.Damage("C9", "the claim says less", "probe/src/main.rt", "good", "bad", "//probe")
        guarantee, clause, end = "probe/proofs/Guarantee.antt", "part-two returns-clause-small", "part-two two-ends"
        own, other = "fn two()\n    ensures small { good }\n{\n}\n", "fn one()\n    ensures small { good }\n{\n}\n"
        for damage, text, complaint, changed, proved, faults in [
            (contract, own, clause, True, True, 0), (contract, own, end, True, True, 0), (contract, "good", end, True, True, 0),
            (contract, own, clause, False, True, 2), (contract, other, clause, True, True, 2), (contract, "good", clause, True, True, 2),
            (contract, own, clause, True, False, 2), (claim, "good", guarantee, False, True, 0), (claim, "good", guarantee, True, True, 2),
            (claim._replace(file=guarantee), "good", guarantee, False, True, 2),
        ]:
            with (self.subTest(damage, text=text, complaint=complaint, changed=changed, proved=proved), tempfile.TemporaryDirectory() as folder,
                  mock.patch.object(kernel, "contract_files", mock.Mock(side_effect=["A", "B" if changed else "A"]))):
                Path(folder, damage.file).parent.mkdir(parents=True)
                Path(folder, damage.file).write_text(text, encoding="utf-8")
                bazel = mock.Mock(folder=Path(folder), log=self.LOG,
                                  refusal=lambda target: None if target == "//:kernel" and proved else Fault("C2", ""))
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
            for whole in (True, False):
                with self.subTest(exports, whole=whole), self.library(exports, whole) as bazel:
                    found = kernel.contracts(bazel)
                    self.assertEqual((len(found[0]), found[1]), (faults, functions))

    def test_what_a_module_offers(self):
        """A module that Rattle cut in pieces has no names of its own. It passes on those of its pieces."""
        use = {"at": "..", "fixity": None, "home": 144, "of": "Rattle-kernel-contracts.piece'100001.f-contract", "pub": True,
               "spelling": "f-contract", "unfoldable": False}
        empty = {"derived": [], "exports": [], "globals": [], "modules": [], "uses": []}
        for change, names in [
            ({}, {}),
            ({"uses": [use]}, {"f-contract": "Rattle-kernel-contracts.piece'100001.f-contract"}),
            ({"uses": [{**use, "pub": False}]}, {}),
            ({"exports": [{"spelling": "g-contract", "global": 0, "pub": True}]}, {"g-contract": "Rattle-kernel-contracts.g-contract"}),
            ({"modules": [["inner", "Rattle-kernel-contracts.inner", True]]}, {"['inner', 'Rattle-kernel-contracts.inner', True]": mock.ANY}),
            ({"derived": [{"data": "D"}]}, {"{'data': 'D'}": mock.ANY}),
            ({"blocks": [["inner", 0, []]]}, {"['inner', 0, []]": mock.ANY}),
        ]:
            with self.subTest(change), tempfile.TemporaryDirectory() as folder:
                module = Path(folder, "Rattle-kernel-contracts.oantt")
                module.write_bytes(b"--@ antt-checked 58\n--@ interface " + kernel.json.dumps(empty | change).encode() + b"\n\xff\x00")
                self.assertEqual(kernel.offered(module), names)

    def test_no_public_function_escapes_the_guard(self):
        for source, faults in [("pub fn f() {}\n", 0), ("", 1), ("pub fn f() {}\npub fn g() {}\n", 1), ("pub fn g() {}\n", 1), ("fn f() {}\n", 1)]:
            with self.subTest(source), self.library({"f-contract", "f-ensures-one"}) as bazel:
                Path(bazel.folder, "src/lib.rt").write_text(source, encoding="utf-8")
                self.assertEqual([fault.check for fault in kernel.contracts(bazel)[0]], ["C10"] * faults)

    def test_nothing_else_is_public(self):
        for line, faults in [
            ("pub mod part;", 0), ("pub(crate) fn g() {}", 0), ("fn public() {}", 0), ("    pub(super) const A: u8 = 1;", 0),
            ("#[inline]", 0), ("#![total]", 0), ('#![targets("x86_64-linux")]', 0), ("pub fn  g() {}", 1), ("pub  fn g() {}", 1), ("pub fn", 1),
            ("#[cfg(test)]", 1), ("#", 1), ("#[inline] #[test]", 1), ("#[global_allocator]", 1), ('#![targets("x86_64-linux", "aarch64-linux")]', 1),
            ("pub static F: fn() = f;", 1), ("pub use std::cmp::max;", 1), ("pub const A: u8 = 1;", 1), ("pub struct A;", 1), ("pub", 1),
            ("hide!(pub A);", 1), ("macro_rules! hide {", 1), ("#[unsafe(no_mangle)]", 1), ('#[unsafe(export_name = "f")]', 1), ('pub extern "C" fn f() {}', 1),
        ]:
            with self.subTest(line), self.library({"f-contract", "f-ensures-one"}) as bazel:
                for name in ("part.rt", "more/part.rs"):
                    Path(bazel.folder, "src", name).write_text(f"//! Part\n{line}\n", encoding="utf-8")
                self.assertEqual([fault.check for fault in kernel.contracts(bazel)[0]], ["C10"] * 2 * faults)

    @contextlib.contextmanager
    def library(self, names, whole=True):
        """A build of a kernel whose contracts are these names, in one module or in a piece of it."""
        interface = {"derived": [], "exports": [], "modules": [], "uses": []}
        contracts = interface | ({"exports": [{"spelling": name} for name in names]} if whole else
                                 {"uses": [{"spelling": name, "of": f"piece.{name}", "pub": True} for name in names]})
        with (tempfile.TemporaryDirectory() as folder, mock.patch.object(kernel, "second_kernel", lambda *_: ([], "", "")),
              mock.patch.object(kernel, "explained", lambda *_: ([], ""))):
            for module, text in [("kernel.contracts.cache/Rattle-kernel-contracts.oantt", contracts),
                                 ("kernel.theorem.cache/Rattle-kernel-crate-theorems.oantt", interface)]:
                Path(folder, module).parent.mkdir()
                Path(folder, module).write_text(f"-- first\n--@ interface {kernel.json.dumps(text)}\n", encoding="utf-8")
            Path(folder, "src/more").mkdir(parents=True)
            functions = [name.removesuffix("-contract").rpartition("-")[2] for name in names if name.endswith("-contract")]
            Path(folder, "src/lib.rt").write_text("".join(f"pub fn {name}() {{}}\n" for name in functions), encoding="utf-8")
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


class Data(unittest.TestCase):
    """C17, with a small map: matter from 0 to 2 and Λ from -1 to 1. Without Λ, a universe turns back if its matter is above 1."""

    BACK = {"matter": [0, 2], "lambda": [-1, 0], "fate": "turns_back", "hint": [1, 1]}
    FOREVER = {"matter": [0, 1], "lambda": [0, 1], "fate": "expands_forever", "hint": [0, 0, 1]}
    OPEN = {"matter": [1, 2], "lambda": [0, 1], "fate": "undecided"}
    PRESETS = [{"name": "flat", "radiation": "0.0001", "matter": "0.3", "lambda": "0.6999"}]
    AGES = [{"name": "flat", "question": "age 10000 1 3000 6999 65535", "low": 963, "high": 965}]
    PLACE = {"matter": [1, 2], "lambda": [-1, 0]}
    AGE_MAP = {"unit": 1, "radiation": [0, 0], "strips": 7, "tiles": [{**PLACE, "low": [8, -4, 3, 0], "high": [9, 5, -1, 2]}]}
    TURNAROUND_MAP = {"unit": 10, "radiation": [0, 1], "tiles": [{**PLACE, "low": 1000, "high": 1500}]}

    def drawn(self, *boxes):
        return {"unit": 1, "radiation": [0, 0], "matter": [0, 2], "lambda": [-1, 1], "boxes": list(boxes)}

    def map_faults(self, *boxes, say=lambda question: "yes"):
        return {fault.check for fault in data.map_faults(self.drawn(*boxes), lambda questions: [say(question) for question in questions])}

    def test_the_kernel_is_asked_about_every_box_with_a_fate(self):
        asked = []
        self.assertEqual(self.map_faults(self.BACK, self.FOREVER, self.OPEN, say=lambda question: asked.append(question) or "yes"), set())
        self.assertEqual(asked, ["turns_back 1 0 0 0 2 -1 0 1 1", "expands_forever 1 0 0 0 1 0 1 0 0 1"])
        for wrong in ("no", "", None):
            self.assertEqual(self.map_faults(self.BACK, self.FOREVER, self.OPEN, say=lambda question: wrong if "forever" in question else "yes"), {"C17"})
        for answers in ([], ["yes"], ["yes"] * 3):
            self.assertTrue(list(data.map_faults(self.drawn(self.BACK, self.FOREVER, self.OPEN), lambda _: answers)), answers)

    def test_the_boxes_have_to_cover_the_map(self):
        for what, boxes in {
            "a gap": [self.BACK, self.FOREVER],
            "nothing at all": [],
            "one box twice": [self.BACK, self.FOREVER, self.OPEN, self.OPEN],
            "a gap and an overlap of the same size": [self.BACK, self.FOREVER, self.FOREVER],
            "a gap, and a box beside the map": [self.BACK, self.FOREVER, {**self.OPEN, "matter": [2, 3]}],
            "a gap, and a box above the map": [self.BACK, self.FOREVER, {**self.OPEN, "lambda": [1, 2]}],
            "an empty box": [self.BACK, self.FOREVER, self.OPEN, {**self.OPEN, "matter": [1, 1]}],
            "a box with its ends the wrong way round": [self.BACK, self.FOREVER, self.OPEN, {**self.OPEN, "lambda": [1, 0]}],
        }.items():
            with self.subTest(what):
                self.assertEqual(self.map_faults(*boxes), {"C17"})

    def test_an_age_belongs_to_its_preset(self):
        faults = lambda ages, answers=("963 965",): {fault.check for fault in data.age_faults(self.PRESETS, ages, lambda _: answers)}
        age, question = self.AGES[0], self.AGES[0]["question"]
        self.assertEqual(faults([age]), set())
        self.assertEqual(faults([{**age, "question": "age 20000 2 6000 13998 7"}]), set(), "the same numbers in another unit")
        self.assertEqual(faults([], ()), {"C17"}, "a preset without an age")
        self.assertEqual(faults([age, age], ("963 965",) * 2), {"C17"}, "an age without a preset")
        self.assertEqual(faults([{**age, "name": "Planck"}]), {"C17"})
        for other in ("age 10000 1 3001 6999 65535", "age 10000 2 3000 6999 65535", "age 10000 1 3000 -6999 65535",
                      question.replace("age", "turns_back")):
            self.assertEqual(faults([{**age, "question": other}]), {"C17"}, other)
        for answers in (("963 966",), ("962 965",), ("965 963",), ("none",), (), ("963 965",) * 2):
            self.assertEqual(faults([age], answers), {"C17"}, answers)

    def test_the_kernel_is_asked_about_every_tile(self):
        asked = []
        faults = lambda *answers: {fault.check for fault in data.tile_faults(
            self.AGE_MAP, self.TURNAROUND_MAP, lambda questions: asked.append(questions) or answers)}
        self.assertEqual(faults("8 -4 3 0 9 5 -1 2", "yes"), set())
        self.assertEqual(asked, [["ages 1 0 0 1 2 -1 0 7", "turns_between 10 0 1 1 2 -1 0 1000 1500"]])
        for answers in (("8 -4 3 0 9 5 -1 3", "yes"), ("none", "yes"), ("8 -4 3 0 9 5 -1 2", "no"), ("8 -4 3 0 9 5 -1 2",), (),
                        ("8 -4 3 0 9 5 -1 2", "yes", "yes"), ("8 -4 3 0 9 5 -1 2", "yes", None)):
            self.assertEqual(faults(*answers), {"C17"}, answers)

    def test_each_result_becomes_a_theorem(self):
        below = {"name": "below", "question": "age 10 1 13 -4 7", "low": 5, "high": 6}
        lines = data.theorems(self.drawn(self.BACK, self.OPEN, self.FOREVER), {"ages": [*self.AGES, below]}, self.AGE_MAP,
                              self.TURNAROUND_MAP).splitlines()
        planes = "(pos 8, negsuc 3, pos 3, pos 0) (pos 9, pos 5, negsuc 0, pos 2)"
        self.assertEqual([line for line in lines if line.startswith("pub")], [
            "pub box_0 : Everywhere TurnsBack 1 (0, 0) (0, 2) (negsuc 0, pos 0)",
            "pub box_2 : Everywhere ExpandsForever 1 (0, 0) (0, 1) (pos 0, pos 1)",
            "pub age_0 : AgeBetween 10000 1 3000 (pos 6999) 963 965",
            "pub age_1 : AgeBetween 10 1 13 (negsuc 3) 5 6",
            f"pub tile_0 : Everywhere (AgeNear {planes}) 1 (0, 0) (1, 2) (negsuc 0, pos 0)",
            "pub turn_0 : Everywhere (TurnsBetween 1000 1500) 10 (0, 1) (1, 2) (negsuc 0, pos 0)",
            "pub all_results : List ((claim : Type 1) × claim)"])
        self.assertIn("box_0 = back 1 (0, 0) (0, 2) (negsuc 0, pos 0) (1, 1) refl", lines)
        self.assertIn("age_0 = age 10000 1 3000 (pos 6999) 963 965 65535 refl", lines)
        self.assertIn(f"tile_0 = near 1 (0, 0) (1, 2) (negsuc 0, pos 0) {planes} 7 refl", lines)
        self.assertIn("turn_0 = between 10 (0, 1) (1, 2) (negsuc 0, pos 0) 1000 1500 refl", lines)
        names = ("box_0", "box_2", "age_0", "age_1", "tile_0", "turn_0")
        self.assertEqual(lines[-7:], [*(f"    (_, {name}) ∷" for name in names), "    []"])

    def test_no_published_result_is_left_out(self):
        """Each one becomes a theorem, and the list of all of them, which AnTT's second kernel is asked about, has it."""
        drawn, ages, *maps = results = data.published(*data.RESULTS)
        wanted = [f"box_{number}" for number, box in enumerate(drawn["boxes"]) if box["fate"] != "undecided"]
        for word, those in ("age", ages["ages"]), ("tile", maps[0]["tiles"]), ("turn", maps[1]["tiles"]):
            wanted += [f"{word}_{number}" for number in range(len(those))]
        text = data.theorems(*results)
        self.assertEqual(re.findall(r"^pub (\w+_\d+) : ", text, re.M), wanted)
        self.assertEqual(re.findall(r"^    \(_, (\w+)\) ∷$", text, re.M), wanted)

    def test_the_published_files(self):
        """They fit together, if the kernel says what they say it does."""
        ages, tiles = [json.loads((common.DATA / f"{name}.json").read_text(encoding="utf-8")) for name in ("ages", "age-map")]
        bounds = {age["question"]: f"{age['low']} {age['high']}" for age in ages["ages"]}
        for tile in tiles["tiles"]:
            place = [tiles["unit"], *tiles["radiation"], *tile["matter"], *tile["lambda"], tiles["strips"]]
            bounds[" ".join(map(str, ["ages", *place]))] = " ".join(map(str, [*tile["low"], *tile["high"]]))
        self.assertEqual(list(data.data_faults(lambda questions: [bounds.get(question, "yes") for question in questions])), [])

    def test_where_the_data_comes_from(self):
        """If it was made for another tier, with another prover or for other contracts, it is refused."""
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(data, "DATA", Path(folder)), \
                mock.patch.object(data, "map_faults", return_value=["map"]), mock.patch.object(data, "age_faults", return_value=["ages"]), \
                mock.patch.object(data, "tile_faults", return_value=["tiles"]):
            results = [f"{name}.json" for name in data.RESULTS]
            for name in (*results, "presets.json"):
                shutil.copy(common.DATA / name, folder)
            self.assertEqual(list(data.data_faults(None)), ["map", "ages", "tiles"], "all have to be checked")
            for name in results:
                honest = Path(folder, name).read_text(encoding="utf-8")
                for field, other in ("tier", "B"), ("rattle", "0" * 40), ("contracts", "0" * 64):
                    Path(folder, name).write_text(re.sub(rf'"{field}": "\w+"', f'"{field}": "{other}"', honest), encoding="utf-8")
                    with self.subTest(name, field=field):
                        self.assertEqual([getattr(fault, "check", fault) for fault in data.data_faults(None)], ["C17", "map", "ages", "tiles"])
                Path(folder, name).write_text(honest, encoding="utf-8")


class Pages(unittest.TestCase):
    def test_the_page_about_the_claims_quotes_them(self):
        """docs/claims.md has each definition, each public contract and the examples, word for word. Its theorems are some of those
        that the guard writes, and two from our lemmas."""
        read = lambda name: Path(name).read_text(encoding="utf-8")
        quotes = {language: [part.strip("\n") for text in re.findall(rf"^```{language}\n(.*?)^```", read("docs/claims.md"), re.M | re.S)
                             for part in text.split("\n\n")] for language in ("agda", "rust", "text")}
        definitions = re.sub(r"^--.*\n", "", read("kernel/specs/Lib.antt").partition("\npub mod Lemmas\n")[2], flags=re.M)
        self.assertEqual(sorted(quotes["agda"]), sorted(part.strip("\n") for part in definitions.split("\n\n")))
        source = "".join(read(path) for path in Path("kernel/src").rglob("*.rt"))
        public = [function["header"] for function in kernel.FUNCTION.finditer(source) if function[0].startswith("pub ")]
        self.assertEqual(len(public), len(re.findall(r"\bpub fn ", source)))
        words = r"\b(?:allows|ensures|panics_only_if|requires|spec|total_if)\b"
        clauses = [clause for header in public for clause in re.findall(rf"^ {{4}}{words}.*(?:\n(?: {{5}}.*| {{4}}\}}))*", header, re.M)]
        self.assertEqual(sorted(quotes["rust"]), sorted(clauses))
        self.assertEqual(len(clauses), len(re.findall(words, "".join(public))))
        self.assertEqual(quotes["text"], [read("kernel/cli/examples.txt").strip("\n")])
        theorems = re.findall(r"^```antt\n(.*?)\n```", read("docs/claims.md"), re.M | re.S)
        self.assertEqual([theorem.split("_")[0] for theorem in theorems], ["pub ends", "pub all", "pub box", "pub age", "pub tile", "pub turn"])
        proved = "".join(map(read, Path("kernel/lemmas").glob("*.antt"))) + data.theorems(*data.published(*data.RESULTS))
        for theorem in theorems:  # The proof follows, so nothing is missing at the end.
            self.assertTrue(f"\n{theorem}\n{theorem.split()[1]} " in proved, theorem)


if __name__ == "__main__":
    unittest.main()
