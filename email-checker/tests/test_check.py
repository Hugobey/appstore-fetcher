import os
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from email_checker.disposable import is_disposable
from email_checker.smtp_check import SmtpVerdict
from email_checker.verify import check_address


def _verdict(connection="ok", recipient="accepted", catchall="no", detail=""):
    def smtp(address, hosts):
        return SmtpVerdict(connection, recipient, catchall, detail)

    return smtp


class EmailCheckTests(unittest.TestCase):
    def test_syntax_rejects_a_broken_address(self):
        for value in ("", "not-an-email", "a@b", ".ada@studio.com", "ada@-bad.com", "ada@studio.c"):
            result = check_address(value, lookup=lambda _domain: "mx")
            self.assertFalse(result.ok, value)
            self.assertEqual(result.result, "INVALID")
            self.assertEqual(result.reason, "syntax")
            self.assertEqual(result.steps[0][2], "Invalid")

    def test_syntax_trims_and_accepts_a_normal_address(self):
        result = check_address(
            "  Ada@Studio.com  ",
            lookup=lambda _domain: "mx",
            domains=frozenset(),
            smtp=_verdict(),
        )
        self.assertEqual(result.address, "ada@studio.com")
        self.assertEqual(result.result, "VALID")

    def test_reserved_domains_are_kept_without_dns(self):
        def explode(_domain):
            raise AssertionError("reserved domains do not need DNS")

        result = check_address("Jane@Quiet.Example", lookup=explode, smtp=explode)
        self.assertTrue(result.ok)
        self.assertEqual(result.address, "jane@quiet.example")
        self.assertEqual(result.result, "UNKNOWN")
        self.assertEqual(result.reason, "reserved")

    def test_disposable_domains_are_dropped_before_dns(self):
        def explode(_domain):
            raise AssertionError("disposable domains do not need DNS")

        result = check_address("person@mailinator.com", lookup=explode, smtp=explode)
        self.assertFalse(result.ok)
        self.assertEqual(result.result, "INVALID")
        self.assertEqual(result.reason, "disposable")
        nested = check_address("person@inbox.mailinator.com", lookup=explode, smtp=explode)
        self.assertFalse(nested.ok)
        self.assertTrue(is_disposable("spam.guerrillamail.com"))
        self.assertTrue(is_disposable("yopmail.com"))
        self.assertFalse(is_disposable("gmail.com"))
        self.assertFalse(is_disposable("outlook.com"))
        self.assertFalse(is_disposable("proton.me"))

    def test_dns_status_decides_a_real_domain(self):
        empty = frozenset()

        def explode(*_args):
            raise AssertionError("dns failures do not open SMTP")

        kept = check_address("ada@studio.com", lookup=lambda _domain: "unknown", domains=empty, smtp=explode)
        self.assertTrue(kept.ok)
        self.assertEqual(kept.result, "UNKNOWN")
        self.assertEqual(kept.reason, "dns_unchecked")
        for status, reason in (("nxdomain", "nxdomain"), ("no_mail", "no_mail"), ("null_mx", "null_mx")):
            result = check_address(
                "ada@studio.com",
                lookup=lambda _domain, status=status: status,
                domains=empty,
                smtp=explode,
            )
            self.assertFalse(result.ok, status)
            self.assertEqual(result.result, "INVALID")
            self.assertEqual(result.reason, reason)

    def test_an_accepted_recipient_is_valid_when_the_domain_is_not_a_catch_all(self):
        result = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=frozenset(),
            smtp=_verdict(),
        )
        self.assertEqual(result.result, "VALID")
        self.assertTrue(result.ok)
        self.assertIn("Accepted", result.steps[-1][2])

    def test_an_explicit_rejection_is_invalid(self):
        result = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=frozenset(),
            smtp=_verdict(recipient="rejected", detail="Mail server rejected this recipient"),
        )
        self.assertFalse(result.ok)
        self.assertEqual(result.result, "INVALID")
        self.assertEqual(result.reason, "invalid")

    def test_a_catch_all_is_not_valid(self):
        result = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=frozenset(),
            smtp=_verdict(catchall="yes", detail="Domain accepts arbitrary recipients"),
        )
        self.assertTrue(result.ok)
        self.assertEqual(result.result, "CATCH-ALL")

    def test_a_sender_policy_rejection_stays_unless_drop_is_set(self):
        detail = "Mail server rejected delivery by local policy"
        kept = check_address(
            "contact@studio.com",
            lookup=lambda _domain: "mx",
            domains=frozenset(),
            smtp=_verdict(recipient="policy", catchall="unknown", detail=detail),
        )
        self.assertTrue(kept.ok)
        self.assertEqual(kept.result, "UNKNOWN")
        self.assertEqual(kept.steps[-1][2], "Rejected by policy")
        os.environ["EMAIL_CHECKER_POLICY"] = "drop"
        try:
            dropped = check_address(
                "contact@studio.com",
                lookup=lambda _domain: "mx",
                domains=frozenset(),
                smtp=_verdict(recipient="policy", catchall="unknown", detail=detail),
            )
        finally:
            os.environ.pop("EMAIL_CHECKER_POLICY", None)
        self.assertFalse(dropped.ok)
        self.assertEqual(dropped.result, "INVALID")
        self.assertEqual(dropped.detail, detail)

    def test_a_blocked_or_temporary_server_is_unknown(self):
        for recipient, detail in (
            ("blocked", "Server does not disclose mailbox validity"),
            ("temporary", "Mail server returned a temporary error"),
            ("skipped", "Mail server timed out"),
        ):
            result = check_address(
                "ada@studio.com",
                lookup=lambda _domain: "mx",
                domains=frozenset(),
                smtp=_verdict(recipient=recipient, catchall="unknown", detail=detail),
            )
            self.assertTrue(result.ok, recipient)
            self.assertEqual(result.result, "UNKNOWN")
            self.assertEqual(result.detail, detail)

    def test_a_connection_failure_is_unknown(self):
        result = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=frozenset(),
            smtp=_verdict(connection="timeout", recipient="skipped", detail="Mail server timed out"),
        )
        self.assertTrue(result.ok)
        self.assertEqual(result.result, "UNKNOWN")
        self.assertEqual(result.steps[3][2], "Timed out")

    def test_an_implicit_mail_server_that_does_not_connect_is_invalid(self):
        result = check_address(
            "timery@indieapps.space",
            lookup=lambda _domain: "a",
            domains=frozenset(),
            smtp=_verdict(connection="timeout", recipient="skipped", detail="Mail server timed out"),
        )
        self.assertFalse(result.ok)
        self.assertEqual(result.result, "INVALID")
        self.assertEqual(result.reason, "no_mail")
        self.assertEqual(result.detail, "Domain does not accept mail")
        self.assertEqual(result.steps[-1][2], "No mail server")

    def test_an_implicit_mx_still_asks_the_domain(self):
        seen = {}

        def smtp(address, hosts):
            seen["hosts"] = hosts
            return SmtpVerdict("ok", "accepted", "no", "")

        result = check_address("ada@studio.com", lookup=lambda _domain: "a", domains=frozenset(), smtp=smtp)
        self.assertEqual(result.result, "VALID")
        self.assertEqual(seen["hosts"], ["studio.com"])
        self.assertEqual(result.steps[2][2], "Implicit")

    def test_a_role_mailbox_stays_with_a_note(self):
        result = check_address(
            "support@studio.com",
            lookup=lambda _domain: "mx",
            domains=frozenset(),
            smtp=_verdict(),
        )
        self.assertEqual(result.result, "VALID")
        self.assertEqual(result.note, "Role mailbox")

    def test_a_failed_smtp_check_keeps_the_address(self):
        def explode(_address, _hosts):
            raise TimeoutError("timed out")

        result = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=frozenset(),
            smtp=explode,
        )
        self.assertTrue(result.ok)
        self.assertEqual(result.result, "UNKNOWN")

    def test_unit_tests_do_not_open_smtp_by_themselves(self):
        result = check_address("ada@studio.com", lookup=lambda _domain: "mx", domains=frozenset())
        self.assertEqual(result.result, "UNKNOWN")
        self.assertEqual(result.reason, "unchecked")


if __name__ == "__main__":
    unittest.main()
