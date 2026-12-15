# Measures how wide every <img> actually renders at each Framer breakpoint (desktop >=1200,
# tablet 810-1199, phone <810) and writes a real `sizes` value per image, so browsers pick the
# right file before any script runs (Framer's own sizes are often "100vw" for small cards).
# Usage: python3 tools/sizes.py http://localhost:4321 site/src/lib/sizes.json
import json, sys, math
from playwright.sync_api import sync_playwright
BASE, OUT = sys.argv[1], sys.argv[2]
PAGES = ["/", "/about-us", "/mentorship-program", "/comprehensive-admissions-support", "/student-success", "/contact", "/legal/privacy-policy", "/legal/terms-conditions"]
VIEWS = [("d", 1440, 900), ("t", 1000, 800), ("m", 390, 844)]
JS = """() => { const o = {};
  document.querySelectorAll("img[data-i]").forEach((im) => {
    if (!im.getClientRects().length) return;
    const r = im.getBoundingClientRect(); if (!r.width) return;
    const ar = +im.dataset.ar || (im.naturalWidth / im.naturalHeight) || 0;
    const fit = getComputedStyle(im).objectFit;
    const x = Math.max(r.width, fit === 'cover' && ar ? r.height * ar : 0) / innerWidth;
    o[im.dataset.i] = Math.max(o[im.dataset.i] || 0, x);
  });
  o.n = document.querySelectorAll("img[data-i]").length; return o; }"""
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for path in PAGES:
        per = {}
        for k, w, h in VIEWS:
            pg = b.new_page(viewport={"width": w, "height": h})
            pg.goto(BASE + path, wait_until="load"); pg.wait_for_timeout(400)
            per[k] = pg.evaluate(JS); pg.close()
        out = {}
        n = max(per[k].pop("n") for k in per)
        for i in range(n):
            def v(k):
                x = per[k].get(str(i), 0)
                return f"{min(300, math.ceil(x * 102))}vw" if x else "200px"
            d, t, m = v("d"), v("t"), v("m")
            # Phones: aim for 2x sharpness, not 3x (a third of the bytes, no visible difference).
            if m.endswith("vw"): m = f"{max(1, math.ceil(int(m[:-2]) / 1.5))}vw"
            if d == t == m == "200px": continue
            out[i] = f"(min-width: 1200px) {d}, (min-width: 810px) {t}, {m}"
        res[path] = out
        print(path, len(out))
    b.close()
json.dump(res, open(OUT, "w"))
