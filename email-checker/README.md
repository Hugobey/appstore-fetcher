# Email checker

Standalone checker for one question: should this address stay on a prospect list?

## What it checks

An address is dropped when any of these is true:

- The syntax is not a usable email.
- The domain, or a parent domain, is on the disposable blocklist.
- DNS says the domain does not exist, has no mail server, or publishes a null MX.
- Proton reports that the mailbox does not exist.

An address is kept when Proton does not report it as invalid. A DNS timeout is kept, because a timeout is not proof the mailbox is bad. When Proton does not answer, the address is kept for the same reason. Addresses on `.example`, `.test`, `.invalid`, and `.localhost` are kept so sample data can run without a delivery check. Role mailboxes such as `support@` are kept and marked as role mailboxes.

The local disposable list is the CC0 blocklist from [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains). Add more domains, one per line, by setting `EMAIL_CHECKER_EXTRA_DOMAINS` to a file path. Gmail, Outlook, iCloud, and the other large mailbox providers in the checker are never treated as disposable.

## Mailbox check

Addresses that pass the local checks are sent a short delivery check from Proton Mail. The checker opens Proton Mail in Chrome, signs in with the saved username and password, fills the recipient, subject, and message, and sends it. It then reads the message Proton received. When Proton refuses the address in the composer, that notice is the reply. A sent copy of the check is not a reply. If Proton asks for a verification code, finish that step in the window. The checker does not open port 25.

[Proton Mail Bridge](https://proton.me/mail/bridge) is used when it is running and `credentials/proton-bridge.json` exists. Copy `credentials/proton-bridge.example.json` and put in the Bridge username and SMTP password. That file stays out of git. When Bridge is not running, the checker uses the Proton Mail window. A valid mailbox receives the check. An invalid reply removes the address. A relay or policy refusal keeps it. When the check or the search selection finishes, the delivery checks and their bounce notices are deleted from Proton.

`wait_seconds` is how long the checker listens for that reply. `EMAIL_CHECKER_PROTON=0` skips the send. `EMAIL_CHECKER_PROTON_WAIT` overrides the wait.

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

The unit tests do not connect to Proton.
