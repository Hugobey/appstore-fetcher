"""Startup wordmark. One instant paint, then the caller continues.

The diamond is the header mark from web/src/components/Mark.tsx: an ice crown,
a paper spine, and a dark pavilion. The letters are the same metal, lit from
the upper left and extruded one cell down-right.
"""

from __future__ import annotations

import shutil
import sys

_TAGLINE = "Find the next growing apps."
_WORD = "MobileGems"
_FRAME = 80

# Mark.tsx geometry, in its 32 viewBox. The girdle is y=13.4.
_OUTER = ((16.0, 2.8), (28.2, 13.4), (16.0, 29.2), (3.8, 13.4))
_KITE = ((16.0, 2.8), (20.6, 13.4), (16.0, 29.2), (11.4, 13.4))
_BBOX = (3.8, 28.2, 2.8, 29.2)  # x0, x1, y0, y1
_GIRDLE_Y = 13.4

_BG = (7, 8, 9)
_WHITE = (255, 255, 255)
_PAPER = (236, 234, 230)
_ICE = (155, 184, 201)
_DEEP = (28, 33, 38)
_MIST = (163, 158, 150)
_RULE = (109, 122, 130)
_SHADOW = (58, 72, 82)

# Six rows. Lowercase keeps row 0 clear so the x-height is the lower five.
_GLYPHS: dict[str, tuple[str, ...]] = {
    "M": (
        "█    █",
        "██  ██",
        "█ ██ █",
        "█    █",
        "█    █",
        "█    █",
    ),
    "o": (
        "      ",
        " ████ ",
        "█    █",
        "█    █",
        "█    █",
        " ████ ",
    ),
    "b": (
        "█     ",
        "█     ",
        "██████",
        "█    █",
        "█    █",
        "██████",
    ),
    "i": (
        " █ ",
        "   ",
        " █ ",
        " █ ",
        " █ ",
        " █ ",
    ),
    "l": (
        " █ ",
        " █ ",
        " █ ",
        " █ ",
        " █ ",
        " ██",
    ),
    "e": (
        "      ",
        " ████ ",
        "█    █",
        "██████",
        "█     ",
        " ████ ",
    ),
    "G": (
        " █████",
        "█    █",
        "█     ",
        "█ ████",
        "█    █",
        " █████",
    ),
    "m": (
        "      ",
        "█ █ █ ",
        "█████ ",
        "█ █ █ ",
        "█ █ █ ",
        "█ █ █ ",
    ),
    "s": (
        "      ",
        " ████ ",
        "█     ",
        " ████ ",
        "     █",
        " █████",
    ),
}

# A cell is (character, foreground, background). Background is None for a
# full block. Half blocks carry the gem's two facets in one terminal row.
_Cell = tuple[str, tuple[int, int, int], tuple[int, int, int] | None]
_Segment = tuple[str, tuple[int, int, int] | None, tuple[int, int, int] | None]
_shown = False


def _mix(a: tuple[int, int, int], b: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    t = max(0.0, min(1.0, t))
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))  # type: ignore[return-value]


def _inside(x: float, y: float, poly: tuple[tuple[float, float], ...]) -> bool:
    inside = False
    xj, yj = poly[-1]
    for xi, yi in poly:
        if (yi > y) != (yj > y):
            cross = (xj - xi) * (y - yi) / ((yj - yi) or 1e-9) + xi
            if x < cross:
                inside = not inside
        xj, yj = xi, yi
    return inside


def _glyphs_fit() -> None:
    for letter in _WORD:
        rows = _GLYPHS[letter]
        width = len(rows[0])
        if len(rows) != 6 or any(len(row) != width for row in rows):
            raise RuntimeError(f"banner glyph {letter} is not a 6-row rectangle")


def _extrude(rows: tuple[str, ...]) -> list[list[_Cell | None]]:
    """Bevel a glyph and drop a one-cell shadow down-right."""
    solid = [[char != " " for char in row] for row in rows]
    height, width = len(rows), len(rows[0])
    canvas: list[list[_Cell | None]] = [[None for _ in range(width + 1)] for _ in range(height + 1)]
    for row in range(height):
        for col in range(width):
            if solid[row][col]:
                canvas[row + 1][col + 1] = ("█", _SHADOW, None)
    for row in range(height):
        depth = row / (height - 1)
        body = _mix(_PAPER, _ICE, 0.08 + depth * 0.78)
        for col in range(width):
            if not solid[row][col]:
                continue
            up = row > 0 and solid[row - 1][col]
            left = col > 0 and solid[row][col - 1]
            down = row + 1 < height and solid[row + 1][col]
            right = col + 1 < width and solid[row][col + 1]
            # Stack the light. A one-pixel stem is also a right edge, and that
            # shade must not wipe the lit cap.
            if not up:
                color = _mix(_WHITE, body, 0.1)
            elif not left:
                color = _mix(_WHITE, body, 0.32)
            else:
                color = body
            if not right:
                color = _mix(color, _DEEP, 0.18 if not up else 0.58)
            if not down and up:
                color = _mix(color, _DEEP, 0.42)
            canvas[row][col] = ("█", color, None)
    return canvas


