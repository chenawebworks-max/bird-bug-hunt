#!/usr/bin/env python3
"""Cut studio backgrounds from bug photos and export game-ready assets."""

from __future__ import annotations

import os
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

SRC = "/opt/cursor/artifacts/assets"
BUG_OUT = "/workspace/web/assets/bugs"
BG_OUT = "/workspace/web/assets/backgrounds"
ICON_OUT = "/workspace/web/assets/icons"


def flood_background_mask(rgb: np.ndarray, tolerance: float) -> np.ndarray:
    h, w, _ = rgb.shape
    visited = np.zeros((h, w), dtype=bool)
    bg = np.zeros((h, w), dtype=bool)
    corners = [
        rgb[0, 0],
        rgb[0, w - 1],
        rgb[h - 1, 0],
        rgb[h - 1, w - 1],
        rgb[0, w // 2],
        rgb[h - 1, w // 2],
        rgb[h // 2, 0],
        rgb[h // 2, w - 1],
    ]
    ref = np.median(np.stack(corners, axis=0), axis=0).astype(np.float32)

    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        q.append((0, x))
        q.append((h - 1, x))
    for y in range(h):
        q.append((y, 0))
        q.append((y, w - 1))

    while q:
        y, x = q.popleft()
        if y < 0 or y >= h or x < 0 or x >= w or visited[y, x]:
            continue
        visited[y, x] = True
        dist = np.linalg.norm(rgb[y, x].astype(np.float32) - ref)
        if dist > tolerance:
            continue
        bg[y, x] = True
        q.append((y - 1, x))
        q.append((y + 1, x))
        q.append((y, x - 1))
        q.append((y, x + 1))
    return bg


def cutout_bug(src_path: str, dest_path: str) -> None:
    im = Image.open(src_path).convert("RGB")
    arr = np.array(im)
    h, w, _ = arr.shape
    corners = np.stack(
        [arr[2, 2], arr[2, w - 3], arr[h - 3, 2], arr[h - 3, w - 3]], axis=0
    )
    brightness = corners.mean()
    tolerance = 38.0 if brightness > 80 else 28.0
    bg = flood_background_mask(arr, tolerance)

    # If flood fill ate too much of the subject, fall back to a tighter tolerance.
    if bg.mean() > 0.92:
        bg = flood_background_mask(arr, max(16.0, tolerance * 0.55))

    alpha = np.where(bg, 0, 255).astype(np.uint8)
    rgba = np.dstack([arr, alpha])
    out = Image.fromarray(rgba, "RGBA")

    # Soften the cut edge so sprites don't look sticker-cut.
    a = out.getchannel("A").filter(ImageFilter.GaussianBlur(radius=1.1))
    out.putalpha(a)

    bbox = out.getbbox()
    if bbox:
        pad = 12
        l, t, r, b = bbox
        l = max(0, l - pad)
        t = max(0, t - pad)
        r = min(out.width, r + pad)
        b = min(out.height, b + pad)
        out = out.crop((l, t, r, b))

    # Keep sprites reasonably sized for mobile GPUs.
    max_side = 512
    scale = min(1.0, max_side / max(out.size))
    if scale < 1.0:
        out = out.resize(
            (max(1, int(out.width * scale)), max(1, int(out.height * scale))),
            Image.Resampling.LANCZOS,
        )
    out.save(dest_path, "PNG", optimize=True)
    print(f"bug {os.path.basename(dest_path)} {out.size} bg={bg.mean():.2f}")


def export_background(src_path: str, dest_path: str) -> None:
    im = Image.open(src_path).convert("RGB")
    im = im.resize((1600, 900), Image.Resampling.LANCZOS)
    im.save(dest_path, "JPEG", quality=86, optimize=True)
    print(f"bg {os.path.basename(dest_path)}")


def export_icon(src_path: str) -> None:
    im = Image.open(src_path).convert("RGBA")
    for size in (48, 72, 96, 144, 192, 512):
        resized = im.resize((size, size), Image.Resampling.LANCZOS)
        resized.save(os.path.join(ICON_OUT, f"icon-{size}.png"), "PNG", optimize=True)
    im.resize((512, 512), Image.Resampling.LANCZOS).save(
        os.path.join(ICON_OUT, "icon.png"), "PNG", optimize=True
    )
    print("icons exported")


def main() -> None:
    os.makedirs(BUG_OUT, exist_ok=True)
    os.makedirs(BG_OUT, exist_ok=True)
    os.makedirs(ICON_OUT, exist_ok=True)

    for name in sorted(os.listdir(SRC)):
        src = os.path.join(SRC, name)
        if name.startswith("bug-") and name.endswith(".jpg"):
            dest = os.path.join(BUG_OUT, name.replace(".jpg", ".png"))
            cutout_bug(src, dest)
        elif name.startswith("bg-") and name.endswith(".jpg"):
            dest = os.path.join(BG_OUT, name.replace("bg-", "").replace(".jpg", ".jpg"))
            export_background(src, dest)

    export_icon(os.path.join(SRC, "app-icon.jpg"))


if __name__ == "__main__":
    main()
