#!/usr/bin/env python3
"""Validate cover assets and the shared journal page layout; no dependencies."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import struct
import sys

ROOT = Path(__file__).resolve().parents[1]

class JournalParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stylesheets = []
        self.covers = []
        self.inline_styles = 0

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == "link" and "stylesheet" in attrs.get("rel", "").split():
            self.stylesheets.append(attrs.get("href"))
        elif tag == "img" and "cover" in attrs.get("class", "").split():
            self.covers.append(attrs)
        elif tag == "style" or "style" in attrs:
            self.inline_styles += 1

def webp_dimensions(path):
    data = path.read_bytes()
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise ValueError("Not a WebP asset")
    offset = 12
    while offset + 8 <= len(data):
        fourcc = data[offset:offset+4]
        length = struct.unpack_from("<I", data, offset+4)[0]
        chunk = data[offset+8:offset+8+length]
        if len(chunk) != length:
            break
        if fourcc == b"VP8X" and len(chunk) >= 10:
            return (1 + int.from_bytes(chunk[4:7], "little"),
                    1 + int.from_bytes(chunk[7:10], "little"))
        if fourcc == b"VP8 " and len(chunk) >= 10 and chunk[3:6] == b"\x9d\x01\x2a":
            return tuple(x & 0x3fff for x in struct.unpack_from("<HH", chunk, 6))
        if fourcc == b"VP8L" and len(chunk) >= 5 and chunk[0] == 0x2f:
            packed = int.from_bytes(chunk[1:5], "little")
            return 1 + (packed & 0x3fff), 1 + ((packed >> 14) & 0x3fff)
        offset += 8 + length + (length & 1)
    raise ValueError("Unable to read WebP dimensions")

def main():
    errors = []
    pages = []
    for path in sorted(ROOT.glob("*.html")):
        html = path.read_text(encoding="utf-8")
        if "Included caregiver journal" not in html:
            continue
        pages.append(path)
        parser = JournalParser()
        parser.feed(html)
        if parser.stylesheets != ["/journal-pages.css"] or parser.inline_styles:
            errors.append(f"{path.name}: use only the shared journal stylesheet")
        if len(parser.covers) != 1:
            errors.append(f"{path.name}: expected exactly one cover")
            continue
        cover = parser.covers[0]
        if (cover.get("width"), cover.get("height")) != ("240", "240"):
            errors.append(f"{path.name}: cover HTML dimensions must be 240 × 240")
        source = urlsplit(cover.get("src", ""))
        if source.scheme or source.netloc or not source.path.startswith("/"):
            errors.append(f"{path.name}: cover must be a local root-relative WebP")
            continue
        try:
            asset = ROOT / source.path.lstrip("/")
            if asset.suffix.lower() != ".webp" or webp_dimensions(asset) != (640, 640):
                errors.append(f"{path.name}: cover source must be 640 × 640 WebP")
        except (OSError, ValueError, struct.error) as exc:
            errors.append(f"{path.name}: {exc}")
    if not pages:
        errors.append("No journal pages found")
    if not (ROOT / "journal-pages.css").is_file():
        errors.append("Missing shared journal-pages.css")
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print(f"PASS: {len(pages)} journal pages share the layout and 640 × 640 covers.")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
