import json
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

WATERCOLOR_SRC = Path(
    r"C:/Users/germa/.gemini/antigravity/brain/8b3323b9-371a-4446-a9e1-a362df1f997c/.user_uploaded/media_1797545958055_91eb32b3.jpg"
)
FOIL_SRC = Path(
    r"C:/Users/germa/.gemini/antigravity/brain/8b3323b9-371a-4446-a9e1-a362df1f997c/.user_uploaded/media_1797545958063_25b5b09e.jpg"
)
VERIFY_OUT = Path(
    r"C:/Users/germa/.gemini/antigravity/brain/8b3323b9-371a-4446-a9e1-a362df1f997c/scratch/alphabet-verify.png"
)

PROJECT_ROOT = Path(r"d:/bebe")
OUT_BASE = PROJECT_ROOT / "public" / "alphabets"
META_TS = PROJECT_ROOT / "src" / "lib" / "alphabet-sprites-meta.ts"

ROW_KEYS = [
    ["A", "B", "C", "D", "E", "F"],
    ["G", "H", "I", "J", "K", "L"],
    ["M", "N", "O", "P", "Q", "R"],
    ["S", "T", "U", "V", "W", "X"],
    ["Y", "Z", "amp", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
]

MAX_SPRITE_HEIGHT = 136


def is_bg_pixel(r: int, g: int, b: int, thresh: int = 244, chroma_thresh: int = 16) -> bool:
    mx = max(r, g, b)
    mn = min(r, g, b)
    return mx >= thresh and mn >= thresh and (mx - mn) <= chroma_thresh


def find_components(fg_mask: list[bool], w: int, h: int):
    visited = bytearray(w * h)
    comps = []
    for idx in range(w * h):
        if not fg_mask[idx] or visited[idx]:
            continue
        q = deque([idx])
        visited[idx] = 1
        min_x = w
        min_y = h
        max_x = 0
        max_y = 0
        area = 0
        while q:
            cur = q.popleft()
            y, x = divmod(cur, w)
            area += 1
            if x < min_x:
                min_x = x
            if x > max_x:
                max_x = x
            if y < min_y:
                min_y = y
            if y > max_y:
                max_y = y

            if x > 0:
                ni = cur - 1
                if fg_mask[ni] and not visited[ni]:
                    visited[ni] = 1
                    q.append(ni)
            if x + 1 < w:
                ni = cur + 1
                if fg_mask[ni] and not visited[ni]:
                    visited[ni] = 1
                    q.append(ni)
            if y > 0:
                ni = cur - w
                if fg_mask[ni] and not visited[ni]:
                    visited[ni] = 1
                    q.append(ni)
            if y + 1 < h:
                ni = cur + w
                if fg_mask[ni] and not visited[ni]:
                    visited[ni] = 1
                    q.append(ni)

        comps.append(
            {
                "x0": min_x,
                "y0": min_y,
                "x1": max_x + 1,
                "y1": max_y + 1,
                "w": max_x - min_x + 1,
                "h": max_y - min_y + 1,
                "area": area,
                "cy": (min_y + max_y) / 2.0,
                "cx": (min_x + max_x) / 2.0,
            }
        )
    return comps


def make_transparent_sprite(crop_rgb: Image.Image) -> Image.Image:
    padded = Image.new("RGB", (crop_rgb.width + 4, crop_rgb.height + 4), (255, 255, 255))
    padded.paste(crop_rgb, (2, 2))
    w, h = padded.size
    px = padded.load()

    white_like = [False] * (w * h)
    for y in range(h):
        row_off = y * w
        for x in range(w):
            r, g, b = px[x, y]
            if is_bg_pixel(r, g, b, thresh=236, chroma_thresh=22):
                white_like[row_off + x] = True

    exterior_bg = bytearray(w * h)
    q = deque([0])
    exterior_bg[0] = 1
    while q:
        cur = q.popleft()
        y, x = divmod(cur, w)
        if x > 0 and not exterior_bg[cur - 1] and white_like[cur - 1]:
            exterior_bg[cur - 1] = 1
            q.append(cur - 1)
        if x + 1 < w and not exterior_bg[cur + 1] and white_like[cur + 1]:
            exterior_bg[cur + 1] = 1
            q.append(cur + 1)
        if y > 0 and not exterior_bg[cur - w] and white_like[cur - w]:
            exterior_bg[cur - w] = 1
            q.append(cur - w)
        if y + 1 < h and not exterior_bg[cur + w] and white_like[cur + w]:
            exterior_bg[cur + w] = 1
            q.append(cur + w)

    pure_white = [False] * (w * h)
    for y in range(h):
        row_off = y * w
        for x in range(w):
            if exterior_bg[row_off + x]:
                continue
            r, g, b = px[x, y]
            if is_bg_pixel(r, g, b, thresh=243, chroma_thresh=14):
                pure_white[row_off + x] = True

    interior_holes = bytearray(w * h)
    hole_comps = find_components(pure_white, w, h)
    min_hole_area = max(35, int((w * h) * 0.0045))
    for hc in hole_comps:
        if hc["area"] >= min_hole_area and hc["h"] >= 7 and hc["w"] >= 5:
            for yy in range(hc["y0"], hc["y1"]):
                row_off = yy * w
                for xx in range(hc["x0"], hc["x1"]):
                    if pure_white[row_off + xx]:
                        interior_holes[row_off + xx] = 1

    alpha = [255] * (w * h)
    for i in range(w * h):
        if exterior_bg[i] or interior_holes[i]:
            alpha[i] = 0

    # Conservar únicamente el glifo principal (elimina fragmentos de estrellitas/adornos en esquinas)
    fg_nonzero = [alpha[i] > 0 for i in range(w * h)]
    visited_fg = bytearray(w * h)
    fg_pixel_groups = []
    for idx in range(w * h):
        if not fg_nonzero[idx] or visited_fg[idx]:
            continue
        comp_pixels = []
        q_fg = deque([idx])
        visited_fg[idx] = 1
        while q_fg:
            cur = q_fg.popleft()
            comp_pixels.append(cur)
            cy, cx = divmod(cur, w)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if dx == 0 and dy == 0:
                        continue
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if fg_nonzero[ni] and not visited_fg[ni]:
                            visited_fg[ni] = 1
                            q_fg.append(ni)
        fg_pixel_groups.append(comp_pixels)

    if len(fg_pixel_groups) > 1:
        max_fg_area = max(len(g) for g in fg_pixel_groups)
        exact_keep = bytearray(w * h)
        for group in fg_pixel_groups:
            if len(group) >= max_fg_area * 0.12:
                for p_idx in group:
                    exact_keep[p_idx] = 1
        for i in range(w * h):
            if not exact_keep[i]:
                alpha[i] = 0

    final_rgba = Image.new("RGBA", (w, h))
    out_px = final_rgba.load()
    for y in range(h):
        row_off = y * w
        for x in range(w):
            i = row_off + x
            r, g, b = px[x, y]
            a = alpha[i]
            if a == 255:
                adj_bg = False
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and alpha[ny * w + nx] == 0:
                        adj_bg = True
                        break
                if adj_bg:
                    lum = (r + g + b) / 3.0
                    sat = max(r, g + b) if False else (max(r, g, b) - min(r, g, b))
                    if lum > 228 and sat < 26:
                        a = max(0, min(255, int((250 - lum) * 9)))
                    elif lum > 210 and sat < 24:
                        a = 165
            out_px[x, y] = (r, g, b, a)

    bbox = final_rgba.getbbox()
    if bbox:
        final_rgba = final_rgba.crop(bbox)

    if final_rgba.height > MAX_SPRITE_HEIGHT:
        new_w = max(1, round(final_rgba.width * (MAX_SPRITE_HEIGHT / final_rgba.height)))
        final_rgba = final_rgba.resize((new_w, MAX_SPRITE_HEIGHT), Image.Resampling.LANCZOS)

    return final_rgba


def extract_sheet(src_path: Path, name: str, header_ratio: float, ink_thresh: int, min_area_ratio: float):
    img = Image.open(src_path).convert("RGB")
    W, H = img.size
    top_cut = int(H * header_ratio)
    work = img.crop((0, top_cut, W, H))
    w, h = work.size
    px = work.load()

    # Máscara binaria de tinta sin dilatación horizontal para no unir dígitos cercanos
    fg = [False] * (w * h)
    for y in range(h):
        row_off = y * w
        for x in range(w):
            r, g, b = px[x, y]
            if not is_bg_pixel(r, g, b, thresh=ink_thresh, chroma_thresh=14):
                fg[row_off + x] = True

    comps = find_components(fg, w, h)
    min_h = int(H * 0.052)
    min_area = int((W * H) * min_area_ratio)
    candidates = [c for c in comps if c["h"] >= min_h and c["area"] >= min_area]

    # Agrupar en filas por cy (distancia vertical entre filas ~ 15% de H)
    candidates.sort(key=lambda c: c["cy"])
    rows = []
    if candidates:
        current_row = [candidates[0]]
        row_gap_thresh = H * 0.06
        for c in candidates[1:]:
            if abs(c["cy"] - current_row[-1]["cy"]) > row_gap_thresh:
                rows.append(current_row)
                current_row = [c]
            else:
                current_row.append(c)
        rows.append(current_row)

    # Descartar posibles filas intermedias de adornos pequeños (e.g. sonajero con 1 solo elemento pequeño)
    rows = [r for r in rows if len(r) >= 4]
    row_counts = [len(r) for r in rows]
    print(f"[{name}] sheet={W}x{H}, raw_comps={len(comps)}, candidates={len(candidates)}, rows={row_counts}")

    if row_counts != [6, 6, 6, 6, 13]:
        for r_idx, r in enumerate(rows):
            print(f"  Row {r_idx}: count={len(r)}")
            for c in sorted(r, key=lambda k: k["cx"]):
                print(f"    x={c['x0']}..{c['x1']} y={c['y0']}..{c['y1']} w={c['w']} h={c['h']} area={c['area']}")
        raise RuntimeError(f"[{name}] Conteo por fila inesperado: {row_counts}")

    out_dir = OUT_BASE / name
    out_dir.mkdir(parents=True, exist_ok=True)
    ratios = {}

    for row_idx, row in enumerate(rows):
        row.sort(key=lambda c: c["cx"])
        keys = ROW_KEYS[row_idx]
        for col_idx, comp in enumerate(row):
            key = keys[col_idx]
            pad = 4
            x0 = max(0, comp["x0"] - pad)
            y0 = max(0, comp["y0"] - pad)
            x1 = min(w, comp["x1"] + pad)
            y1 = min(h, comp["y1"] + pad)
            crop_rgb = work.crop((x0, y0, x1, y1))
            sprite = make_transparent_sprite(crop_rgb)
            sprite_path = out_dir / f"{key}.png"
            sprite.save(sprite_path, format="PNG", optimize=True)
            ratios[key] = round(sprite.width / max(1, sprite.height), 4)

    return ratios


def build_verify_image():
    canvas = Image.new("RGBA", (1400, 900), (248, 250, 253, 255))
    draw = ImageDraw.Draw(canvas)
    draw.rectangle([(0, 450), (1400, 900)], fill=(15, 27, 46, 255))

    tilts = [-7.5, 5.5, -4.5, 7.0, -6.0, 4.5, -5.5, 6.0, -4.0, 5.0]

    def paste_word(folder: str, word: str, start_x: int, center_y: int, target_h: int):
        x = start_x
        for i, ch in enumerate(word):
            if ch == " ":
                x += int(target_h * 0.35)
                continue
            sp = Image.open(OUT_BASE / folder / f"{ch}.png").convert("RGBA")
            nw = max(1, round(sp.width * (target_h / sp.height)))
            sp = sp.resize((nw, target_h), Image.Resampling.LANCZOS)
            angle = tilts[i % len(tilts)]
            rot = sp.rotate(-angle, resample=Image.Resampling.BICUBIC, expand=True)
            canvas.paste(rot, (x, int(center_y - rot.height / 2)), rot)
            x += nw - 4

    paste_word("watercolor", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", 30, 75, 44)
    paste_word("watercolor", "GABRIEL EDUARDO", 120, 220, 86)
    paste_word("foil", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", 30, 520, 44)
    paste_word("foil", "GABRIEL EDUARDO", 120, 680, 86)

    VERIFY_OUT.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(VERIFY_OUT, format="PNG")
    print(f"Saved verification sheet: {VERIFY_OUT}")


def main():
    wc_ratios = extract_sheet(
        WATERCOLOR_SRC, "watercolor", header_ratio=0.18, ink_thresh=236, min_area_ratio=0.0009
    )
    foil_ratios = extract_sheet(
        FOIL_SRC, "foil", header_ratio=0.14, ink_thresh=236, min_area_ratio=0.0009
    )

    meta = {"watercolor": wc_ratios, "foil": foil_ratios}
    META_TS.write_text(
        "// Auto-generated by scripts/extract-alphabet-sprites.py\n"
        "export const ALPHABET_ASPECT_RATIOS: Record<'watercolor' | 'foil', Record<string, number>> = "
        + json.dumps(meta, indent=2)
        + ";\n",
        encoding="utf-8",
    )
    print(f"Wrote aspect ratios metadata to {META_TS}")
    build_verify_image()


if __name__ == "__main__":
    main()
