import os
import sys
from collections import deque
import cv2
import numpy as np
from PIL import Image, ImageDraw

BRAIN_DIR = r"C:\Users\germa\.gemini\antigravity\brain\8b3323b9-371a-4446-a9e1-a362df1f997c"
OUT_DIR = r"d:\bebe\public\illustrations"
GIRL_DIR = os.path.join(OUT_DIR, "girl")
BOY_SHEET = os.path.join(BRAIN_DIR, "scratch", "gift-illustrations-verify-boy.png")
GIRL_SHEET = os.path.join(BRAIN_DIR, "scratch", "gift-illustrations-verify-girl.png")

ITEMS: list[tuple[str, str, bool]] = [
    ("gift-highchair.png", "baby_high_chair_1797550402073.jpg", True),
    ("gift-wipes.png", "baby_wet_wipes_pack_1797550402947.jpg", False),
    ("gift-diapers.png", "diaper_stack_watercolor_1797550402483.jpg", False),
    ("gift-baby-monitor.png", "baby_video_monitor_watercolor_1797550404420.jpg", False),
    ("gift-breast-pump.png", "electric_double_breast_pump_watercolor_clean_1797550417652.jpg", True),
    ("gift-sterilizer.png", "baby_bottle_sterilizer_watercolor_empty_1797550421840.jpg", False),
    ("gift-skincare.png", "baby_skincare_trio_1797550428061.jpg", False),
    ("gift-milk-bags.png", "breastmilk_storage_pouches_1797550430263.jpg", False),
    ("gift-clothes-12m.png", "toddler_outfit_watercolor_1797550431826.jpg", False),
    ("gift-clothes-3m.png", "baby_outfit_sleeper_onesie_1797550434212.jpg", True),
    ("gift-nursing-pillow.png", "nursing_pillow_watercolor_1797550444678.jpg", True),
    ("gift-thermos-set.png", "baby_thermos_and_powder_dispenser_1797550445880.jpg", False),
]


