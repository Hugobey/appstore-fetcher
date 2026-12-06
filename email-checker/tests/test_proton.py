import sys
import unittest
from unittest import mock
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from email_checker import proton_check
from email_checker.proton_check import RecipientRejected


CONFIG = {
    "user": "checker@proton.me",
    "password": "secret",
    "smtp_host": "127.0.0.1",
    "smtp_port": 1025,
    "imap_host": "127.0.0.1",
    "imap_port": 1143,
    "wait_seconds": 0,
}


class ProtonCheckTests(unittest.TestCase):
    def setUp(self):
        proton_check._RESULTS.clear()
        proton_check._TOKEN = ""
        proton_check.set_enabled(None)

    def test_an_invalid_reply_drops_the_address(self):
        def sender(_message):
            raise RecipientRejected(550, b"5.1.1 user unknown")

        status = proton_check.probe_address(
            "ada@studio.com",
            sender=sender,
            reader=lambda: [],
            wait=0,
            config=CONFIG,
        )
        self.assertEqual(status, "reject")

    def test_a_policy_refusal_keeps_the_question_open(self):
        def sender(_message):
            raise RecipientRejected(550, b"5.7.1 relay access denied")

        status = proton_check.probe_address(
            "ada@studio.com",
            sender=sender,
            reader=lambda: [],
            wait=0,
            config=CONFIG,
        )
        self.assertEqual(status, "unknown")

    def test_no_invalid_reply_keeps_the_address(self):
        sent = []

        def sender(message):
            sent.append(message)

        status = proton_check.probe_address(
            "ada@studio.com",
            sender=sender,
            reader=lambda: [sent[0].as_bytes()],
            wait=0,
            config=CONFIG,
        )
        self.assertEqual(status, "ok")
        self.assertEqual(sent[0]["To"], "ada@studio.com")
        self.assertEqual(sent[0]["Subject"], "Delivery check")
        self.assertIn(proton_check._TOKEN, sent[0].get_content())

    def test_a_bounce_drops_the_address(self):
        def sender(_message):
            return None

        def reader():
            token = proton_check._TOKEN
            notice = (
                "From: Mail Delivery Subsystem <mailer-daemon@protonmail.com>\r\n"
                "Subject: Undelivered Mail Returned to Sender\r\n"
                "\r\n"
                "Action: failed\r\n"
                "Status: 5.1.1\r\n"
                "Final-Recipient: rfc822; ada@studio.com\r\n"
                f"Delivery check {token}\r\n"
            )
            return [notice.encode()]

        status = proton_check.probe_address(
            "ada@studio.com",
            sender=sender,
            reader=reader,
            wait=0,
            config=CONFIG,
        )
        self.assertEqual(status, "reject")

    def test_cleanup_deletes_only_this_run(self):
        deleted = []

        def sender(_message):
            return None

        proton_check.probe_address(
            "ada@studio.com",
            sender=sender,
            reader=lambda: [],
            wait=0,
            config=CONFIG,
        )
        token = proton_check._TOKEN

        def deleter(value):
            deleted.append(value)
            return 2

        self.assertEqual(proton_check.clear_checks(deleter=deleter), 2)
        self.assertEqual(deleted, [token])

    def test_cleanup_does_nothing_before_a_send(self):
        def deleter(_token):
            raise AssertionError("nothing was sent")

        self.assertEqual(proton_check.clear_checks(deleter=deleter), 0)

    def test_a_closed_bridge_uses_the_mail_window(self):
        calls = []

        def fake_check(address, token, wait):
            calls.append((address, token, wait))
            return "signin"

        with (
            mock.patch.object(proton_check, "bridge_listening", return_value=False),
            mock.patch("email_checker.proton_web.check_address", fake_check),
        ):
            status = proton_check.probe_address("ada@studio.com", wait=0, config=CONFIG)
        self.assertEqual(status, "signin")
        self.assertEqual(calls[0][0], "ada@studio.com")
        self.assertTrue(calls[0][1])

    def test_a_running_bridge_sends_through_smtp(self):
        sent = []

        def fake_send(_config, message):
            sent.append(message)

        with (
            mock.patch.object(proton_check, "bridge_listening", return_value=True),
            mock.patch.object(proton_check, "_smtp_send", side_effect=fake_send),
        ):
            status = proton_check.probe_address(
                "ada@studio.com",
                reader=lambda: [],
                wait=0,
                config=CONFIG,
            )
        self.assertEqual(status, "ok")
        self.assertEqual(sent[0]["To"], "ada@studio.com")

    def test_cleanup_uses_the_mail_window_when_bridge_is_closed(self):
        proton_check._TOKEN = "run-token"
        proton_check.set_enabled(True)
        with (
            mock.patch.object(proton_check, "load_config", return_value=CONFIG),
            mock.patch.object(proton_check, "bridge_listening", return_value=False),
            mock.patch("email_checker.proton_web.clear_messages", return_value=1) as clear,
        ):
            removed = proton_check.clear_checks()
        self.assertEqual(removed, 1)
        clear.assert_called_once_with("run-token")


if __name__ == "__main__":
    unittest.main()
