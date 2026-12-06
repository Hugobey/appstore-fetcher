# Email checker

Standalone checker for one question: should this address stay on a prospect list?

## What it checks

An address is dropped when any of these is true:

- The syntax is not a usable email.
- The domain, or a parent domain, is on the disposable blocklist.
- DNS says the domain does not exist, has no mail server, or publishes a null MX.
- The Clearout page says the address is disposable.

An address is kept when the domain accepts mail and the page does not call it disposable. A DNS timeout is kept, because a timeout is not proof the mailbox is bad. Addresses on `.example`, `.test`, `.invalid`, and `.localhost` are kept so sample data can run without a public mailbox. Role mailboxes such as `support@` are kept.

The local disposable list is the CC0 blocklist from [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains). Add more domains, one per line, by setting `EMAIL_CHECKER_EXTRA_DOMAINS` to a file path. Gmail, Outlook, iCloud, and the other large mailbox providers in the checker are never treated as disposable.

## Clearout page

Addresses that pass the local checks are typed into [Clearout's disposable email checker](https://clearout.io/disposable-email-checker) with Puppeteer and Chrome. The result is read from the page. The Clearout API is not called.

The page has a daily limit. When it says the limit is reached, the address is kept and the checker says `clearout_limit`. Later addresses in the same run do not keep clicking the page.

```bash
cd email-checker
npm install
cd ..
.venv/bin/python email-checker/check ada@studio.com
.venv/bin/python email-checker/check --show ada@studio.com
```

`--show` leaves the Chrome window visible. Set `CHROME_PATH` if Chrome is not in the usual place.

## Run it alone

```bash
.venv/bin/python -m pip install -r email-checker/requirements.txt
.venv/bin/python email-checker/check person@example.com
```

Exit code 0 means every address was kept. Exit code 1 means at least one was dropped.

To copy this folder out as its own tool, install `email-checker/requirements.txt`, run `npm install` in the folder, and run `python check person@example.com` from the folder.

## Tests

```bash
.venv/bin/python -m unittest discover -s email-checker/tests
```

The unit tests do not open Chrome.
