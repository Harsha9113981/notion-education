# Per-image facts the build uses: aspect ratio (so the browser can be told the real display size
# and fetch the right file) and, for big photos, a tiny blurred preview shown while the real one loads.
# Usage: python3 tools/imgmeta.py site/public/assets site/src/lib/imgmeta.json
import glob, os, re, sys, json, io, base64
from PIL import Image, ImageFilter
A, OUT = sys.argv[1], sys.argv[2]
meta = {}
for f in sorted(glob.glob(os.path.join(A, "*"))):
    n = os.path.basename(f)
    if not re.search(r"\.(png|jpe?g|webp)$", n) or re.search(r"-(\d+|full|still)\.webp$", n): continue
    stem = re.sub(r"\.\w+$", "", n)
    try: im = Image.open(f)
    except Exception: continue
    m = {"ar": round(im.width / im.height, 4)}
    alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
    if not alpha and im.width >= 1500 and os.path.exists(os.path.join(A, stem + "-2048.webp")):
        t = im.convert("RGB").resize((24, max(1, round(24 / m["ar"]))), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6))
        b = io.BytesIO(); t.save(b, "WEBP", quality=50)
        m["lqip"] = "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()
    meta[stem] = m
json.dump(meta, open(OUT, "w"), separators=(",", ":"))
print(len(meta), "images;", sum("lqip" in v for v in meta.values()), "with previews;", os.path.getsize(OUT), "bytes")
