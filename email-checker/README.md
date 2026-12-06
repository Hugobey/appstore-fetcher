# Email checker

Standalone checker for one question: should this address stay on a prospect list?

## What it checks

An address is dropped when any of these is true:

- The syntax is not a usable email.
- The domain, or a parent domain, is on the disposable blocklist.
- DNS says the domain does not exist, has no mail server, or publishes a null MX.
- The mail server says the mailbox does not exist.

An address is kept when the mail server accepts it. A DNS timeout is kept, because a timeout is not proof the mailbox is bad. A server that does not answer, and a domain that accepts every address, are kept for the same reason. Addresses on `.example`, `.test`, `.invalid`, and `.localhost` are kept so sample data can run without a public mailbox. Role mailboxes such as `support@` are kept and marked as role mailboxes.

The local disposable list is the CC0 blocklist from [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains). Add more domains, one per line, by setting `EMAIL_CHECKER_EXTRA_DOMAINS` to a file path. Gmail, Outlook, iCloud, and the other large mailbox providers in the checker are never treated as disposable.

## Mailbox check

Addresses that pass the local checks are read to the domain's mail server: connect, greet, name a sender, and ask if the recipient is accepted. The dialogue stops there. No message is sent.

The server has to allow a connection on port 25. When it does not answer, the address is kept and the checker says `smtp_unchecked`. A reply that only refuses a relay, or cites a sending policy, is kept for the same reason: it does not say the mailbox is missing. A domain that accepts every address is kept as `catch_all`. When this computer cannot reach port 25, the checker tries once, keeps the address, and skips that step for the rest of the run.

From the MobileGems folder:

```bash
./check-email
```

The command asks for the address, then shows what it is doing.

## Run it alone

```bash
.venv/bin/python -m pip install -r email-checker/requirements.txt
./check-email
```

Exit code 0 means every address was kept. Exit code 1 means at least one was dropped.

To copy this folder out as its own tool, install `email-checker/requirements.txt` and run `python check person@example.com` from the folder.

## Tests

```bash
.venv/bin/python -m unittest discover -s email-checker/tests
```

The unit tests do not connect to a mail server.
