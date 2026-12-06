# Email checker

Standalone checker for one question: should this address stay on a prospect list?

A search run uses the local checks only. Clearout is optional and stays off that path.

## Local checks

An address is dropped when any of these is true:

- The syntax is not a usable email.
- The domain, or a parent domain, is on the disposable blocklist.
- DNS says the domain does not exist, has no mail server, or publishes a null MX.

An address is kept when the domain has an MX record, or no MX but an A or AAAA record. A DNS timeout is kept, because a timeout is not proof the mailbox is bad. Addresses on `.example`, `.test`, `.invalid`, and `.localhost` are kept so sample data can run without a public mailbox. Role mailboxes such as `support@` are kept.

The disposable list is the CC0 blocklist from [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains). Add more domains, one per line, by setting `EMAIL_CHECKER_EXTRA_DOMAINS` to a file path. Gmail, Outlook, iCloud, and the other large mailbox providers in the checker are never treated as disposable.

## Run it alone

From the MobileGems repo, with its virtualenv:

```bash
.venv/bin/python -m pip install -r email-checker/requirements.txt
.venv/bin/python email-checker/check person@example.com other@mailinator.com
.venv/bin/python email-checker/check --json person@example.com
```

Exit code 0 means every address was kept. Exit code 1 means at least one was dropped.

To copy this folder out as its own tool, install `email-checker/requirements.txt` and run `python check person@example.com` from this folder.

## Clearout

[Clearout instant verify](https://docs.clearout.io/developers/api/email-verify.md) spends credits and is limited to a few dozen calls a minute, so a search does not call it.

```bash
export CLEAROUT_API_TOKEN="your-token"
.venv/bin/python email-checker/check --clearout person@example.com
```

`--clearout` runs the local checks first. When those already drop the address, Clearout is not called. When they keep it, a Clearout `safe_to_send` of `no`, or `disposable: yes`, drops it.

## Tests

```bash
.venv/bin/python -m unittest discover -s email-checker/tests
```
