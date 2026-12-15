# Finds which <img> elements are on the first screen at any breakpoint, so the layout can load
# those eagerly (largest one with fetchpriority=high) and lazy-load everything else.
# Usage: python3 tools/eager.py http://localhost:4321 site/src/lib/eager.json
import json, sys
from playwright.sync_api import sync_playwright
BASE, OUT = sys.argv[1], sys.argv[2]
PAGES = ["/", "/about-us", "/mentorship-program", "/comprehensive-admissions-support", "/student-success", "/contact", "/legal/privacy-policy", "/legal/terms-conditions"]
SIZES = [(375, 667), (412, 915), (600, 900), (810, 1080), (1000, 800), (1280, 800), (1440, 900), (1920, 1080)]
JS = """() => [...document.querySelectorAll('img')].map((im, i) => {
  const r = im.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
  const w = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)), h = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
  return [i, r.width > 0 && r.height > 0 ? w * h : 0];
})"""
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for path in PAGES:
        eager, prio = set(), set()
        for w, h in SIZES:
            pg = b.new_page(viewport={"width": w, "height": h})
            pg.goto(BASE + path, wait_until="domcontentloaded")
            pg.wait_for_timeout(300)
            vis = [(i, a) for i, a in pg.evaluate(JS) if a > 0]
            eager |= {i for i, _ in vis}
            if vis:
                i, a = max(vis, key=lambda x: x[1])
                if a > 0.08 * w * h: prio.add(i)
            pg.close()
        res[path] = {"eager": sorted(eager), "priority": sorted(prio)}
        print(path, res[path])
    b.close()
json.dump(res, open(OUT, "w"), indent=1)
