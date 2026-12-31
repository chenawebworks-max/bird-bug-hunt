#!/usr/bin/env python3
"""Re-cut bug photos with rembg and defringe light studio halos."""

from __future__ import annotations

import os

import numpy as np
from PIL import Image, ImageFilter
from rembg import remove

SRC = "/opt/cursor/artifacts/assets"
BUG_OUT = "/workspace/web/assets/bugs"


def defringe(im: Image.Image) -> Image.Image:
    arr = np.array(im).astype(np.float32)
    rgb = arr[:, :, :3]
    alpha = arr[:, :, 3] / 255.0

    # Knock out leftover near-white fringe that is only weakly opaque.
    brightness = rgb.mean(axis=2)
    fringe = (brightness > 210) & (alpha < 0.92)
    alpha = np.where(fringe, alpha * 0.15, alpha)

    # Un-premultiply light contamination on semi-transparent edge pixels.
    edge = (alpha > 0.05) & (alpha < 0.95)
    for c in range(3):
        channel = rgb[:, :, c]
        cleaned = np.clip((channel - (1.0 - alpha) * 255.0) / np.maximum(alpha, 1e-3), 0, 255)
        rgb[:, :, c] = np.where(edge, cleaned, channel)

    arr[:, :, :3] = rgb
    arr[:, :, 3] = np.clip(alpha * 255.0, 0, 255)
    out = Image.fromarray(arr.astype(np.uint8), "RGBA")
    a = out.getchannel("A").filter(ImageFilter.MinFilter(3))
    a = a.filter(ImageFilter.GaussianBlur(radius=0.6))
    out.putalpha(a)
    return out


def crop_and_limit(im: Image.Image) -> Image.Image:
    bbox = im.getbbox()
    if bbox:
        pad = 10
        l, t, r, b = bbox
        l = max(0, l - pad)
        t = max(0, t - pad)
        r = min(im.width, r + pad)
        b = min(im.height, b + pad)
        im = im.crop((l, t, r, b))
    max_side = 512
    scale = min(1.0, max_side / max(im.size))
    if scale < 1.0:
        im = im.resize(
            (max(1, int(im.width * scale)), max(1, int(im.height * scale))),
            Image.Resampling.LANCZOS,
        )
    return im


def main() -> None:
    os.makedirs(BUG_OUT, exist_ok=True)
    for name in sorted(os.listdir(SRC)):
        if not (name.startswith("bug-") and name.endswith(".jpg")):
            continue
        src = os.path.join(SRC, name)
        raw = Image.open(src).convert("RGBA")
        cut = remove(raw)
        cut = defringe(cut)
        cut = crop_and_limit(cut)
        dest = os.path.join(BUG_OUT, name.replace(".jpg", ".png"))
        cut.save(dest, "PNG", optimize=True)
        print(f"{name} -> {cut.size}")


if __name__ == "__main__":
    main()
