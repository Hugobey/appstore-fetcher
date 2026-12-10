"""Google Sheets CRM. Existing rows are never overwritten or deleted."""

from __future__ import annotations

import json
import logging
import re
import time
from datetime import date
from pathlib import Path

from modules.config import project_path
from modules.deduplication import DedupIndex, canonical_url, identity_from_url
from modules.errors import CRMError
from modules.labels import TEAM_LABELS
from modules.models import Lead
from modules.outreach import render_template
from modules.discovery import buy_signal
from modules.enricher import bucket_mrr_text
from modules.scoring import bayesian_score, quality_filter_reason
from modules.sheets_crm import (
    CRM_COLUMNS,
    apply_crm_layout,
    migrate_sheet_values,
    schema_is_current,
)

LOGGER = logging.getLogger("prospecting.crm")

# One values.append can carry many rows. 500 stays well under the request
# size limit, and one request counts as one write against the 60/minute quota.
_APPEND_CHUNK = 500
_QUOTA_ATTEMPTS = 6
_QUOTA_WAIT_SECONDS = 65

BASE_HEADERS = [
    "App Name",
    "Developer",
    "Target Email",
    "Contact Name",
    "App Store URL",
    "Last Update Date",
    "Status",
    "Email Subject",
    "Generated Body",
    "Sent Date",
]
EXTRA_HEADERS = [
    "Lead Score",
    "Email Source",
    "Email Type",
    "Platform",
    "Ratings",
    "Review Count",
    "Category",
    "App Store ID",
    "Developer Website",
    "Notes",
]
# A blank worksheet gets this row. Generated Body and Email Subject are absent.
BLANK_HEADERS = list(CRM_COLUMNS)
STATUS_NEW = "New"
STATUS_TO_CONTACT = "To Contact"
STATUS_MISSING = "Missing email"
STATUS_SUPPRESSED = "Suppressed"
STATUS_SENT = "Sent"
_LAYOUT_COLUMNS = [
    "Contact Email",
    "Follow-Up Date",
    "Last Contacted",
    "Estimated MRR",
]


def column_letter(number: int) -> str:
    letters = ""
    while number:
        number, remainder = divmod(number - 1, 26)
        letters = chr(65 + remainder) + letters
    return letters


def safe_cell(value) -> str:
    if value is None:
        return ""
    text = str(value)
    # An empty string is a substring of every string, so test the first character.
    if text and text[0] in "=+-@":
        return "'" + text
    return text


def find_header_row(values: list[list[str]]) -> int | None:
    """Return a 0-based row index that contains the CRM headers."""
    for index, row in enumerate(values[:10]):
        normalized = {" ".join(str(cell).strip().lower().split()) for cell in row}
        has_name = "app name" in normalized or "appname" in normalized
        has_url = "app store url" in normalized or "appstore url" in normalized
        if has_name and has_url:
            return index
    return None


def headers_to_add(existing: list[str]) -> list[str]:
    present = {str(cell).strip().lower() for cell in existing if str(cell).strip()}
    wanted = list(EXTRA_HEADERS) + list(_LAYOUT_COLUMNS)
    return [header for header in wanted if header.lower() not in present]


def row_for_lead(lead: Lead, headers: list[str], subject: str, body: str, status: str) -> list[str]:
    primary = lead.primary_email
    others = [item.address for item in lead.emails if not primary or item.address != primary.address]
    notes = _notes(lead, others)
    values = {
        "App Name": lead.app_name,
        "Appname": lead.app_name,
        "Developer": lead.developer_name,
        "Developer / Seller": (lead.seller_name or lead.developer_name or "").strip(),
        "Average Rating": _rating_text(lead.average_rating),
        "Bayesian Score": _score_text(lead),
        "Rating Count": "" if lead.rating_count is None else lead.rating_count,
        "Target Email": primary.address if primary else "",
        "Contact Email": primary.address if primary else "",
        "Contact Name": lead.contact_name,
        "Contact": _contact_cell(lead),
        "App Store URL": lead.app_store_url,
        "Appstore URL": lead.app_store_url,
        "Last Update Date": lead.last_update or "",
        "Status": status,
        "Follow-Up Date": "",
        "Last Contacted": "",
        "Last contacted": "",
        "Email Subject": subject,
        "Generated Body": body,
        "Sent Date": "",
        "Lead Score": "" if lead.score_normalized is None else lead.score_normalized,
        "Buy Signal": lead.buy_signal or buy_signal(lead),
        "Estimated MRR": bucket_mrr_text(lead.estimated_mrr or ""),
        "Email Source": primary.source_url if primary else "",
        "Email Type": _email_type_label(primary.email_type) if primary else "",
        "Platform": "iOS" if lead.platform == "ios" else "Android" if lead.platform == "android" else lead.platform,
        "Ratings": "" if lead.rating_count is None else lead.rating_count,
        "Rating count": "" if lead.rating_count is None else lead.rating_count,
        "Review Count": "" if lead.review_count is None else lead.review_count,
        "Review count": "" if lead.review_count is None else lead.review_count,
        "Category": lead.category,
        "App Store ID": lead.app_store_id,
        "Developer Website": lead.developer_website,
        "Website": lead.developer_website,
        "Notes": notes,
    }
    return [safe_cell(values.get(header, "")) for header in headers]