def _word_cells() -> list[list[_Cell | None]]:
    pieces = [_extrude(_GLYPHS[letter]) for letter in _WORD]
    height = len(pieces[0])
    width = sum(len(piece[0]) for piece in pieces)
    canvas: list[list[_Cell | None]] = [[None for _ in range(width)] for _ in range(height)]
    x = 0
    for piece in pieces:
        for row in range(height):
            for col, cell in enumerate(piece[row]):
                if cell is not None:
                    canvas[row][x + col] = cell
        x += len(piece[0])
    return canvas


def _gem_color(x: float, y: float) -> tuple[int, int, int] | None:
    if not _inside(x, y, _OUTER):
        return None
    x0, x1, y0, y1 = _BBOX
    across = (x - x0) / (x1 - x0)
    down = (y - y0) / (y1 - y0)
    on_edge = any(
        not _inside(x + dx, y + dy, _OUTER)
        for dx, dy in ((0.9, 0.0), (-0.9, 0.0), (0.0, 0.9), (0.0, -0.9))
    )
    if _inside(x, y, _KITE):
        return _mix(_WHITE, _PAPER, 0.05 + 0.7 * down)
    if abs(y - _GIRDLE_Y) < 0.55:
        return _PAPER
    if on_edge:
        if across < 0.5:
            return _WHITE
        return _mix(_PAPER, _DEEP, 0.25 + 0.4 * down)
    if y <= _GIRDLE_Y:
        light = (1 - across) * 0.6 + (1 - down / 0.42) * 0.4
        return _mix(_ICE, _WHITE, max(0.0, min(1.0, 0.05 + 0.75 * light)))
    # Open pavilion of the icon, just dark enough to hold the silhouette.
    if across < 0.46:
        return _mix(_BG, _ICE, 0.28)
    return _mix(_BG, _ICE, 0.12)


def _gem_cells(rows: int) -> list[list[_Cell | None]]:
    """Raster the mark into half-blocks. A terminal cell is about twice as tall as it is wide."""
    half_rows = rows * 2
    # Mark aspect is about 1.08. Half-rows are square, so the column count follows that.
    cols = round(half_rows / 1.08)
    x0, x1, y0, y1 = _BBOX
    grid: list[list[tuple[int, int, int] | None]] = []
    for row in range(half_rows):
        line: list[tuple[int, int, int] | None] = []
        for col in range(cols):
            x = x0 + (col + 0.5) / cols * (x1 - x0)
            y = y0 + (row + 0.5) / half_rows * (y1 - y0)
            line.append(_gem_color(x, y))
        grid.append(line)
    cells: list[list[_Cell | None]] = []
    for row in range(0, half_rows, 2):
        line = []
        for col in range(cols):
            top, bottom = grid[row][col], grid[row + 1][col]
            if top is None and bottom is None:
                line.append(None)
            elif top is not None and bottom is not None and top != bottom:
                line.append(("▀", top, bottom))
            elif top is not None and bottom is not None:
                line.append(("█", top, None))
            elif top is not None:
                line.append(("▀", top, None))
            else:
                line.append(("▄", bottom, None))
        cells.append(line)
    keep = [col for col in range(cols) if any(cells[row][col] is not None for row in range(rows))]
    return [[line[col] for col in keep] for line in cells]


def _lockup() -> list[list[_Cell | None]]:
    word = _word_cells()
    gem = _gem_cells(len(word))
    gap = 2
    width = len(gem[0]) + gap + len(word[0])
    canvas: list[list[_Cell | None]] = [[None for _ in range(width)] for _ in range(len(word))]
    for row in range(len(word)):
        for col, cell in enumerate(gem[row]):
            canvas[row][col] = cell
        for col, cell in enumerate(word[row]):
            if cell is not None:
                canvas[row][len(gem[0]) + gap + col] = cell
    return canvas


