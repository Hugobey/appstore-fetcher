# Email checker

Standalone checker for one question: should this address stay on a prospect list?

## What it checks

`./check-email` asks `What's the email address to check?` and then runs the checks in order. Several addresses can be given on that line, as separate arguments, in a file, or through a pipe. Up to four domains are checked at the same time, and each report is printed as soon as that address finishes. Addresses on one domain are checked one after another.

An address is INVALID when any of these is true:

- The syntax is not a usable email.
- The domain, or a parent domain, is on the disposable blocklist.
- DNS says the domain does not exist, has no mail server, or publishes a null MX.
- The domain has no MX record and its own address does not accept a mail connection.
- The domain's mail server explicitly rejects the recipient.

An address is VALID only when the mail server accepts that recipient and rejects a random address on the same domain. A server that accepts every recipient is CATCH-ALL, not VALID. A timeout, a refused connection, a temporary SMTP error, or a server that hides mailbox status is UNKNOWN. UNKNOWN and CATCH-ALL stay on the prospect list. INVALID is removed.

The checker does not send a message. It does not sign in to an email account. SMTP stops after RCPT TO.

Addresses on `.example`, `.test`, `.invalid`, and `.localhost` are kept so sample data can run without a probe. Role mailboxes such as `support@` stay and are marked as role mailboxes. A DNS timeout is kept, because a timeout is not proof the mailbox is bad.

The local disposable list is the CC0 blocklist from [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains). Add more domains, one per line, by setting `EMAIL_CHECKER_EXTRA_DOMAINS` to a file path. Gmail, Outlook, iCloud, and Proton are never treated as disposable.

## Mailbox check

Domains with an MX record are checked at that host, in preference order, at most three hosts. A domain with no MX but an A or AAAA record is checked at the domain itself. The client says EHLO, uses STARTTLS when the server offers it, then `MAIL FROM:<>` and `RCPT TO`. If STARTTLS fails, it tries once more without TLS. The connection is always closed.

A second RCPT TO uses one random address on that domain. The same domain is not probed again after a block, and a catch-all answer is remembered for the rest of the run.

`EMAIL_CHECKER_SMTP=0` skips the mail-server conversation. `EMAIL_CHECKER_SMTP_TIMEOUT` is the whole mail-server check in seconds (default 8). One host can publish several addresses; they share that budget instead of each waiting the full time. `EMAIL_CHECKER_SMTP_DEBUG=1` prints the SMTP replies.

A reply such as `554 5.7.1` "Message rejected due to local policy" means the server refused the sender. It does not prove the mailbox is missing, so the address stays and the report says `Rejected by policy`. Set `EMAIL_CHECKER_POLICY=drop` to remove those addresses. A timeout against a published MX record still stays, because that server never answered. A domain with no MX record is removed when its own address does not accept the connection.

Major providers often refuse mailbox enumeration. Those addresses come back UNKNOWN.

From the MobileGems folder:

```bash
./check-email
./check-email founder@somecompany.com other@example.com
./check-email addresses.txt
```

A list file has one address per line. Commas work too. Lines that start with `#` are skipped. The same address is checked once.

The command asks for the address, then prints one line per check:

```text
EMAIL: founder@somecompany.com

[✓] Syntax: Valid
[✓] Domain: Exists
[✓] MX Records: Found
[✓] SMTP Connection: Successful
[?] Recipient: Cannot be determined

RESULT: UNKNOWN
REASON: Server does not disclose mailbox validity
```

## Run it alone

```bash
.venv/bin/python -m pip install -r email-checker/requirements.txt
./check-email
```

Exit code 0 means no address was INVALID. Exit code 1 means at least one was INVALID.

## Tests

```bash
.venv/bin/python -m unittest discover -s email-checker/tests
```

The unit tests do not open a network connection.
