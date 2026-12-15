# Makes AVIF copies of the images the built pages use, keeping one only where it's clearly smaller
# (>=25%) than the file it replaces. Transparent line-art illustrations shrink 5-10x; photos rarely
# qualify and stay WebP. The grain texture is left alone (noise encodes badly and must look exact).
# Usage: python3 tools/avif.py site/dist site/public/assets
import glob, os, re, sys, json
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
DIST, ASSETS = sys.argv[1], sys.argv[2]
SKIP = ("9nfBhgMbn8O0N5Ebjj6VGHM6g", "rR6HYXBrMmX4cRpXfXUOvpvpB0")
html = "".join(open(f, encoding="utf-8").read() for f in glob.glob(os.path.join(DIST, "**/*.html"), recursive=True))
used = sorted(set(re.findall(r"/assets/([\w-]+\.(?:webp|png|jpe?g))", html)))

def enc(name):
    src = os.path.join(ASSETS, name); out = os.path.join(ASSETS, re.sub(r"\.\w+$", ".avif", name))
    if any(s in name for s in SKIP) or not os.path.exists(src): return None
    im = Image.open(src)
    alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
    im = im.convert("RGBA" if alpha else "RGB")
    im.save(out, "AVIF", quality=72 if alpha else 74, speed=6)
    a, b = os.path.getsize(src), os.path.getsize(out)
    return name, a, b, out

with ProcessPoolExecutor(2) as ex:
    allr = [r for r in ex.map(enc, used) if r]
# Decide per image (all its sizes together), so a page never mixes formats within one srcset.
stem = lambda n: re.sub(r"-(\d+|full)?\.\w+$|\.\w+$", "", n)
groups = {}
for r in allr: groups.setdefault(stem(r[0]), []).append(r)
res = []
for g in groups.values():
    if sum(r[2] for r in g) <= 0.75 * sum(r[1] for r in g): res += g
    else: [os.remove(r[3]) for r in g]
print(f"{len(used)} images checked, {len(res)} AVIF kept, {sum(r[1] for r in res)//1024} KB -> {sum(r[2] for r in res)//1024} KB")