def _rating_text(value) -> str:
    if value is None or value == "":
        return ""
    try:
        number = float(value)
    except (TypeError, ValueError):
        return str(value)
    return f"{number:.2f}".rstrip("0").rstrip(".")


def _score_text(lead: Lead) -> str:
    score = lead.bayesian_score
    if score is None:
        score = bayesian_score(lead.average_rating, lead.rating_count)
    if score is None:
        return ""
    return f"{float(score):.2f}"


def _lead_sort_key(lead: Lead) -> tuple:
    raw = _score_text(lead)
    try:
        score = float(raw)
    except (TypeError, ValueError):
        return (1, 0.0, lead.app_name or "")
    return (0, -score, lead.app_name or "")


def _contact_cell(lead: Lead) -> str:
    """One column for the person and the developer. Matching names are not repeated."""
    contact = (lead.contact_name or "").strip()
    developer = (lead.developer_name or "").strip()
    if contact and developer and contact.lower() != developer.lower():
        return f"{contact} ({developer})"
    return contact or developer


def _email_type_label(value: str) -> str:
    return {"founder": "Founder", "general": "General", "support": "Support"}.get(value, value)


def _notes(lead: Lead, other_emails: list[str]) -> str:
    parts = []
    icp = TEAM_LABELS.get(lead.developer_type)
    if icp:
        evidence = f" {lead.icp_reason}" if lead.icp_reason else ""
        parts.append(f"ICP: {icp}.{evidence}")
    if lead.score_normalized is not None:
        parts.append(
            f"Score {lead.score_normalized}/100 from {lead.score_points}/{lead.score_known_max} known points."
        )
    if lead.score_missing:
        parts.append("Missing: " + ", ".join(lead.score_missing) + ".")
    awarded = [item["detail"] for item in lead.score_breakdown if item.get("status") == "awarded"]
    if awarded:
        parts.append(" ".join(awarded))
    if other_emails:
        parts.append("Other public emails: " + ", ".join(other_emails) + ".")
    if lead.enrichment_note:
        parts.append(lead.enrichment_note)
    return " ".join(parts)[:1500]


def import_status(lead: Lead, suppressed: set[str]) -> tuple[str, str, str]:
    primary = lead.primary_email
    if primary and primary.address.lower() in suppressed:
        return STATUS_SUPPRESSED, "", ""
    return (STATUS_TO_CONTACT if primary else STATUS_MISSING), "", ""


def build_import_row(lead: Lead, headers: list[str], template: dict | None, suppressed: set[str]) -> list[str]:
    status, _subject, _body = import_status(lead, suppressed)
    subject = ""
    body = ""
    if status not in {STATUS_MISSING, STATUS_SUPPRESSED} and template is not None:
        subject = render_template(template.get("subject", ""), lead)
        body = render_template(template.get("body", ""), lead)
    return row_for_lead(lead, headers, subject, body, status)


