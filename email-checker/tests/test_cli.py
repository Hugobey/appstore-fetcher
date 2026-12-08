import io
import sys
import tempfile
import threading
import time
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from email_checker.cli import main
from email_checker.ui import report_lines
from email_checker.verify import EmailCheck


def _kept(address, progress=None):
    if progress is not None:
        progress("Checking the address.")
    return EmailCheck(
        address.strip().lower(),
        True,
        "valid",
        "",
        "VALID",
        (
            ("ok", "Syntax", "Valid"),
            ("ok", "Domain", "Exists"),
            ("ok", "MX Records", "Found"),
            ("ok", "SMTP Connection", "Successful"),
            ("ok", "Recipient", "Accepted"),
        ),
    )


class CliTests(unittest.TestCase):
    def test_a_terminal_without_an_address_asks(self):
        prompts = []

        def ask(prompt):
            prompts.append(prompt)
            return "Ada@Gmail.com"

        with redirect_stdout(io.StringIO()):
            code = main([], input_fn=ask, isatty=True, check=_kept, show_status=False)
        self.assertEqual(code, 0)
        self.assertEqual(len(prompts), 1)
        self.assertIn("What's the email address to check?", prompts[0])

    def test_an_address_argument_skips_the_question(self):
        def ask(_prompt):
            raise AssertionError("the question is only for a bare command")

        with redirect_stdout(io.StringIO()):
            code = main(["Ada@Gmail.com"], input_fn=ask, isatty=True, check=_kept, show_status=False)
        self.assertEqual(code, 0)

    def test_a_pipe_without_an_address_prints_usage(self):
        with redirect_stderr(io.StringIO()):
            code = main([], isatty=False, check=_kept, show_status=False)
        self.assertEqual(code, 2)

    def test_a_pipe_prints_the_report(self):
        output = io.StringIO()
        with redirect_stdout(output):
            code = main(["ada@gmail.com"], isatty=False, check=_kept, show_status=False)
        self.assertEqual(code, 0)
        text = output.getvalue()
        self.assertIn("EMAIL: ada@gmail.com", text)
        self.assertIn("[✓] Recipient: Accepted", text)
        self.assertIn("RESULT: VALID", text)

    def test_report_lines_name_the_outcome(self):
        kept = _kept("ada@gmail.com")
        dropped = EmailCheck(
            "founder@somecompany.com",
            False,
            "nxdomain",
            "Domain does not exist",
            "INVALID",
            (
                ("ok", "Syntax", "Valid"),
                ("bad", "Domain", "Does not exist"),
                ("bad", "MX Records", "Not found"),
            ),
        )
        unknown = EmailCheck(
            "founder@somecompany.com",
            True,
            "unknown",
            "Server does not disclose mailbox validity",
            "UNKNOWN",
            (
                ("ok", "Syntax", "Valid"),
                ("ok", "Domain", "Exists"),
                ("ok", "MX Records", "Found"),
                ("ok", "SMTP Connection", "Successful"),
                ("unknown", "Recipient", "Cannot be determined"),
            ),
        )
        kept_text = "\n".join(report_lines(kept, colored=False))
        dropped_text = "\n".join(report_lines(dropped, colored=False))
        unknown_text = "\n".join(report_lines(unknown, colored=False))
        self.assertIn("RESULT: VALID", kept_text)
        self.assertNotIn("REASON:", kept_text)
        self.assertIn("[✗] Domain: Does not exist", dropped_text)
        self.assertIn("RESULT: INVALID", dropped_text)
        self.assertIn("REASON: Domain does not exist", dropped_text)
        self.assertIn("[?] Recipient: Cannot be determined", unknown_text)
        self.assertIn("RESULT: UNKNOWN", unknown_text)
        self.assertIn("REASON: Server does not disclose mailbox validity", unknown_text)

    def test_several_addresses_are_printed_in_order(self):
        def check(address, progress=None):
            if address.startswith("bad"):
                return EmailCheck(address, False, "syntax", "Address is malformed", "INVALID", (("bad", "Syntax", "Invalid"),))
            return _kept(address)

        output = io.StringIO()
        with redirect_stdout(output):
            code = main(
                ["good@a.com", "bad-input", "good@b.com"],
                isatty=False,
                check=check,
                show_status=False,
            )
        text = output.getvalue()
        self.assertEqual(code, 1)
        self.assertIn("EMAIL: good@a.com", text)
        self.assertIn("EMAIL: bad-input", text)
        self.assertIn("EMAIL: good@b.com", text)
        self.assertIn("Checked 3 addresses. 1 invalid.", text)

    def test_a_list_is_checked_at_the_same_time(self):
        current = []
        peak = 0
        guard = threading.Lock()

        def check(address, progress=None):
            nonlocal peak
            with guard:
                current.append(address)
                peak = max(peak, len(current))
            time.sleep(0.15)
            with guard:
                current.remove(address)
            return _kept(address)

        with redirect_stdout(io.StringIO()):
            code = main(
                ["a@one.com", "b@two.com", "c@three.com"],
                isatty=False,
                check=check,
                show_status=False,
            )
        self.assertEqual(code, 0)
        self.assertGreaterEqual(peak, 2)

    def test_commas_a_file_and_a_pipe_are_one_list(self):
        output = io.StringIO()
        with redirect_stdout(output):
            code = main(["Ada@One.com, ada@one.com, bob@two.com"], isatty=False, check=_kept, show_status=False)
        self.assertEqual(code, 0)
        text = output.getvalue()
        self.assertEqual(text.count("RESULT: VALID"), 2)
        self.assertIn("Checked 2 addresses.", text)

        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "addresses.txt"
            path.write_text("# ignore\n<cara@three.com>\n\nbob@two.com\n")
            output = io.StringIO()
            with redirect_stdout(output):
                code = main([str(path)], isatty=False, check=_kept, show_status=False)
        self.assertEqual(code, 0)
        self.assertIn("EMAIL: cara@three.com", output.getvalue())
        self.assertNotIn("ignore", output.getvalue())

        output = io.StringIO()
        with redirect_stdout(output):
            code = main(
                [],
                isatty=False,
                check=_kept,
                show_status=False,
                read_stdin=lambda: "dana@four.com\n# skip\neve@five.com\n",
            )
        self.assertEqual(code, 0)
        piped = output.getvalue()
        self.assertIn("EMAIL: dana@four.com", piped)
        self.assertIn("EMAIL: eve@five.com", piped)
        self.assertNotIn("skip", piped)

    def test_an_invalid_result_exits_1(self):
        def dropped(address, progress=None):
            return EmailCheck(address, False, "syntax", "Address is malformed", "INVALID", (("bad", "Syntax", "Invalid"),))

        output = io.StringIO()
        with redirect_stdout(output):
            code = main(["nope"], isatty=False, check=dropped, show_status=False)
        self.assertEqual(code, 1)
        self.assertIn("RESULT: INVALID", output.getvalue())


if __name__ == "__main__":
    unittest.main()
