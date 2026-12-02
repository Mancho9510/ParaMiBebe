import os
from collections import deque
import cv2
import numpy as np
from PIL import Image

BRAIN_DIR = r"C:\Users\germa\.gemini\antigravity\brain\bdf76291-48a9-4050-8c35-6e6ecf6d2af3"
OUT_DIR = r"d:\bebe\public\illustrations"
SCRATCH_CHECK = r"C:\Users\germa\.gemini\antigravity\brain\bdf76291-48a9-4050-8c35-6e6ecf6d2af3\scratch\transparency_check.png"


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


def remove_pure_white_holes(rgb: np.ndarray, bg: np.ndarray, min_lum: int = 250, min_area: int = 80) -> np.ndarray:
    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)
    c_min = np.minimum(np.minimum(r, g), b)
    c_max = np.maximum(np.maximum(r, g), b)
    pure_white = ((c_min >= min_lum) & ((c_max - c_min) <= 6) & (~bg)).astype(np.uint8)

    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(pure_white, connectivity=4)
    out_bg = bg.copy()
    for lbl in range(1, num_labels):
        area = int(stats[lbl, cv2.CC_STAT_AREA])
        if area >= min_area:
            out_bg[labels == lbl] = True
    return out_bg


def to_clean_rgba(
    src_path: str,
    min_lum: int = 238,
    max_chroma: int = 16,
    cut_holes: bool = False,
    feather_sigma: float = 1.2,
    crop_margin: int = 8,
) -> Image.Image:
    img = Image.open(src_path).convert("RGB")
    rgb = np.array(img)
    bg = flood_border_background(rgb, min_lum=min_lum, max_chroma=max_chroma)
    if cut_holes:
        bg = remove_pure_white_holes(rgb, bg, min_lum=250, min_area=65)

    alpha = np.where(bg, 0, 255).astype(np.uint8)

    # Suavizado únicamente en la franja del borde entre fondo y figura
    dilated_bg = cv2.dilate(bg.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
    eroded_bg = cv2.erode(bg.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
    edge_band = dilated_bg & (~eroded_bg)

    blurred_alpha = cv2.GaussianBlur(alpha.astype(np.float32), (0, 0), sigmaX=feather_sigma)
    alpha_final = np.where(edge_band, blurred_alpha, alpha.astype(np.float32))
    alpha_final = np.clip(alpha_final, 0, 255).astype(np.uint8)

    # Descontaminar halo blanco en píxeles semitransparentes del borde
    rgb_f = rgb.astype(np.float32)
    a_norm = alpha_final.astype(np.float32) / 255.0
    semi = (alpha_final > 0) & (alpha_final < 245)
    for ch in range(3):
        channel = rgb_f[:, :, ch]
        decontam = (channel - 255.0 * (1.0 - a_norm)) / np.maximum(a_norm, 0.28)
        rgb_f[:, :, ch] = np.where(semi, np.clip(decontam, 0, 255), channel)

    rgba = np.dstack([rgb_f.astype(np.uint8), alpha_final])
    pil_rgba = Image.fromarray(rgba, mode="RGBA")

    # Recorte ajustado al contenido real
    ys, xs = np.where(alpha_final > 12)
    if len(xs) > 0 and len(ys) > 0:
        x0 = max(0, int(xs.min()) - crop_margin)
        y0 = max(0, int(ys.min()) - crop_margin)
        x1 = min(pil_rgba.width, int(xs.max()) + crop_margin + 1)
        y1 = min(pil_rgba.height, int(ys.max()) + crop_margin + 1)
        pil_rgba = pil_rgba.crop((x0, y0, x1, y1))

    return pil_rgba


def normalize_to_canvas(img: Image.Image, target_w: int, target_h: int, pad: int = 24) -> Image.Image:
    avail_w = target_w - pad * 2
    avail_h = target_h - pad * 2
    scale = min(avail_w / img.width, avail_h / img.height)
    new_w = max(1, int(round(img.width * scale)))
    new_h = max(1, int(round(img.height * scale)))
    resized = img.resize((new_w, new_h), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    ox = (target_w - new_w) // 2
    oy = (target_h - new_h) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(SCRATCH_CHECK), exist_ok=True)

    stork_sources = {
        "stork-frame-1.png": os.path.join(BRAIN_DIR, "ciguena_bebe_nino_acuarela_1796099466236.jpg"),
        "stork-frame-2.png": os.path.join(BRAIN_DIR, "ciguena_acuarela_fotograma_2_horizontal_1796170159077.jpg"),
        "stork-frame-3.png": os.path.join(BRAIN_DIR, "ciguena_bebe_frame3_downstroke_v3_1796170170218.jpg"),
        "stork-frame-4.png": os.path.join(BRAIN_DIR, "stork_frame4_gliding_v2_1796170153954.jpg"),
    }

    outputs: list[tuple[str, Image.Image]] = []

    for out_name, src in stork_sources.items():
        raw_cut = to_clean_rgba(src, min_lum=240, max_chroma=15, cut_holes=False, feather_sigma=1.1, crop_margin=10)
        norm = normalize_to_canvas(raw_cut, 960, 740, pad=20)
        norm.save(os.path.join(OUT_DIR, out_name), "PNG", optimize=True)
        outputs.append((out_name, norm))

    cloud_sources = {
        "cloud-fluffy-1.png": os.path.join(BRAIN_DIR, "nube_acuarela_cuento_1796170139132.jpg"),
        "cloud-fluffy-2.png": os.path.join(BRAIN_DIR, "cloud_bank_watercolor_1796170141256.jpg"),
        "cloud-fluffy-3.png": os.path.join(BRAIN_DIR, "nubecita_acuarela_infantil_1796170141135.jpg"),
    }
    for out_name, src in cloud_sources.items():
        cut = to_clean_rgba(src, min_lum=245, max_chroma=14, cut_holes=False, feather_sigma=1.8, crop_margin=8)
        cut.save(os.path.join(OUT_DIR, out_name), "PNG", optimize=True)
        outputs.append((out_name, cut))

    asset_sources = [
        ("baby-cloud.png", os.path.join(BRAIN_DIR, "baby_boy_cloud_watercolor_1796099466815.jpg"), False),
        ("gift-stroller.png", os.path.join(BRAIN_DIR, "baby_carriage_watercolor_boy_1796099468937.jpg"), True),
        ("gift-crib.png", os.path.join(BRAIN_DIR, "cuna_colecho_acuarela_1796099468291.jpg"), True),
        ("gift-carseat.png", os.path.join(BRAIN_DIR, "baby_car_seat_watercolor_1796099469043.jpg"), False),
        ("gift-nursery-kit.png", os.path.join(BRAIN_DIR, "canasta_bebe_acuarela_1796099472414.jpg"), False),
    ]
    for out_name, src, holes in asset_sources:
        cut = to_clean_rgba(src, min_lum=240, max_chroma=15, cut_holes=holes, feather_sigma=1.1, crop_margin=6)
        cut.save(os.path.join(OUT_DIR, out_name), "PNG", optimize=True)
        outputs.append((out_name, cut))

    # Hoja de verificación sobre cielo celeste #b7daf4 para confirmar cero rectángulos blancos
    cols = 4
    rows = 3
    cell_w, cell_h = 300, 260
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (183, 218, 244, 255))
    for idx, (_name, im) in enumerate(outputs):
        r = idx // cols
        c = idx % cols
        thumb = im.copy()
        thumb.thumbnail((cell_w - 24, cell_h - 24), Image.Resampling.LANCZOS)
        px = c * cell_w + (cell_w - thumb.width) // 2
        py = r * cell_h + (cell_h - thumb.height) // 2
        sheet.paste(thumb, (px, py), thumb)
    sheet.convert("RGB").save(SCRATCH_CHECK, "PNG")
    print(f"Generated {len(outputs)} transparent PNGs in {OUT_DIR}")


if __name__ == "__main__":
    main()