class GoogleSheetCRM:
    def __init__(self, spreadsheet, worksheet, header_row: int, headers: list[str], migrated: bool = False):
        self.spreadsheet = spreadsheet
        self.worksheet = worksheet
        self.header_row = header_row
        self.headers = headers
        self.migrated = migrated
        self._index: DedupIndex | None = None
        self._records: list[dict] | None = None
        self._count: int | None = None
        self._urls: dict[int, str] = {}

    @classmethod
    def connect(cls, settings: dict) -> "GoogleSheetCRM":
        path = project_path(settings["credentials_file"])
        email = _service_account_email(path)
        try:
            import gspread
            from google.oauth2.service_account import Credentials
        except ImportError as exc:
            raise CRMError("gspread and google-auth are not installed. Run: pip install -r requirements.txt") from exc
        if not path.exists():
            raise CRMError(_missing_credentials_message(path))
        scopes = ["https://www.googleapis.com/auth/spreadsheets"]
        try:
            credentials = Credentials.from_service_account_file(str(path), scopes=scopes)
            client = gspread.authorize(credentials)
            spreadsheet = client.open_by_key(settings["spreadsheet_id"])
        except Exception as exc:
            raise CRMError(_connect_error(exc, path, email, settings["spreadsheet_id"])) from exc
        worksheet = _open_worksheet(spreadsheet, settings.get("worksheet_name") or "")
        try:
            values = _sheet_call(worksheet.get_all_values, "reading the worksheet")
        except Exception as exc:
            raise CRMError(f"Could not read the worksheet {worksheet.title!r}: {exc}") from exc
        header_index = find_header_row(values)
        if header_index is None:
            if any(any(str(cell).strip() for cell in row) for row in values):
                raise CRMError(
                    f"Worksheet {worksheet.title!r} has data but no App Name and App Store URL headers. "
                    "The sheet was not changed."
                )
            try:
                headers = install_blank_headers(worksheet)
            except Exception as exc:
                raise CRMError(f"Could not write the header row: {exc}") from exc
            return cls(spreadsheet, worksheet, 1, headers)
        raw_headers = list(values[header_index])
        headers = [str(cell).strip() for cell in raw_headers]
        while headers and not headers[-1]:
            headers.pop()
        if schema_is_current(headers):
            return cls(spreadsheet, worksheet, header_index + 1, headers)
        grid = migrate_sheet_values(values, header_index)
        width = max((len(row) for row in values[header_index:]), default=len(headers))
        try:
            _write_migrated(worksheet, header_index + 1, grid, width)
        except Exception as exc:
            raise CRMError(f"Could not migrate the CRM columns: {exc}") from exc
        LOGGER.info("Migrated CRM headers to the current schema.")
        return cls(spreadsheet, worksheet, header_index + 1, list(CRM_COLUMNS), migrated=True)

    def load_rows(self, *, refresh: bool = False) -> tuple[DedupIndex, int, list[dict]]:
        """Read the sheet once per session. Later imports reuse this index."""
        if not refresh and self._index is not None:
            return self._index, int(self._count or 0), list(self._records or [])
        try:
            values = _sheet_call(self.worksheet.get_all_values, "reading the CRM")
        except Exception as exc:
            raise CRMError(f"Could not read the CRM: {exc}") from exc
        index = DedupIndex()
        records = []
        urls: dict[int, str] = {}
        count = 0
        for offset, row in enumerate(values[self.header_row :], start=self.header_row + 1):
            record = _row_record(self.headers, row, offset)
            if not record:
                continue
            count += 1
            records.append(record)
            platform = (record.get("platform_key") or record.get("parsed_platform"))
            app_id = record.get("app_store_id") or record.get("parsed_id")
            index.add(platform, app_id, record.get("url"), record.get("app_name"), record.get("developer"))
            url = record.get("url") or ""
            if url:
                urls[int(record["row_number"])] = url
        self._index = index
        self._records = records
        self._count = count
        self._urls = urls
        return index, count, list(records)

    def append_leads(self, leads: list[Lead], template: dict | None, suppressed: set[str]) -> tuple[int, int]:
        """Append every new lead. One request carries up to 500 rows."""
        pending, skipped = self._pending_rows(leads, template, suppressed)
        if not pending:
            return 0, skipped
        numbers = self._write_rows(pending)
        return len(numbers), skipped

    def append_one(self, lead: Lead, template: dict | None, suppressed: set[str]) -> int | None:
        """Append one qualified lead. Return its row number, or None when it is already present."""
        if quality_filter_reason(lead):
            LOGGER.info("Skipped %s before append", lead.dedup_id())
            return None
        pending, _skipped = self._pending_rows([lead], template, suppressed)
        if not pending:
            return None
        numbers = self._write_rows(pending)
        return numbers[0] if numbers else None

    def _pending_rows(
        self,
        leads: list[Lead],
        template: dict | None,
        suppressed: set[str],
    ) -> tuple[list[tuple[Lead, list[str]]], int]:
        index, _count, _records = self.load_rows()
        pending = []
        skipped = 0
        staged: set[str] = set()
        ordered = [lead for lead in leads if not quality_filter_reason(lead)]
        ordered.sort(key=_lead_sort_key)
        for lead in ordered:
            key = lead.dedup_id()
            if index.contains_lead(lead) or key in staged:
                skipped += 1
                LOGGER.info("Skipped duplicate %s", key)
                continue
            staged.add(key)
            pending.append((lead, build_import_row(lead, self.headers, template, suppressed)))
        return pending, skipped

    def _write_rows(self, pending: list[tuple[Lead, list[str]]]) -> list[int | None]:
        numbers: list[int | None] = []
        try:
            for start in range(0, len(pending), _APPEND_CHUNK):
                chunk = pending[start : start + _APPEND_CHUNK]
                rows = [row for _lead, row in chunk]
                result = _sheet_call(
                    lambda rows=rows: self.worksheet.append_rows(rows, value_input_option="RAW"),
                    "appending CRM rows",
                )
                first = _row_from_append(result)
                for offset, (lead, _row) in enumerate(chunk):
                    number = first + offset if first else None
                    if number is None:
                        LOGGER.error("Appended %s but the sheet did not return a row number.", lead.dedup_id())
                    self._remember(lead, number)
                    numbers.append(number)
        except Exception as exc:
            saved = len(numbers)
            if saved:
                raise CRMError(
                    f"Google Sheets saved {saved} of {len(pending)} new row(s), then stopped. "
                    f"Import again to write the rest. Error: {exc}"
                ) from exc
            if len(pending) == 1:
                raise CRMError(
                    f"Google Sheets rejected the append for {pending[0][0].app_name}: {exc}"
                ) from exc
            raise CRMError(f"Google Sheets rejected the append. No rows were written. Error: {exc}") from exc
        return numbers

    def _remember(self, lead: Lead, row_number: int | None) -> None:
        if self._index is None:
            self._index = DedupIndex()
            self._count = 0
            self._records = []
        self._index.add_lead(lead)
        self._count = int(self._count or 0) + 1
        if not row_number:
            return
        number = int(row_number)
        self._urls[number] = lead.app_store_url or ""
        if self._records is None:
            return
        primary = lead.primary_email
        self._records.append(
            {
                "row_number": number,
                "app_name": lead.app_name or "",
                "developer": lead.developer_name or "",
                "email": primary.address if primary else "",
                "contact_name": lead.contact_name or "",
                "url": lead.app_store_url or "",
                "status": "",
                "subject": "",
                "body": "",
                "sent_date": "",
                "app_store_id": lead.app_store_id or "",
                "platform_key": lead.platform,
                "parsed_platform": lead.platform,
                "parsed_id": lead.app_store_id or "",
            }
        )

    def update_estimated_mrr(self, row_number: int, expected_url: str, value: str) -> None:
        """Write one non-empty estimate. Empty and failed lookups must not call this."""
        text = bucket_mrr_text((value or "").strip())
        if not text:
            LOGGER.info("Skipped empty MRR write for row %s.", row_number)
            return
        mrr_col = _column_number(self.headers, "Estimated MRR")
        url_col = _column_number(self.headers, "App Store URL", "Appstore URL")
        if mrr_col is None or url_col is None:
            missing = "Estimated MRR" if mrr_col is None else "Appstore URL"
            raise CRMError(f"The CRM is missing the {missing} column, so the estimate was not saved.")
        try:
            current = self._stored_url(row_number, url_col)
        except Exception as exc:
            raise CRMError(f"Could not re-read row {row_number} before saving MRR: {exc}") from exc
        if canonical_url(current) != canonical_url(expected_url) and current.strip() != (expected_url or "").strip():
            raise CRMError(f"Row {row_number} no longer matches {expected_url}. Estimated MRR was not changed.")
        try:
            _sheet_call(
                lambda: self.worksheet.batch_update(
                    [
                        {
                            "range": f"{column_letter(mrr_col)}{row_number}",
                            "values": [[text]],
                        }
                    ],
                    value_input_option="RAW",
                ),
                "saving estimated MRR",
            )
        except Exception as exc:
            raise CRMError(f"Estimated MRR for row {row_number} could not be saved: {exc}") from exc

    def mark_sent(self, row_number: int, expected_url: str, sent_on: date) -> None:
        status_col = _column_number(self.headers, "Status")
        url_col = _column_number(self.headers, "App Store URL", "Appstore URL")
        if status_col is None or url_col is None:
            missing = "Status" if status_col is None else "Appstore URL"
            raise CRMError(f"The CRM is missing the {missing} column, so the send was not recorded.")
        try:
            current = self._stored_url(row_number, url_col)
        except Exception as exc:
            raise CRMError(f"Could not re-read row {row_number} before updating it: {exc}") from exc
        if canonical_url(current) != canonical_url(expected_url) and current.strip() != (expected_url or "").strip():
            raise CRMError(f"Row {row_number} no longer matches {expected_url}. It was not updated.")
        stamp = sent_on.isoformat()
        updates = [
            {
                "range": f"{column_letter(status_col)}{row_number}",
                "values": [[STATUS_SENT]],
            }
        ]
        for column in _column_numbers(self.headers, "Sent Date", "Last Contacted", "Last contacted"):
            updates.append(
                {
                    "range": f"{column_letter(column)}{row_number}",
                    "values": [[stamp]],
                }
            )
        try:
            _sheet_call(
                lambda: self.worksheet.batch_update(updates, value_input_option="RAW"),
                "recording a sent message",
            )
        except Exception as exc:
            raise CRMError(f"The message was sent, but row {row_number} could not be updated: {exc}") from exc

    def _stored_url(self, row_number: int, url_col: int) -> str:
        """Use the URL from the last read or append. A missing row is read once."""
        number = int(row_number)
        cached = self._urls.get(number)
        if cached is not None:
            return cached
        cell = _sheet_call(lambda: self.worksheet.cell(number, url_col), "reading a CRM row")
        value = cell.value or ""
        self._urls[number] = value
        return value


