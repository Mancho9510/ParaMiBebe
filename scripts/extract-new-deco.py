import importlib.util
import os
from PIL import Image, ImageDraw

BRAIN_DIR = r"C:\Users\germa\.gemini\antigravity\brain\bdf76291-48a9-4050-8c35-6e6ecf6d2af3"
OUT_DIR = r"d:\bebe\public\illustrations"
APP_DIR = r"d:\bebe\src\app"
SCRATCH_CHECK = os.path.join(BRAIN_DIR, "scratch", "new_assets_check.png")
HELPER_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "extract-transparent-pngs.py")

spec = importlib.util.spec_from_file_location("extract_base", HELPER_PATH)
assert spec and spec.loader
extract_base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(extract_base)
to_clean_rgba = extract_base.to_clean_rgba


def fit_max_dim(img: Image.Image, max_dim: int) -> Image.Image:
    im = img.copy()
    im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
    return im


def build_medallion_icon(logo_rgba: Image.Image, size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    margin = max(2, int(round(size * 0.03)))
    ring_width = max(2, int(round(size * 0.032)))
    # Fondo circular celeste pastel muy suave con aro delicado
    draw.ellipse(
        [margin, margin, size - margin - 1, size - margin - 1],
        fill=(238, 247, 253, 255),
        outline=(147, 196, 232, 255),
        width=ring_width,
    )

    inner_pad = int(round(size * 0.16))
    avail = size - inner_pad * 2
    logo_fit = fit_max_dim(logo_rgba, avail)
    ox = (size - logo_fit.width) // 2
    oy = (size - logo_fit.height) // 2
    canvas.paste(logo_fit, (ox, oy), logo_fit)
    return canvas


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(SCRATCH_CHECK), exist_ok=True)

    items = [
        ("logo-bebe.png", os.path.join(BRAIN_DIR, "logo_bebe_1796188073751.jpg"), 512, False),
        ("deco-rattle.png", os.path.join(BRAIN_DIR, "deco_rattle_1796188076905.jpg"), 480, True),
        ("deco-pacifier.png", os.path.join(BRAIN_DIR, "deco_pacifier_1796188078280.jpg"), 480, True),
        ("deco-blocks.png", os.path.join(BRAIN_DIR, "deco_blocks_1796188078028.jpg"), 480, False),
        ("deco-booties.png", os.path.join(BRAIN_DIR, "deco_booties_1796188079287.jpg"), 480, False),
    ]

    extracted: dict[str, Image.Image] = {}
    sheet_items: list[tuple[str, Image.Image]] = []

    for out_name, src_path, max_dim, cut_holes in items:
        cut = to_clean_rgba(
            src_path,
            min_lum=238,
            max_chroma=16,
            cut_holes=cut_holes,
            feather_sigma=1.1,
            crop_margin=8,
        )
        sized = fit_max_dim(cut, max_dim)
        sized.save(os.path.join(OUT_DIR, out_name), "PNG", optimize=True)
        extracted[out_name] = sized
        sheet_items.append((out_name, sized))

    icon_512 = build_medallion_icon(extracted["logo-bebe.png"], 512)
    icon_512.save(os.path.join(APP_DIR, "icon.png"), "PNG", optimize=True)

    apple_180 = build_medallion_icon(extracted["logo-bebe.png"], 180)
    apple_180.save(os.path.join(APP_DIR, "apple-icon.png"), "PNG", optimize=True)

    sheet_items.append(("app-icon-512.png", icon_512))

    # Hoja de verificación sobre cielo celeste #b7daf4
    cols, rows = 3, 2
    cell_w, cell_h = 320, 300
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (183, 218, 244, 255))
    for idx, (_name, im) in enumerate(sheet_items):
        r = idx // cols
        c = idx % cols
        thumb = fit_max_dim(im, cell_w - 36)
        px = c * cell_w + (cell_w - thumb.width) // 2
        py = r * cell_h + (cell_h - thumb.height) // 2
        sheet.paste(thumb, (px, py), thumb)

    sheet.convert("RGB").save(SCRATCH_CHECK, "PNG")
    print(f"Extracted {len(items)} transparent PNGs + favicon/apple-icon. Check: {SCRATCH_CHECK}")


if __name__ == "__main__":
    main()
