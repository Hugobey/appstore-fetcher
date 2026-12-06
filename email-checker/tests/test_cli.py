import io
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from email_checker.cli import main
from email_checker.ui import verdict_lines
from email_checker.verify import EmailCheck


def _kept(address, progress=None):
    if progress is not None:
        progress("Checking the address.")
    return EmailCheck(address.strip().lower(), True, "proton", "Proton did not report this address as invalid.")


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

    def test_a_pipe_prints_a_plain_row(self):
        output = io.StringIO()
        with redirect_stdout(output):
            code = main(["ada@gmail.com"], isatty=False, check=_kept, show_status=False)
        self.assertEqual(code, 0)
        self.assertIn("ada@gmail.com\tkeep\tproton\t", output.getvalue())

    def test_verdict_lines_name_the_outcome(self):
        kept = EmailCheck("ada@gmail.com", True, "proton", "Proton did not report this address as invalid.")
        dropped = EmailCheck("ada@studio.com", False, "proton_reject", "Proton reported that this mailbox does not exist.")
        self.assertEqual(verdict_lines(kept, colored=False)[1], "Kept · no invalid reply")
        self.assertEqual(verdict_lines(dropped, colored=False)[1], "Dropped · no mailbox")


if __name__ == "__main__":
    unittest.main()
