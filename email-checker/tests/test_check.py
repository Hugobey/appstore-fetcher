import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from email_checker.disposable import is_disposable
from email_checker.verify import check_address


class EmailCheckTests(unittest.TestCase):
    def test_syntax_rejects_a_broken_address(self):
        for value in ("", "not-an-email", "a@b", ".ada@studio.com", "ada@-bad.com", "ada@studio.c"):
            result = check_address(value, lookup=lambda _domain: "mx")
            self.assertFalse(result.ok, value)
            self.assertEqual(result.reason, "syntax")

    def test_reserved_domains_are_kept_without_dns(self):
        def explode(_domain):
            raise AssertionError("reserved domains do not need DNS")

        result = check_address("Jane@Quiet.Example", lookup=explode)
        self.assertTrue(result.ok)
        self.assertEqual(result.address, "jane@quiet.example")
        self.assertEqual(result.reason, "reserved")

    def test_disposable_domains_are_dropped_before_dns(self):
        def explode(_domain):
            raise AssertionError("disposable domains do not need DNS")

        result = check_address("person@mailinator.com", lookup=explode)
        self.assertFalse(result.ok)
        self.assertEqual(result.reason, "disposable")
        nested = check_address("person@inbox.mailinator.com", lookup=explode)
        self.assertFalse(nested.ok)
        self.assertTrue(is_disposable("spam.guerrillamail.com"))
        self.assertTrue(is_disposable("yopmail.com"))
        self.assertFalse(is_disposable("gmail.com"))
        self.assertFalse(is_disposable("outlook.com"))

    def test_dns_status_decides_a_real_domain(self):
        empty = frozenset()
        self.assertTrue(check_address("ada@studio.com", lookup=lambda _domain: "mx", domains=empty).ok)
        self.assertTrue(check_address("ada@studio.com", lookup=lambda _domain: "a", domains=empty).ok)
        kept = check_address("ada@studio.com", lookup=lambda _domain: "unknown", domains=empty)
        self.assertTrue(kept.ok)
        self.assertEqual(kept.reason, "dns_unchecked")
        for status in ("nxdomain", "no_mail", "null_mx"):
            result = check_address("ada@studio.com", lookup=lambda _domain, status=status: status, domains=empty)
            self.assertFalse(result.ok, status)
            self.assertEqual(result.reason, status)

    def test_proton_can_drop_or_keep_an_address(self):
        empty = frozenset()
        dropped = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=empty,
            proton=lambda _address: "reject",
        )
        self.assertFalse(dropped.ok)
        self.assertEqual(dropped.reason, "proton_reject")
        kept = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=empty,
            proton=lambda _address: "ok",
        )
        self.assertTrue(kept.ok)
        self.assertEqual(kept.reason, "proton")
        quiet = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=empty,
            proton=lambda _address: "unknown",
        )
        self.assertTrue(quiet.ok)
        self.assertEqual(quiet.reason, "proton_unchecked")
        signin = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=empty,
            proton=lambda _address: "signin",
        )
        self.assertTrue(signin.ok)
        self.assertEqual(signin.reason, "proton_signin")
        rejected = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=empty,
            proton=lambda _address: "signin_rejected",
        )
        self.assertTrue(rejected.ok)
        self.assertIn("saved password", rejected.detail)
        challenge = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=empty,
            proton=lambda _address: "signin_challenge",
        )
        self.assertTrue(challenge.ok)
        self.assertIn("verification code", challenge.detail)

    def test_a_disposable_address_is_not_sent(self):
        def explode(_address):
            raise AssertionError("disposable addresses are not sent")

        result = check_address("person@mailinator.com", lookup=lambda _domain: "mx", proton=explode)
        self.assertFalse(result.ok)
        self.assertEqual(result.reason, "disposable")

    def test_a_role_mailbox_stays_when_proton_keeps_it(self):
        result = check_address(
            "support@studio.com",
            lookup=lambda _domain: "mx",
            domains=frozenset(),
            proton=lambda _address: "ok",
        )
        self.assertTrue(result.ok)
        self.assertIn("role mailbox", result.detail)

    def test_a_failed_proton_check_keeps_the_address(self):
        def explode(_address):
            raise RuntimeError("timed out")

        result = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=frozenset(),
            proton=explode,
        )
        self.assertTrue(result.ok)
        self.assertEqual(result.reason, "proton_unchecked")
        self.assertIn("kept", result.detail.lower())


if __name__ == "__main__":
    unittest.main()
