#!/usr/bin/env python3
"""Create web-sized WebP copies of site images and rewrite page references."""

from __future__ import annotations

import json
import re
from pathlib import Path

from PIL import Image

WEB_ROOT = Path(__file__).resolve().parents[1]
ASSETS = WEB_ROOT / "assets"
IMAGE_SUFFIXES = {".png", ".jpg", ".jpeg", ".PNG", ".JPG", ".JPEG"}
API_KEEP = {
    ASSETS / "rejoin" / "panorama_reference.png",
    ASSETS / "replay" / "input.png",
    ASSETS / "replay" / "result.png",
}
TEXT_GLOBS = ("*.html", "*.css", "*.js", "*.json")
DISPLAY_MAX_SIDE = 1920
DISPLAY_QUALITY = 80
THUMB_MAX_SIDE = 480
THUMB_QUALITY = 72


def open_normalized(path: Path) -> Image.Image:
    image = Image.open(path)
    if image.mode in {"RGBA", "LA"} or (
        image.mode == "P" and "transparency" in image.info
    ):
        return image.convert("RGBA")
    return image.convert("RGB")


def save_webp(source: Path, destination: Path, max_side: int, quality: int) -> int:
    with open_normalized(source) as image:
        image.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        destination.parent.mkdir(parents=True, exist_ok=True)
        image.save(destination, "WEBP", quality=quality, method=6)
    return destination.stat().st_size


def iter_source_images() -> list[Path]:
    files: list[Path] = []
    for path in ASSETS.rglob("*"):
        if path.is_file() and path.suffix in IMAGE_SUFFIXES:
            files.append(path)
    return sorted(files)


def webp_path(source: Path) -> Path:
    return source.with_suffix(".webp")


def thumb_path(source: Path) -> Path:
    return source.with_name(f"{source.stem}.thumb.webp")


def compress_images() -> dict[str, str]:
    mapping: dict[str, str] = {}
    sources = iter_source_images()
    before = 0
    after = 0
    for index, source in enumerate(sources, start=1):
        before += source.stat().st_size
        destination = webp_path(source)
        after += save_webp(source, destination, DISPLAY_MAX_SIDE, DISPLAY_QUALITY)
        mapping[source.relative_to(WEB_ROOT).as_posix()] = destination.relative_to(
            WEB_ROOT
        ).as_posix()
        if "sciencedb/" in source.relative_to(ASSETS).as_posix():
            thumb = thumb_path(source)
            after += save_webp(source, thumb, THUMB_MAX_SIDE, THUMB_QUALITY)
        if index % 50 == 0 or index == len(sources):
            print(f"compressed {index}/{len(sources)}")
    print(f"source_mb {before / 1024 / 1024:.1f}")
    print(f"webp_mb {after / 1024 / 1024:.1f}")
    return mapping


def rewrite_text_references(mapping: dict[str, str]) -> None:
    replacements = sorted(mapping.items(), key=lambda item: len(item[0]), reverse=True)
    for pattern in TEXT_GLOBS:
        for path in WEB_ROOT.rglob(pattern):
            if "docs/legacy-static" in path.as_posix():
                continue
            original = path.read_text(encoding="utf-8")
            updated = original
            for old, new in replacements:
                updated = updated.replace(old, new)
                updated = updated.replace("../" + old, "../" + new)
            if updated != original:
                path.write_text(updated, encoding="utf-8")
                print(f"updated {path.relative_to(WEB_ROOT)}")


def update_gallery_index() -> None:
    index_path = ASSETS / "sciencedb-index.json"
    payload = json.loads(index_path.read_text(encoding="utf-8"))
    items = []
    for item in payload.get("items", []):
        source = item["src"]
        source_path = Path(source)
        webp_src = source_path.with_suffix(".webp").as_posix()
        thumb_src = source_path.with_name(f"{source_path.stem}.thumb.webp").as_posix()
        items.append({**item, "src": webp_src, "thumb": thumb_src})
    updated = {"count": payload.get("count", len(items)), "items": items}
    index_path.write_text(
        json.dumps(updated, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print("updated assets/sciencedb-index.json")


def remove_replaced_originals(mapping: dict[str, str]) -> None:
    removed = 0
    for relative in mapping:
        source = WEB_ROOT / relative
        if source in API_KEEP:
            continue
        if source.exists():
            source.unlink()
            removed += 1
    print(f"removed_originals {removed}")


def add_history_lazy_loading() -> None:
    history = WEB_ROOT / "history" / "index.html"
    text = history.read_text(encoding="utf-8")
    text = text.replace(
        '<figure class="history-backdrop"><img src="',
        '<figure class="history-backdrop"><img loading="lazy" src="',
    )
    text = text.replace(
        '<figure class="history-backdrop"><img loading="lazy" src="../assets/history-generated/01-',
        '<figure class="history-backdrop"><img src="../assets/history-generated/01-',
        1,
    )
    history.write_text(text, encoding="utf-8")
    print("updated history lazy loading")


def main() -> None:
    mapping = compress_images()
    rewrite_text_references(mapping)
    update_gallery_index()
    add_history_lazy_loading()
    remove_replaced_originals(mapping)


if __name__ == "__main__":
    main()
