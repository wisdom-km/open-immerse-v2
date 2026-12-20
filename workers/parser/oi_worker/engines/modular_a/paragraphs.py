"""Merge ordered same-column lines into paragraphs. Pure rules for oi-rules/1."""

from __future__ import annotations

import re
from typing import NotRequired, TypedDict

# Temporary thresholds. Pending M3 calibration; bump to oi-rules/2 if output changes.
PARAGRAPH_GAP_RATIO = 0.8
INDENT_MIN_RATIO = 1.0
SHORT_LINE_RATIO = 0.8
SOFT_HYPHEN_MIN_PREFIX = 2

_SENTENCE_END = re.compile(r"""[.!?。！？]["'”’)\]}]*$""")
_LATIN_LOWER_START = re.compile(r"^[a-z]")
_LATIN_OR_DIGIT_START = re.compile(r"^[A-Za-z0-9]")
_LATIN_LETTER = re.compile(r"^[A-Za-z]$")
_LATIN_OR_DIGIT = re.compile(r"^[A-Za-z0-9]$")
_SPACE = re.compile(r"\s")


class ParagraphLine(TypedDict):
    text: str
    x: float
    y: float
    width: float
    height: float
    page: NotRequired[int]
    column: NotRequired[int]


class SegmentParagraphsInput(TypedDict):
    columnWidth: float
    lines: list[ParagraphLine]
    columnLeft: NotRequired[float]


class Paragraph(TypedDict):
    text: str
    lineIndexes: list[int]


class SegmentParagraphsResult(TypedDict):
    paragraphs: list[Paragraph]


def segment_paragraphs(payload: SegmentParagraphsInput) -> SegmentParagraphsResult:
    lines = payload["lines"]
    if not lines:
        return {"paragraphs": []}
    median_height = _median([line["height"] for line in lines])
    left = _column_left(payload)
    paragraphs: list[Paragraph] = []
    start = 0
    for index in range(1, len(lines)):
        previous = lines[index - 1]
        current = lines[index]
        if _starts_new_paragraph(
            previous,
            current,
            payload["columnWidth"],
            left,
            median_height,
        ):
            paragraphs.append(_build_paragraph(lines, start, index))
            start = index
    paragraphs.append(_build_paragraph(lines, start, len(lines)))
    return {"paragraphs": paragraphs}


def _starts_new_paragraph(
    previous: ParagraphLine,
    current: ParagraphLine,
    column_width: float,
    column_left: float,
    median_height: float,
) -> bool:
    if not _same_flow(previous, current):
        return True
    if _is_large_gap(previous, current, median_height):
        return True
    if _is_first_line_indent(previous, current, column_left, median_height):
        return True
    return _is_short_sentence_end(previous, column_width)


def _same_flow(previous: ParagraphLine, current: ParagraphLine) -> bool:
    previous_page = previous.get("page")
    current_page = current.get("page")
    if previous_page is not None and current_page is not None and previous_page != current_page:
        return False
    previous_column = previous.get("column")
    current_column = current.get("column")
    if (
        previous_column is not None
        and current_column is not None
        and previous_column != current_column
    ):
        return False
    return True


def _is_large_gap(
    previous: ParagraphLine,
    current: ParagraphLine,
    median_height: float,
) -> bool:
    if median_height <= 0:
        return False
    gap = current["y"] - (previous["y"] + previous["height"])
    return gap > PARAGRAPH_GAP_RATIO * median_height


def _is_first_line_indent(
    previous: ParagraphLine,
    current: ParagraphLine,
    column_left: float,
    median_height: float,
) -> bool:
    if median_height <= 0:
        return False
    indent = current["x"] - column_left
    return indent >= INDENT_MIN_RATIO * median_height and current["x"] > previous["x"]


def _is_short_sentence_end(previous: ParagraphLine, column_width: float) -> bool:
    if column_width <= 0:
        return False
    if previous["width"] / column_width >= SHORT_LINE_RATIO:
        return False
    return _SENTENCE_END.search(previous["text"].strip()) is not None


def _build_paragraph(lines: list[ParagraphLine], start: int, end: int) -> Paragraph:
    slice_lines = lines[start:end]
    return {
        "text": _join_paragraph_lines([line["text"] for line in slice_lines]),
        "lineIndexes": list(range(start, end)),
    }


def _join_paragraph_lines(texts: list[str]) -> str:
    if not texts:
        return ""
    out = texts[0].strip()
    for text in texts[1:]:
        out = _join_two_lines(out, text.strip())
    return out


def _join_two_lines(left: str, right: str) -> str:
    if not right:
        return left
    if not left:
        return right
    if _is_soft_hyphen_break(left, right):
        return f"{left[:-1]}{right}"
    if _is_kept_hyphen_break(left, right):
        return f"{left}{right}"
    return f"{left} {right}"


def _is_soft_hyphen_break(left: str, right: str) -> bool:
    if not _ends_with_line_hyphen(left) or _hyphen_preceded_by_space(left):
        return False
    if _LATIN_LETTER.match(_char_before_hyphen(left)) is None:
        return False
    if _latin_letter_run_before_hyphen(left) < SOFT_HYPHEN_MIN_PREFIX:
        return False
    return _LATIN_LOWER_START.match(right) is not None


def _is_kept_hyphen_break(left: str, right: str) -> bool:
    if not _ends_with_line_hyphen(left) or _hyphen_preceded_by_space(left):
        return False
    if _LATIN_OR_DIGIT.match(_char_before_hyphen(left)) is None:
        return False
    if _LATIN_OR_DIGIT_START.match(right) is None:
        return False
    return not _is_soft_hyphen_break(left, right)


def _ends_with_line_hyphen(text: str) -> bool:
    return text.endswith("-") or text.endswith("\u2010")


def _hyphen_preceded_by_space(text: str) -> bool:
    if len(text) < 2:
        return True
    return _SPACE.match(text[-2]) is not None


def _char_before_hyphen(text: str) -> str:
    if len(text) < 2:
        return ""
    return text[-2]


def _latin_letter_run_before_hyphen(text: str) -> int:
    count = 0
    for index in range(len(text) - 2, -1, -1):
        if _LATIN_LETTER.match(text[index]) is None:
            break
        count += 1
    return count


def _column_left(payload: SegmentParagraphsInput) -> float:
    if "columnLeft" in payload:
        return payload["columnLeft"]
    lines = payload["lines"]
    if not lines:
        return 0.0
    return min(line["x"] for line in lines)


def _median(values: list[float]) -> float:
    ordered = sorted(values)
    count = len(ordered)
    if count == 0:
        return 0.0
    mid = count // 2
    if count % 2 == 1:
        return ordered[mid]
    return (ordered[mid - 1] + ordered[mid]) / 2
