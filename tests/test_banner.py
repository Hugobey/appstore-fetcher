import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from modules import banner


def _text(lines):
    return "\n".join("".join(segment[0] for segment in line) for line in lines)


def _ink(row):
    return sum(cell is not None for cell in row)


class BannerTests(unittest.TestCase):
    def test_lockup_names_mobilegems_and_fits_a_default_terminal(self):
        self.assertLessEqual(len(banner._LOCKUP[0]), banner._FRAME)
        self.assertEqual(len({len(row) for row in banner._LOCKUP}), 1)
        with patch("modules.banner.shutil.get_terminal_size", return_value=os.terminal_size((100, 24))):
            lines = banner._fitted_lines()
        painted = _text(lines)
        self.assertNotIn("APPSCOUT", painted)
        self.assertNotIn("appscout", painted)
        self.assertIn(banner._TAGLINE, painted)
        self.assertLessEqual(max(banner._plain_width(line) for line in lines), banner._FRAME)
        self.assertTrue(any("█" in row or "▀" in row for row in painted.splitlines()))

    def test_gem_follows_the_mark_silhouette(self):
        gem = banner._gem_cells(len(banner._word_cells()))
        middle = len(gem) // 2
        self.assertGreater(_ink(gem[middle]), _ink(gem[0]))
        self.assertGreater(_ink(gem[middle]), _ink(gem[-1]))
        self.assertGreater(_ink(gem[0]), 0)
        self.assertGreater(_ink(gem[-1]), 0)

    def test_narrow_terminal_uses_a_one_line_wordmark(self):
        with patch("modules.banner.shutil.get_terminal_size", return_value=os.terminal_size((40, 24))):
            painted = _text(banner._fitted_lines())
        self.assertIn("MobileGems", painted)
        self.assertIn("◈", painted)
        self.assertNotIn("█", painted)

    def test_very_narrow_terminal_stays_quiet(self):
        with patch("modules.banner.shutil.get_terminal_size", return_value=os.terminal_size((12, 24))):
            self.assertEqual(banner._fitted_lines(), [])
