"""Conservative fallback proposals for page-level OCR character boxes."""
from __future__ import annotations

from typing import Iterable


def _iou(a: list[int], b: list[int]) -> float:
    x1, y1 = max(a[0], b[0]), max(a[1], b[1])
    x2, y2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0, x2 - x1) * max(0, y2 - y1)
    area_a = max(0, a[2] - a[0]) * max(0, a[3] - a[1])
    area_b = max(0, b[2] - b[0]) * max(0, b[3] - b[1])
    union = area_a + area_b - inter
    return inter / union if union else 0.0


def _nms(boxes: Iterable[list[int]], threshold: float = 0.42) -> list[list[int]]:
    kept: list[list[int]] = []
    for box in boxes:
        if not any(_iou(box, previous) >= threshold for previous in kept):
            kept.append(box)
    return kept


def expand_detector_anchors(
    rows: Iterable[Iterable[float]], image_shape: tuple[int, ...],
    min_side: int = 48, max_side: int = 88,
) -> list[list[int]]:
    """Turn low-confidence tiny detector hits into character-sized OCR crops."""
    height, width = image_shape[:2]
    proposals: list[tuple[float, list[int]]] = []
    for row in rows:
        values = list(row)
        if len(values) < 4:
            continue
        x1, y1, x2, y2 = (float(v) for v in values[:4])
        score = float(values[4]) if len(values) > 4 else 0.0
        if x2 <= x1 or y2 <= y1:
            continue
        side = int(max(min_side, min(max_side, round(max(x2 - x1, y2 - y1) * 2.5))))
        cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
        bx1, by1 = max(0, round(cx - side / 2)), max(0, round(cy - side / 2))
        bx2, by2 = min(width, bx1 + side), min(height, by1 + side)
        bx1, by1 = max(0, bx2 - side), max(0, by2 - side)
        if bx2 - bx1 >= min_side * 0.65 and by2 - by1 >= min_side * 0.65:
            proposals.append((score, [bx1, by1, bx2, by2]))
    proposals.sort(key=lambda item: item[0], reverse=True)
    return _nms((box for _score, box in proposals))


def generate_component_boxes(
    rgb_image, min_side: int = 42, max_side: int = 88,
) -> list[list[int]]:
    """Generate character-sized crops from ink components when OCR detection is empty."""
    import cv2
    import numpy as np

    gray = cv2.cvtColor(np.asarray(rgb_image), cv2.COLOR_RGB2GRAY)
    height, width = gray.shape
    paper_hint = (gray > 35).astype(np.uint8) * 255
    paper_hint = cv2.morphologyEx(
        paper_hint, cv2.MORPH_CLOSE,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)), iterations=2,
    )
    contours, _ = cv2.findContours(paper_hint, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return []
    hull = np.zeros_like(gray)
    largest = max(contours, key=cv2.contourArea)
    if cv2.contourArea(largest) < max(1000, 0.02 * width * height):
        return []
    cv2.fillConvexPoly(hull, cv2.convexHull(largest), 255)
    block = max(25, min(51, (min(height, width) // 18) | 1))
    ink = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV,
        block, 9,
    )
    ink = cv2.bitwise_and(ink, hull)
    ink = cv2.morphologyEx(ink, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    ink = cv2.dilate(ink, np.ones((3, 3), np.uint8), iterations=1)
    count, _labels, stats, _centroids = cv2.connectedComponentsWithStats(ink, 8)
    proposals: list[list[int]] = []
    for x, y, w, h, area in stats[1:count]:
        if area < 22 or w < 4 or h < 4 or max(w, h) > max_side * 1.5:
            continue
        aspect = w / max(h, 1)
        if aspect < 0.12 or aspect > 6.0:
            continue
        side = int(max(min_side, min(max_side, round(max(w, h) * 1.45))))
        cx, cy = x + w / 2, y + h / 2
        bx1, by1 = max(0, round(cx - side / 2)), max(0, round(cy - side / 2))
        bx2, by2 = min(width, bx1 + side), min(height, by1 + side)
        bx1, by1 = max(0, bx2 - side), max(0, by2 - side)
        proposals.append([bx1, by1, bx2, by2])
    proposals.sort(key=lambda b: (b[1], b[0]))
    return _nms(proposals, threshold=0.48)
