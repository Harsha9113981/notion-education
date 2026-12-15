# Local static server that behaves like Cloudflare for testing: clean URLs, gzip for text,
# long cache for /assets /fonts /_astro (same as public/_headers).
import http.server, os, sys, gzip, io
ROOT = sys.argv[1]
TEXT = (".html", ".css", ".js", ".json", ".svg", ".txt", ".xml", ".md")
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a, directory=ROOT, **k)
    def log_message(s,*a): pass
    def translate_path(s, path):
        p = super().translate_path(path.split('?')[0])
        if not os.path.exists(p) and os.path.exists(p + '.html'): return p + '.html'
        return p
    def end_headers(s):
        if s.path.startswith(("/assets/", "/fonts/", "/_astro/")):
            s.send_header("Cache-Control", "public, max-age=31536000, immutable")
        super().end_headers()
    def send_head(s):
        p = s.translate_path(s.path)
        if os.path.isdir(p): p = os.path.join(p, "index.html")
        if p.endswith(TEXT) and os.path.isfile(p) and "gzip" in s.headers.get("Accept-Encoding", ""):
            data = gzip.compress(open(p, "rb").read(), 6)
            s.send_response(200)
            s.send_header("Content-Type", s.guess_type(p) + ("; charset=utf-8" if p.endswith((".html",".txt",".md")) else ""))
            s.send_header("Content-Encoding", "gzip"); s.send_header("Content-Length", str(len(data)))
            s.end_headers(); return io.BytesIO(data)
        return super().send_head()
http.server.ThreadingHTTPServer(("", int(sys.argv[2])), H).serve_forever()