def _retry_wait(exc: Exception) -> float | None:
    """Seconds to wait after a Sheets quota or transient error. None means do not retry."""
    code = getattr(exc, "code", None)
    text = str(exc).lower()
    retryable = code in {429, 500, 503} or any(
        phrase in text for phrase in ("quota exceeded", "rate limit", "too many requests")
    )
    if not retryable:
        return None
    response = getattr(exc, "response", None)
    headers = getattr(response, "headers", None)
    raw = ""
    if headers is not None:
        try:
            raw = headers.get("Retry-After") or ""
        except Exception:
            raw = ""
    if raw:
        try:
            return max(1.0, min(float(raw), 120.0))
        except (TypeError, ValueError):
            pass
    return float(_QUOTA_WAIT_SECONDS)


def _sheet_call(action, label: str):
    """Run one Sheets call. A per-minute quota error waits out the window and retries."""
    for attempt in range(_QUOTA_ATTEMPTS):
        try:
            return action()
        except Exception as exc:
            wait = _retry_wait(exc)
            if wait is None or attempt + 1 >= _QUOTA_ATTEMPTS:
                raise
            message = f"Google Sheets rate limit during {label}. Waiting {int(wait)}s, then retrying."
            LOGGER.warning(message)
            print(message)
            time.sleep(wait)
    raise RuntimeError(f"Google Sheets call failed during {label}.")


