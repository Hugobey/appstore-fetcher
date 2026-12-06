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

    def test_the_clearout_page_can_drop_or_keep_an_address(self):
        empty = frozenset()
        dropped = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=empty,
            page=lambda _address: "yes",
        )
        self.assertFalse(dropped.ok)
        self.assertEqual(dropped.reason, "disposable")
        kept = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=empty,
            page=lambda _address: "no",
        )
        self.assertTrue(kept.ok)
        self.assertEqual(kept.reason, "clearout_page")
        limited = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=empty,
            page=lambda _address: "limit",
        )
        self.assertTrue(limited.ok)
        self.assertEqual(limited.reason, "clearout_limit")

    def test_a_rejected_page_check_keeps_the_address(self):
        def reject(_address):
            raise RuntimeError("Invalid input data")

        result = check_address(
            "ada@studio.com",
            lookup=lambda _domain: "mx",
            domains=frozenset(),
            page=reject,
        )
        self.assertTrue(result.ok)
        self.assertEqual(result.reason, "clearout_unavailable")
        self.assertNotIn("Invalid input", result.detail)
        self.assertIn("kept", result.detail.lower())


if __name__ == "__main__":
    unittest.main()