def _runs(cells: list[_Cell | None]) -> list[_Segment]:
    runs: list[_Segment] = []
    for cell in cells:
        char, fg, bg = (" ", None, None) if cell is None else cell
        if runs and runs[-1][0] and runs[-1][1:] == (fg, bg) and runs[-1][0][-1] == char:
            text, _, _ = runs[-1]
            runs[-1] = (text + char, fg, bg)
        else:
            runs.append((char, fg, bg))
    return runs


def _plain_width(segments: list[_Segment]) -> int:
    return sum(len(text) for text, _fg, _bg in segments)


def _center(segments: list[_Segment], width: int) -> list[_Segment]:
    gap = max(0, (width - _plain_width(segments)) // 2)
    if not gap:
        return segments
    return [(" " * gap, None, None), *segments]


def _colored(text: str, color: tuple[int, int, int]) -> list[_Segment]:
    return [(text, color, None)]


def _fitted_lines() -> list[list[_Segment]]:
    """Center inside 80 columns. A narrow terminal gets a one-line wordmark instead."""
    columns = shutil.get_terminal_size(fallback=(_FRAME, 24)).columns
    frame = min(columns, _FRAME)
    lockup = _lockup()
    art = [_runs(row) for row in lockup]
    art_width = _plain_width(art[0])
    if frame < art_width:
        if frame < len(_TAGLINE):
            return []
        rule = "─" * len(_TAGLINE)
        return [
            [("◈ ", _ICE, None), (_WORD, _PAPER, None)],
            [(_TAGLINE, _MIST, None)],
            [(rule, _RULE, None)],
            [("", None, None)],
        ]
    pad_width = min(frame, _FRAME)
    rule = "─" * art_width
    lines = [_center(_colored(rule, _RULE), pad_width)]
    lines.extend(_center(row, pad_width) for row in art)
    lines.append(_center(_colored(_TAGLINE, _MIST), pad_width))
    lines.append(_center(_colored(rule, _RULE), pad_width))
    lines.append([("", None, None)])
    return lines


def _rich_style(fg: tuple[int, int, int] | None, bg: tuple[int, int, int] | None) -> str:
    if fg is None:
        return ""
    style = "#{:02x}{:02x}{:02x}".format(*fg)
    if bg is not None:
        style += " on #{:02x}{:02x}{:02x}".format(*bg)
    return style


def _ansi_style(fg: tuple[int, int, int] | None, bg: tuple[int, int, int] | None) -> str:
    if fg is None:
        return ""
    parts = [f"38;2;{fg[0]};{fg[1]};{fg[2]}"]
    if bg is not None:
        parts.append(f"48;2;{bg[0]};{bg[1]};{bg[2]}")
    return "\033[" + ";".join(parts) + "m"


def _print_rich(lines: list[list[_Segment]]) -> bool:
    try:
        from rich.console import Console
        from rich.text import Text
    except ImportError:
        return False
    width = max(shutil.get_terminal_size(fallback=(_FRAME, 24)).columns, _FRAME)
    console = Console(highlight=False, force_terminal=True, width=width, soft_wrap=False)
    for segments in lines:
        text = Text()
        for value, fg, bg in segments:
            text.append(value, style=_rich_style(fg, bg))
        console.print(text, overflow="crop", no_wrap=True)
    return True


def _print_ansi(lines: list[list[_Segment]]) -> None:
    reset = "\033[0m"
    for segments in lines:
        parts = []
        for value, fg, bg in segments:
            code = _ansi_style(fg, bg)
            parts.append(f"{code}{value}{reset}" if code else value)
        sys.stdout.write("".join(parts) + "\n")
    sys.stdout.flush()


def show_banner() -> None:
    """Paint the home wordmark. Skips pipes, tests, and a second call in this process."""
    global _shown
    if _shown or not _should_show():
        return
    _shown = True
    lines = _fitted_lines()
    if not lines:
        return
    try:
        painted = _print_rich(lines)
    except Exception:
        painted = False
    if not painted:
        _print_ansi(lines)


def _should_show() -> bool:
    if not sys.stdout.isatty():
        return False
    command = " ".join(sys.argv)
    return "unittest" not in command


_glyphs_fit()
_LOCKUP = _lockup()
if len(_LOCKUP[0]) > _FRAME:
    raise RuntimeError(f"banner is {len(_LOCKUP[0])} columns, wider than {_FRAME}")