def _row_from_append(result) -> int | None:
    if not isinstance(result, dict):
        return None
    updated = str((result.get("updates") or {}).get("updatedRange") or "")
    match = re.search(r"![A-Z]+(\d+)", updated)
    if not match:
        return None
    return int(match.group(1))


def _row_record(headers: list[str], row: list[str], row_number: int) -> dict | None:
    padded = list(row) + [""] * max(0, len(headers) - len(row))
    data = {header: padded[index].strip() for index, header in enumerate(headers) if header}
    app_name = data.get("App Name") or data.get("Appname") or ""
    url = data.get("App Store URL") or data.get("Appstore URL") or ""
    if not app_name and not url and not data.get("App Store ID"):
        return None
    platform, parsed_id = identity_from_url(url)
    platform_key = {"ios": "ios", "iOS": "ios", "android": "android", "Android": "android"}.get(data.get("Platform", ""))
    return {
        "row_number": row_number,
        "app_name": app_name,
        "developer": (
            data.get("Developer / Seller")
            or data.get("Developer")
            or data.get("Seller")
            or data.get("Contact", "")
        ),
        "email": data.get("Target Email") or data.get("Contact Email", ""),
        "contact_name": data.get("Contact Name") or data.get("Contact", ""),
        "url": url,
        "status": data.get("Status", ""),
        "subject": data.get("Email Subject", ""),
        "body": data.get("Generated Body", ""),
        "sent_date": data.get("Sent Date", ""),
        "app_store_id": data.get("App Store ID", ""),
        "platform_key": platform_key,
        "parsed_platform": platform,
        "parsed_id": parsed_id,
    }


