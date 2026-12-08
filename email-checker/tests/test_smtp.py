import sys
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import socket

from email_checker.smtp_check import (
    SmtpVerdict,
    TlsRetry,
    _first_socket,
    _race_connections,
    classify_reply,
    probe,
    reset_limits,
    run_dialogue,
)


class ScriptedSession:
    def __init__(self, replies, *, tls=False, fail_tls=False):
        self.replies = list(replies)
        self.tls = tls
        self.fail_tls = fail_tls
        self.closed = False
        self.commands = []

    def ehlo(self):
        extensions = {"starttls"} if self.tls else set()
        return 250, "hello", extensions

    def helo(self):
        return 250, "hello", set()

    def starttls(self):
        if self.fail_tls:
            raise OSError("certificate mismatch")
        self.tls = False

    def mail_from(self, sender):
        self.commands.append(("MAIL", sender))
        return self._take()

    def rcpt(self, address):
        self.commands.append(("RCPT", address))
        return self._take()

    def close(self):
        self.closed = True

    def _take(self):
        code, text = self.replies.pop(0)
        return code, text


class SmtpDialogueTests(unittest.TestCase):
    def tearDown(self):
        reset_limits()

    def test_codes_are_classified_without_treating_policy_as_invalid(self):
        self.assertEqual(classify_reply(250, "OK"), "accepted")
        self.assertEqual(classify_reply(251, "User not local; will forward"), "accepted")
        self.assertEqual(classify_reply(550, "5.1.1 The email account does not exist"), "rejected")
        self.assertEqual(classify_reply(550, "user unknown"), "rejected")
        self.assertEqual(classify_reply(553, "5.1.1 no such user"), "rejected")
        self.assertEqual(classify_reply(550, "5.7.1 Relay access denied"), "blocked")
        self.assertEqual(classify_reply(550, "Recipient address rejected: Access denied"), "blocked")
        self.assertEqual(
            classify_reply(
                554,
                "5.7.1 [HM08] Message rejected due to local policy. Please visit https://support.apple.com/en-us/HT204137",
            ),
            "policy",
        )
        self.assertEqual(classify_reply(450, "4.2.1 mailbox temporarily unavailable"), "temporary")
        self.assertEqual(classify_reply(451, "try again later"), "temporary")
        self.assertEqual(classify_reply(452, "insufficient storage"), "temporary")
        self.assertEqual(classify_reply(421, "too many connections"), "temporary")
        self.assertEqual(classify_reply(550, "Requested action not taken"), "blocked")

    def test_accepted_recipient_and_rejected_random_address_is_not_a_catch_all(self):
        session = ScriptedSession([(250, "OK"), (250, "OK"), (550, "5.1.1 user unknown")])
        recipient, catchall = run_dialogue(session, "ada@studio.com")
        self.assertEqual(recipient, "accepted")
        self.assertEqual(catchall, "no")
        self.assertTrue(session.commands[1][1].startswith("ada@"))
        self.assertNotEqual(session.commands[1][1], session.commands[2][1])
        self.assertTrue(session.commands[2][1].endswith("@studio.com"))

    def test_two_accepts_are_a_catch_all_and_the_domain_is_not_probed_again(self):
        first = ScriptedSession([(250, "OK"), (250, "OK"), (250, "OK")])
        recipient, catchall = run_dialogue(first, "ada@studio.com")
        self.assertEqual((recipient, catchall), ("accepted", "yes"))
        second = ScriptedSession([(250, "OK"), (250, "OK")])
        recipient, catchall = run_dialogue(second, "other@studio.com")
        self.assertEqual((recipient, catchall), ("accepted", "yes"))
        self.assertEqual(len(second.commands), 2)

    def test_an_inconclusive_second_reply_does_not_count_as_valid(self):
        session = ScriptedSession([(250, "OK"), (250, "OK"), (452, "try later")])
        recipient, catchall = run_dialogue(session, "ada@studio.com")
        self.assertEqual(recipient, "accepted")
        self.assertEqual(catchall, "unknown")

    def test_a_blocked_server_stops_further_probes_of_that_domain(self):
        calls = []

        def connect(host, port, timeout, tls=True):
            calls.append(host)
            return ScriptedSession([(250, "OK"), (550, "5.7.1 policy rejection")])

        first = probe("ada@studio.com", ["mx.studio.com"], connect=connect)
        second = probe("other@studio.com", ["mx.studio.com"], connect=connect)
        self.assertEqual(first.recipient, "blocked")
        self.assertEqual(first.connection, "ok")
        self.assertEqual(second.connection, "skipped")
        self.assertEqual(calls, ["mx.studio.com"])

    def test_timeouts_and_refusals_try_the_next_host_and_stay_unknown(self):
        def connect(host, port, timeout, tls=True):
            if host == "mx1.studio.com":
                raise TimeoutError("timed out")
            raise ConnectionRefusedError("refused")

        verdict = probe("ada@studio.com", ["mx1.studio.com", "mx2.studio.com"], connect=connect)
        self.assertEqual(verdict.connection, "refused")
        self.assertEqual(verdict.recipient, "skipped")
        self.assertIsInstance(verdict, SmtpVerdict)

    def test_starttls_failure_reconnects_once_without_tls(self):
        seen = []

        def connect(host, port, timeout, tls=True):
            seen.append(tls)
            if tls:
                return ScriptedSession([], tls=True, fail_tls=True)
            return ScriptedSession([(250, "OK"), (250, "OK"), (550, "5.1.1 user unknown")])

        verdict = probe("ada@studio.com", ["mx.studio.com"], connect=connect)
        self.assertEqual(seen, [True, False])
        self.assertEqual(verdict.recipient, "accepted")
        self.assertEqual(verdict.catchall, "no")

    def test_a_local_policy_reply_stops_without_a_second_recipient(self):
        session = ScriptedSession([
            (250, "OK"),
            (554, "5.7.1 [HM08] Message rejected due to local policy"),
        ])
        recipient, catchall = run_dialogue(session, "contact@bluecometlabs.co")
        self.assertEqual(recipient, "policy")
        self.assertEqual(catchall, "unknown")
        self.assertEqual(len(session.commands), 2)

    def test_several_addresses_share_one_timeout_budget(self):
        def resolve(_host, _port, type=0):
            return [(None, None, None, None, (f"203.0.113.{index}", 25)) for index in range(6)]

        allotted = []

        def connect_to(_sockaddr, timeout):
            allotted.append(timeout)
            raise TimeoutError("timed out")

        with self.assertRaises(TimeoutError):
            _first_socket("mx.example", 25, 8, connect_to=connect_to, resolve=resolve)
        self.assertEqual(len(allotted), 6)
        self.assertTrue(all(item <= 4.01 for item in allotted))

        slept = []

        def slow(_sockaddr, timeout):
            slept.append(timeout)
            time.sleep(0.3)
            raise TimeoutError("timed out")

        started = time.monotonic()
        with self.assertRaises(TimeoutError):
            _first_socket("mx.example", 25, 0.7, connect_to=slow, resolve=resolve)
        self.assertLess(time.monotonic() - started, 1.1)
        self.assertLess(len(slept), 6)

    def test_ipv6_is_used_when_ipv4_stalls(self):
        def open_socket(family, _socktype, _proto, _sockaddr, timeout):
            if family == socket.AF_INET:
                time.sleep(min(timeout, 0.4))
                raise TimeoutError("timed out")
            return "ipv6"

        started = time.monotonic()
        result = _race_connections(
            [
                (socket.AF_INET6, socket.SOCK_STREAM, 0, "", ("2001:db8::1", 25)),
                (socket.AF_INET, socket.SOCK_STREAM, 0, "", ("203.0.113.1", 25)),
            ],
            2,
            open_socket,
        )
        self.assertEqual(result, "ipv6")
        self.assertLess(time.monotonic() - started, 0.3)

    def test_the_session_is_closed_after_a_reply(self):
        session = ScriptedSession([(250, "OK"), (550, "5.1.1 user unknown")])

        def connect(host, port, timeout, tls=True):
            return session

        probe("ada@studio.com", ["mx.studio.com"], connect=connect)
        self.assertTrue(session.closed)

    def test_tls_retry_is_a_local_signal(self):
        with self.assertRaises(TlsRetry):
            raise TlsRetry


if __name__ == "__main__":
    unittest.main()
