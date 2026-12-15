// Same URL Framer used, so the sitemap already submitted to Google keeps working.
const PAGES = ["/", "/about-us", "/mentorship-program", "/student-success", "/comprehensive-admissions-support", "/contact", "/legal/terms-conditions", "/legal/privacy-policy"];
export function GET({ site }) {
  const urls = PAGES.map((p) => `<url><loc>${new URL(p, site).href.replace(/\/$/, p === "/" ? "/" : "")}</loc></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, { headers: { "Content-Type": "application/xml" } });
}
