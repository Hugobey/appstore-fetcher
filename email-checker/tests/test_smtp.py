import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from email_checker import smtp_check


class Scripted:
    def __init__(self, replies, fail_connect=False):
        self.replies = list(replies)
        self.fail_connect = fail_connect
        self.commands = []

    def __call__(self, timeout=8):
        self.timeout = timeout
        return self

    def connect(self, host, port):
        self.commands.append(("connect", host, port))
        if self.fail_connect:
            raise TimeoutError("timed out")
        return (220, b"ready")

    def ehlo(self, name):
        self.commands.append(("ehlo", name))
        return (250, b"ok")

    def has_extn(self, _name):
        return False

    def mail(self, sender):
        self.commands.append(("mail", sender))
        return self.replies.pop(0)

    def rcpt(self, recip):
        self.commands.append(("rcpt", recip))
        return self.replies.pop(0)

    def quit(self):
        self.commands.append(("quit",))
        return (221, b"bye")

    def close(self):
        self.commands.append(("close",))


class OldServer(Scripted):
    def ehlo(self, name):
        self.commands.append(("ehlo", name))
        return (500, b"unsupported")

    def helo(self, name):
        self.commands.append(("helo", name))
        return (250, b"ok")


class SmtpProbeTests(unittest.TestCase):
    def setUp(self):
        smtp_check._ADDRESS.clear()
        smtp_check._CATCH_ALL.clear()
        smtp_check._NETWORK_BLOCKED = False

    def test_a_rejected_mailbox_stops_before_a_message(self):
        server = Scripted([(250, b"ok"), (550, b"user unknown")])
        status = smtp_check.probe_address("ada@studio.com", hosts=["mx.studio.com"], client_factory=server)
        self.assertEqual(status, "reject")
        kinds = [item[0] for item in server.commands]
        self.assertEqual(kinds.count("rcpt"), 1)
        self.assertNotIn("data", kinds)

    def test_an_accepted_mailbox_is_checked_against_a_random_address(self):
        server = Scripted([(250, b"ok"), (250, b"ok"), (550, b"no such user")])
        status = smtp_check.probe_address("ada@studio.com", hosts=["mx.studio.com"], client_factory=server)
        self.assertEqual(status, "ok")
        recipients = [item[1] for item in server.commands if item[0] == "rcpt"]
        self.assertEqual(recipients[0], "ada@studio.com")
        self.assertNotEqual(recipients[1], "ada@studio.com")
        self.assertTrue(recipients[1].endswith("@studio.com"))

    def test_a_domain_that_accepts_every_address_is_catch_all(self):
        server = Scripted([(250, b"ok"), (250, b"ok"), (250, b"ok")])
        status = smtp_check.probe_address("ada@studio.com", hosts=["mx.studio.com"], client_factory=server)
        self.assertEqual(status, "catch_all")

    def test_a_full_mailbox_still_exists(self):
        server = Scripted([(250, b"ok"), (552, b"mailbox full")])
        status = smtp_check.probe_address("ada@studio.com", hosts=["mx.studio.com"], client_factory=server)
        self.assertEqual(status, "ok")

    def test_a_silent_server_is_unknown(self):
        server = Scripted([], fail_connect=True)
        status = smtp_check.probe_address("ada@studio.com", hosts=["mx.studio.com"], client_factory=server)
        self.assertEqual(status, "unknown")
        self.assertTrue(any(item[0] in {"quit", "close"} for item in server.commands))

    def test_a_policy_refusal_keeps_the_question_open(self):
        server = Scripted([(250, b"ok"), (550, b"5.7.1 Relay access denied")])
        status = smtp_check.probe_address("ada@studio.com", hosts=["mx.studio.com"], client_factory=server)
        self.assertEqual(status, "unknown")

    def test_a_missing_mailbox_code_drops_the_address(self):
        server = Scripted([(250, b"ok"), (550, b"5.1.1 The email account does not exist")])
        status = smtp_check.probe_address("ada@studio.com", hosts=["mx.studio.com"], client_factory=server)
        self.assertEqual(status, "reject")

    def test_a_microsoft_missing_recipient_drops_the_address(self):
        server = Scripted([(250, b"ok"), (550, b"5.1.10 RESOLVER.ADR.RecipientNotFound")])
        status = smtp_check.probe_address("ada@studio.com", hosts=["mx.studio.com"], client_factory=server)
        self.assertEqual(status, "reject")

    def test_an_old_server_gets_a_helo_greeting(self):
        server = OldServer([(250, b"ok"), (550, b"user unknown")])
        status = smtp_check.probe_address("ada@studio.com", hosts=["mx.studio.com"], client_factory=server)
        self.assertEqual(status, "reject")
        kinds = [item[0] for item in server.commands]
        self.assertEqual(kinds[:2], ["connect", "ehlo"])
        self.assertIn("helo", kinds)

    def test_a_blocked_port_is_not_retried(self):
        server = Scripted([], fail_connect=True)
        first = smtp_check.probe_address(
            "ada@studio.com",
            hosts=["mx1.studio.com", "mx2.studio.com"],
            client_factory=server,
        )
        second = smtp_check.probe_address("bea@studio.com", hosts=["mx1.studio.com"], client_factory=server)
        self.assertEqual(first, "unknown")
        self.assertEqual(second, "unknown")
        connects = [item for item in server.commands if item[0] == "connect"]
        self.assertEqual(len(connects), 1)


if __name__ == "__main__":
    unittest.main()
