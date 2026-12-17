// Builds one clean <head> per page.
// Framer's head had site-wide custom code layered on top of page code, so every page shipped
// 2–3 conflicting descriptions, og:url values pointing at /contact, og:images that don't exist,
// and FAQ / ContactPage schema for content that isn't on the page. Google picks one at random
// (or ignores them). Here each page gets exactly one of everything.
import contactFaq from "./contact-faq.json";

export const SITE = "https://notioneducation.com";
const NAME = "Notion Education";
const EMAIL = "contact@notioneducation.com";
const LOGO = `${SITE}/assets/qIJHUphENPttlkqeWgAUwdQLfE.png`;

// Short labels used in breadcrumbs + llms.txt
export const LABELS: Record<string, string> = {
  "/": "Home",
  "/about-us": "About Us",
  "/mentorship-program": "Mentorship Program",
  "/comprehensive-admissions-support": "Admissions Support",
  "/student-success": "Student Success",
  "/contact": "Contact",
  "/legal/privacy-policy": "Privacy Policy",
  "/legal/terms-conditions": "Terms & Conditions",
};

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function normalisePath(pathname: string) {
  let p = pathname.replace(/\.html$/, "").replace(/\/index$/, "/").replace(/\/+$/, "");
  return p || "/";
}

export function buildHead(page: { title: string; head: string }, pathname: string) {
  const path = normalisePath(pathname);
  const url = path === "/" ? `${SITE}/` : `${SITE}${path}`;
  const title = decode(page.title);
  const h = page.head;
  const description = decode(h.match(/<meta name="description" content="([^"]+)"/)?.[1] || "");
  const keywords = [...h.matchAll(/<meta name="keywords" content="([^"]+)"/g)].map((m) => decode(m[1]));
  // Framer's site-wide code always adds the contact keywords; the page's own set is the other one.
  const contactKw = keywords.find((k) => k.startsWith("book college admissions"));
  const kw = path === "/contact" ? contactKw : keywords.find((k) => k !== contactKw);
  const slug = path === "/" ? "home" : path.slice(1).replace(/\//g, "-");
  const image = `${SITE}/og/${slug}.jpg`;
  const isLegal = path.startsWith("/legal/");

  // Page-specific schema Framer had (Service / CollectionPage), with URLs corrected.
  const extra = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } })
    .filter((j) => j && (j["@type"] === "Service" || j["@type"] === "CollectionPage"))
    .map((j) => {
      delete j["@context"]; delete j.breadcrumb;
      j.url = url;
      j["@id"] = `${url}#${String(j["@type"]).toLowerCase()}`;
      if (j.provider) j.provider = { "@id": `${SITE}/#organization` };
      return j;
    });

  const crumbs = path === "/" ? null : {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: LABELS[path] || title, item: url },
    ],
  };

  const graph: any[] = [
    {
      "@type": "EducationalOrganization",
      "@id": `${SITE}/#organization`,
      name: NAME,
      url: `${SITE}/`,
      logo: LOGO,
      description: "A selective admissions practice helping students gain acceptance to Ivy League and top universities worldwide.",
      email: EMAIL,
      address: { "@type": "PostalAddress", addressCountry: "IN" },
      contactPoint: { "@type": "ContactPoint", email: EMAIL, contactType: "customer service" },
      sameAs: ["https://www.linkedin.com/company/notioneducation", "https://www.instagram.com/notioneducation"],
    },
    { "@type": "WebSite", "@id": `${SITE}/#website`, url: `${SITE}/`, name: NAME, publisher: { "@id": `${SITE}/#organization` }, inLanguage: "en" },
    {
      "@type": path === "/contact" ? ["WebPage", "ContactPage"] : path === "/about-us" ? ["WebPage", "AboutPage"] : "WebPage",
      "@id": `${url}#webpage`,
      url, name: title, description,
      isPartOf: { "@id": `${SITE}/#website` },
      about: { "@id": `${SITE}/#organization` },
      primaryImageOfPage: { "@type": "ImageObject", url: image, width: 1200, height: 630 },
      inLanguage: "en",
      ...(crumbs ? { breadcrumb: { "@id": `${url}#breadcrumb` } } : {}),
    },
    ...(crumbs ? [crumbs] : []),
    ...extra,
  ];
  // The only FAQ actually shown on the site is the one on /contact, so that's the only FAQPage.
  if (path === "/contact") {
    graph.push({
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      mainEntity: (contactFaq as { q: string; a: string }[]).map(({ q, a }) => ({
        "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a },
      })),
    });
  }

  const tags = [
    `<meta name="description" content="${esc(description)}">`,
    kw ? `<meta name="keywords" content="${esc(kw)}">` : "",
    `<meta name="robots" content="${isLegal ? "index, follow" : "index, follow, max-image-preview:large, max-snippet:-1"}">`,
    `<meta name="author" content="${NAME}">`,
    `<meta name="theme-color" content="#d93e1a">`,
    `<link rel="canonical" href="${url}">`,
    `<link rel="alternate" type="text/markdown" title="LLM-friendly summary" href="${SITE}/llms.txt">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${NAME}">`,
    `<meta property="og:locale" content="en_IN">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(title)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    `<meta name="twitter:image" content="${image}">`,
    `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}</script>`,
  ];
  return tags.filter(Boolean).join("\n");
}
