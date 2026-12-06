"""Standalone email checker. Safe to run without the MobileGems search."""

from email_checker.verify import EmailCheck, check_address

__all__ = ["EmailCheck", "check_address"]