def install_blank_headers(worksheet) -> list[str]:
    """Write and style the header row on a worksheet that has no CRM header."""
    width = len(BLANK_HEADERS)
    column_count = getattr(worksheet, "col_count", width) or width
    if column_count < width and hasattr(worksheet, "add_cols"):
        worksheet.add_cols(width - column_count)
    worksheet.update(values=[BLANK_HEADERS], range_name="A1", value_input_option="RAW")
    apply_crm_layout(worksheet, BLANK_HEADERS, header_row=1)
    LOGGER.info("Created CRM header row with %s columns.", width)
    return list(BLANK_HEADERS)


def _column_number(headers: list[str], *names: str) -> int | None:
    found = _column_numbers(headers, *names)
    return found[0] if found else None


def _column_numbers(headers: list[str], *names: str) -> list[int]:
    wanted = {name.strip().lower() for name in names}
    columns = []
    for index, header in enumerate(headers):
        if str(header).strip().lower() in wanted:
            columns.append(index + 1)
    return columns


def _write_migrated(worksheet, header_row: int, grid: list[list[str]], old_width: int) -> None:
    """Replace the header and every data row. Rows above the header stay untouched."""
    start = int(header_row)
    end = start + len(grid) - 1
    width = max((len(row) for row in grid), default=len(CRM_COLUMNS))
    end_col = column_letter(width)
    worksheet.update(values=grid, range_name=f"A{start}:{end_col}{end}", value_input_option="RAW")
    if old_width <= width:
        return
    blanks = [[""] * (old_width - width) for _ in grid]
    clear_start = column_letter(width + 1)
    clear_end = column_letter(old_width)
    worksheet.update(
        values=blanks,
        range_name=f"{clear_start}{start}:{clear_end}{end}",
        value_input_option="RAW",
    )


def _append_headers(worksheet, header_row: int, headers: list[str], missing: list[str]) -> list[str]:
    start = len(headers) + 1
    end = start + len(missing) - 1
    try:
        if worksheet.col_count < end:
            worksheet.add_cols(end - worksheet.col_count)
        range_name = f"{column_letter(start)}{header_row}:{column_letter(end)}{header_row}"
        worksheet.update(values=[missing], range_name=range_name, value_input_option="RAW")
    except Exception as exc:
        raise CRMError(f"Could not add columns {', '.join(missing)}: {exc}") from exc
    LOGGER.info("Added CRM columns: %s", ", ".join(missing))
    return headers + missing


def _open_worksheet(spreadsheet, name: str):
    try:
        if name:
            return spreadsheet.worksheet(name)
        return spreadsheet.get_worksheet(0)
    except Exception as exc:
        titles = []
        try:
            titles = [item.title for item in spreadsheet.worksheets()]
        except Exception:
            titles = []
        available = f" Available worksheets: {', '.join(titles)}." if titles else ""
        raise CRMError(f"Could not open worksheet {name or '(first sheet)'}: {exc}.{available}") from exc


def _service_account_email(path: Path) -> str:
    if not path.exists():
        return ""
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return ""
    email = data.get("client_email")
    return email if isinstance(email, str) else ""


def _missing_credentials_message(path: Path) -> str:
    return (
        "Google Sheets is not connected, so scraping did not start.\n\n"
        f"The service account file was not found at {path}.\n"
        "Create a service account, enable the Google Sheets API, download the JSON key, "
        f"and save it at {path}. Then share the spreadsheet with the client_email as an Editor.\n"
        "See README.md for the full setup."
    )


def _connect_error(exc: Exception, path: Path, email: str, spreadsheet_id: str) -> str:
    share = f"\nShare the spreadsheet as an Editor with {email}." if email else ""
    return (
        "Google Sheets is not connected, so scraping did not start.\n\n"
        f"Reason: {exc}\n"
        f"Credentials: {path}\n"
        f"Spreadsheet: https://docs.google.com/spreadsheets/d/{spreadsheet_id}/edit"
        f"{share}\n"
        "Confirm that the Google Sheets API is enabled and that the file is the service-account key, "
        "not an OAuth client file."
    )