def flood_border_background(rgb: np.ndarray, min_lum: int, max_chroma: int) -> np.ndarray:
    h, w, _ = rgb.shape
    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)

    c_min = np.minimum(np.minimum(r, g), b)
    c_max = np.maximum(np.maximum(r, g), b)
    candidate = (c_min >= min_lum) & ((c_max - c_min) <= max_chroma)

    bg = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        if candidate[0, x] and not bg[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if candidate[h - 1, x] and not bg[h - 1, x]:
            bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if candidate[y, 0] and not bg[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if candidate[y, w - 1] and not bg[y, w - 1]:
            bg[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and candidate[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))

    return bg


def remove_pure_white_holes(rgb: np.ndarray, bg: np.ndarray, min_lum: int = 248, min_area: int = 80) -> np.ndarray:
    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)
    c_min = np.minimum(np.minimum(r, g), b)
    c_max = np.maximum(np.maximum(r, g), b)
    pure_white = ((c_min >= min_lum) & ((c_max - c_min) <= 8) & (~bg)).astype(np.uint8)

    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(pure_white, connectivity=4)
    out_bg = bg.copy()
    for lbl in range(1, num_labels):
        area = int(stats[lbl, cv2.CC_STAT_AREA])
        if area >= min_area:
            out_bg[labels == lbl] = True
    return out_bg


def to_clean_rgba(
    src_path: str,
    min_lum: int = 236,
    max_chroma: int = 18,
    cut_holes: bool = False,
    feather_sigma: float = 1.1,
    crop_margin: int = 8,
) -> Image.Image:
    img = Image.open(src_path).convert("RGB")
    rgb = np.array(img)
    bg = flood_border_background(rgb, min_lum=min_lum, max_chroma=max_chroma)
    if cut_holes:
        bg = remove_pure_white_holes(rgb, bg, min_lum=248, min_area=90)

    alpha = np.where(bg, 0, 255).astype(np.uint8)

    dilated_bg = cv2.dilate(bg.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
    eroded_bg = cv2.erode(bg.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
    edge_band = dilated_bg & (~eroded_bg)

    blurred_alpha = cv2.GaussianBlur(alpha.astype(np.float32), (0, 0), sigmaX=feather_sigma)
    alpha_final = np.where(edge_band, blurred_alpha, alpha.astype(np.float32))
    alpha_final = np.clip(alpha_final, 0, 255).astype(np.uint8)

    rgb_f = rgb.astype(np.float32)
    a_norm = alpha_final.astype(np.float32) / 255.0
    semi = (alpha_final > 0) & (alpha_final < 245)
    for ch in range(3):
        channel = rgb_f[:, :, ch]
        decontam = (channel - 255.0 * (1.0 - a_norm)) / np.maximum(a_norm, 0.28)
        rgb_f[:, :, ch] = np.where(semi, np.clip(decontam, 0, 255), channel)

    rgba = np.dstack([rgb_f.astype(np.uint8), alpha_final])
    pil_rgba = Image.fromarray(rgba, mode="RGBA")

    ys, xs = np.where(alpha_final > 12)
    if len(xs) > 0 and len(ys) > 0:
        x0 = max(0, int(xs.min()) - crop_margin)
        y0 = max(0, int(ys.min()) - crop_margin)
        x1 = min(pil_rgba.width, int(xs.max()) + crop_margin + 1)
        y1 = min(pil_rgba.height, int(ys.max()) + crop_margin + 1)
        pil_rgba = pil_rgba.crop((x0, y0, x1, y1))

    return pil_rgba


def save_optimized_rgba(pil_rgba: Image.Image, dst_path: str, max_dim: int = 640) -> int:
    rgba = pil_rgba.convert("RGBA")
    rgba.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
    quantized = rgba.quantize(
        colors=256,
        method=Image.Quantize.FASTOCTREE,
        dither=Image.Dither.FLOYDSTEINBERG,
    )
    tmp_path = dst_path + ".tmp"
    quantized.save(tmp_path, format="PNG", optimize=True)
    os.replace(tmp_path, dst_path)
    return os.path.getsize(dst_path)


def build_contact_sheet(folder: str, filenames: list[str], bg_rgb: tuple[int, int, int], out_path: str) -> None:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    cols = 4
    rows = (len(filenames) + cols - 1) // cols
    cell_w, cell_h = 320, 300
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (*bg_rgb, 255))
    draw = ImageDraw.Draw(sheet)

    for idx, name in enumerate(filenames):
        r = idx // cols
        c = idx % cols
        p = os.path.join(folder, name)
        with Image.open(p) as im:
            thumb = im.convert("RGBA")
            thumb.thumbnail((cell_w - 36, cell_h - 56), Image.Resampling.LANCZOS)
            px = c * cell_w + (cell_w - thumb.width) // 2
            py = r * cell_h + (cell_h - 32 - thumb.height) // 2
            sheet.paste(thumb, (px, py), thumb)
        draw.text((c * cell_w + 14, r * cell_h + cell_h - 24), name, fill=(55, 45, 38, 255))

    sheet.convert("RGB").save(out_path, "PNG")
    print(f"Saved contact sheet: {out_path}")


def main() -> None:
    girl_only = "--girl-sheet" in sys.argv
    names = [item[0] for item in ITEMS]

    if not girl_only:
        os.makedirs(OUT_DIR, exist_ok=True)
        for out_name, src_name, cut_holes in ITEMS:
            src_path = os.path.join(BRAIN_DIR, src_name)
            dst_path = os.path.join(OUT_DIR, out_name)
            rgba = to_clean_rgba(
                src_path,
                min_lum=236,
                max_chroma=18,
                cut_holes=cut_holes,
                feather_sigma=1.1,
                crop_margin=8,
            )
            size_b = save_optimized_rgba(rgba, dst_path, max_dim=640)
            print(f"Processed {out_name}: {rgba.width}x{rgba.height} -> {size_b/1024:.1f} KB")
        build_contact_sheet(OUT_DIR, names, (183, 218, 244), BOY_SHEET)

    if "--boy-only" not in sys.argv and os.path.isdir(GIRL_DIR):
        girl_present = [n for n in names if os.path.exists(os.path.join(GIRL_DIR, n))]
        if girl_present:
            build_contact_sheet(GIRL_DIR, girl_present, (252, 228, 236), GIRL_SHEET)


if __name__ == "__main__":
    main()
