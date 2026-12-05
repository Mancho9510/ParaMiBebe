import os
from PIL import Image

ILLUS_DIR = os.path.join("public", "illustrations")
OG_DIR = os.path.join(ILLUS_DIR, "og")

RESIZE_TARGETS = {
    "gift-stroller.png": 640,
    "gift-crib.png": 640,
    "gift-carseat.png": 640,
    "gift-nursery-kit.png": 640,
    "baby-cloud.png": 640,
    "cloud-fluffy-1.png": 760,
    "cloud-fluffy-2.png": 760,
    "cloud-fluffy-3.png": 760,
    "stork-frame-1.png": 760,
    "deco-blocks.png": 480,
    "deco-pacifier.png": 480,
    "deco-booties.png": 480,
    "deco-rattle.png": 480,
    "logo-bebe.png": 360,
}

OG_VARIANTS = [
    ("stork-frame-1.png", "stork-og.png", 420),
    ("cloud-fluffy-1.png", "cloud-1-og.png", 360),
    ("cloud-fluffy-2.png", "cloud-2-og.png", 360),
]

UNUSED_ASSETS = [
    "stork-frame-2.png",
    "stork-frame-3.png",
    "stork-frame-4.png",
]


def optimize_rgba_png(src_path: str, dst_path: str, max_dim: int) -> tuple[int, int]:
    before = os.path.getsize(src_path)
    with Image.open(src_path) as im:
        rgba = im.convert("RGBA")
        rgba.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        # Paletizar con FASTOCTREE preserva canal alfa completo con reducción de peso ~70-85%
        quantized = rgba.quantize(
            colors=256,
            method=Image.Quantize.FASTOCTREE,
            dither=Image.Dither.FLOYDSTEINBERG,
        )
        tmp_path = dst_path + ".tmp"
        quantized.save(tmp_path, format="PNG", optimize=True)
        os.replace(tmp_path, dst_path)
    after = os.path.getsize(dst_path)
    return before, after


def main() -> None:
    os.makedirs(OG_DIR, exist_ok=True)
    total_before = 0
    total_after = 0

    for filename in os.listdir(ILLUS_DIR):
        full_path = os.path.join(ILLUS_DIR, filename)
        if os.path.isfile(full_path):
            total_before += os.path.getsize(full_path)

    for filename in UNUSED_ASSETS:
        full_path = os.path.join(ILLUS_DIR, filename)
        if os.path.exists(full_path):
            os.remove(full_path)
            print(f"Removed unused: {filename}")

    for filename, max_dim in RESIZE_TARGETS.items():
        full_path = os.path.join(ILLUS_DIR, filename)
        if not os.path.exists(full_path):
            continue
        b, a = optimize_rgba_png(full_path, full_path, max_dim)
        print(f"Optimized {filename}: {b/1024:.1f} KB -> {a/1024:.1f} KB")

    for src_name, og_name, max_dim in OG_VARIANTS:
        src_path = os.path.join(ILLUS_DIR, src_name)
        dst_path = os.path.join(OG_DIR, og_name)
        if os.path.exists(src_path):
            _, a = optimize_rgba_png(src_path, dst_path, max_dim)
            print(f"Created OG asset og/{og_name}: {a/1024:.1f} KB")

    for filename in os.listdir(ILLUS_DIR):
        full_path = os.path.join(ILLUS_DIR, filename)
        if os.path.isfile(full_path):
            total_after += os.path.getsize(full_path)

    print(
        f"Total illustrations size: {total_before/1024/1024:.2f} MB -> {total_after/1024/1024:.2f} MB"
    )


if __name__ == "__main__":
    main()
