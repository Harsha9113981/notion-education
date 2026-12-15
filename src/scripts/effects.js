// Effects that Framer runs in its React runtime and that don't exist in the exported HTML:
// hover variants, the nav link text reveal, and the floating logos on the About page.

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/* ---------- hover variants ----------
   Framer switches a component to its hover variant by adding a `hover` class (its CSS has
   `.framer-XXXX.framer-v-YYYY.hover …` layout rules). Colour changes live in site.css. */
const HOVER_ROOTS = [
  ".framer-D9zFg", // "START TODAY" CTA button
  ".framer-h3AJF", // "Start the Conversation" hero button
  ".framer-88RZh", // nav "Get Started" button (text roll)
  ".framer-EkENh", // footer links (colour + underline bar)
  ".framer-H6rlW", // FAQ items (border + shadow)
];
function initHovers() {
  if (!canHover) return;
  // Also pick up any other component whose Framer CSS defines a hover state.
  const fromCss = new Set();
  for (const sheet of document.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const r of rules || []) {
      const m = r.selectorText && r.selectorText.match(/\.(framer-[A-Za-z0-9]{5})\.framer-v-[a-z0-9]+\.hover/g);
      if (m) m.forEach((s) => fromCss.add("." + s.split(".")[1]));
    }
  }
  const selector = [...new Set([...HOVER_ROOTS, ...fromCss])].join(",");
  document.querySelectorAll(selector).forEach((el) => {
    el.addEventListener("mouseenter", () => el.classList.add("hover"));
    el.addEventListener("mouseleave", () => el.classList.remove("hover"));
  });
}

/* ---------- nav links: words fade up on load (Framer text effect, 0.07s per word) ---------- */
function initNavTextReveal() {
  if (reduceMotion) return;
  const links = document.querySelectorAll('nav [data-framer-name="Links"] a.framer-text');
  let i = 0;
  links.forEach((a) => {
    if (!a.offsetParent) return; // hidden breakpoint copy
    const words = a.textContent.split(/(\s+)/);
    a.textContent = "";
    words.forEach((w) => {
      if (/^\s+$/.test(w)) { a.append(w); return; }
      const s = document.createElement("span");
      s.textContent = w;
      s.style.display = "inline-block";
      a.append(s);
      s.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
        { duration: 300, delay: 150 + i * 70, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" });
      i++;
    });
  });
}

/* ---------- About page: floating partner logos (Framer loop effect, 1.7s mirror) ---------- */
const LOGO_BOB = {
  iVlAb40Gra5kWOruwS2d79E3VfI: [0, -5], // UCLA
  MZy1hKcDUUef3K5vbzd4CkEjXx4: [0, 4], // Crimson
  "0FzkPKHzwy0fQhpcN0G1vtQb3M": [0, -10], // Prepory
  "1b7XxwuzMN7CtZBk51P4saF2dA": [0, -10], // Prepory (alt)
  izWMBWR5DIYg70iRdwkE9rvDBdI: [2, 6], // ICCC Mindler
};
function initFloatingLogos() {
  if (reduceMotion) return;
  const boxes = new Set();
  document.querySelectorAll("img").forEach((img) => {
    const key = Object.keys(LOGO_BOB).find((k) => (img.getAttribute("src") || "").includes(k));
    if (!key) return;
    // img → background wrapper → image frame → "Logo Box"
    const box = img.closest("[data-framer-background-image-wrapper]")?.parentElement?.parentElement;
    if (!box || boxes.has(box)) return;
    boxes.add(box);
    const [x, y] = LOGO_BOB[key];
    const anim = box.animate([{ translate: "0 0" }, { translate: `${x}px ${y}px` }],
      { duration: 1700, iterations: Infinity, direction: "alternate", easing: "linear" });
    // pause while off-screen, like Framer's pauseOffscreen
    new IntersectionObserver(([e]) => (e.isIntersecting ? anim.play() : anim.pause())).observe(box);
  });
}

/* ---------- "They Got In" cards: hover swaps the photo for the student's quote ----------
   Framer only renders the quote in the mobile card variant, so copy it into the desktop cards. */
function initCardQuotes() {
  const cards = [...document.querySelectorAll(".framer-JPV2U")];
  const nameOf = (card) => card.querySelector('[data-framer-name="Stanley Owusu"] p')?.textContent.trim();
  const quotes = new Map();
  cards.forEach((card) => {
    const q = [...card.querySelectorAll('[data-framer-component-type="RichTextContainer"]')]
      .find((el) => /^["“]/.test(el.textContent.trim()) && el.textContent.length > 60);
    const n = nameOf(card);
    if (q && n && !quotes.has(n)) quotes.set(n, q.querySelector("p"));
  });
  cards.forEach((card) => {
    const box = card.querySelector('[data-framer-name="Image holder"] [data-framer-name="Image"]');
    const p = quotes.get(nameOf(card));
    if (!box || !p || box.querySelector(".ne-quote")) return;
    const ov = document.createElement("div");
    ov.className = "ne-quote";
    ov.append(p.cloneNode(true));
    box.append(ov);
    card.classList.add("ne-has-quote");
  });
}

/* ---------- "They Got In" section: full-bleed on wide screens ----------
   Framer caps these sections at 1440–1520px, which leaves white strips at the sides and clips the
   cards before the screen edge. Stretch the background (and the card row) to the window edges while
   keeping the heading and first card exactly where they were. */
function initFullBleed() {
  const sections = [...document.querySelectorAll('[data-framer-name="Testmonials"]')];
  if (!sections.length) return;
  const touched = new Map();
  const apply = () => {
    sections.forEach((sec) => {
      ["marginLeft", "marginRight", "width", "maxWidth", "paddingLeft", "paddingRight"].forEach((k) => (sec.style[k] = ""));
    });
    touched.forEach((v, el) => (el.style.overflow = v));
    touched.clear();
    const vw = document.documentElement.clientWidth;
    sections.forEach((sec) => {
      if (!sec.offsetParent) return;
      const r = sec.getBoundingClientRect();
      const gl = Math.round(r.left), gr = Math.round(vw - r.right);
      if (gl < 1 && gr < 1) return;
      for (let p = sec.parentElement; p && !p.classList.contains("framer-1Kere") && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p).overflow;
        if (o !== "visible") { touched.set(p, p.style.overflow); p.style.overflow = "visible"; }
      }
      const cs = getComputedStyle(sec);
      sec.style.maxWidth = "none";
      sec.style.width = vw + "px";
      sec.style.marginLeft = -gl + "px";
      sec.style.marginRight = -gr + "px";
      sec.style.paddingLeft = parseFloat(cs.paddingLeft) + gl + "px";
      sec.style.paddingRight = parseFloat(cs.paddingRight) + gr + "px";
    });
    window.dispatchEvent(new Event("ne:layout"));
  };
  apply();
  let t;
  window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(apply, 120); });
}

/* ---------- Homepage region cards: hover reveals a white description panel ----------
   Framer's hover variant shows a "Bottom text" block that isn't in the exported HTML. */
const REGION_BODY = {
  "U.S. Admissions Support": "Strategic guidance shaped by Ivy League training, helping students understand what top schools value.",
  "U.K. Admissions Support": "Expert support for UCAS and Oxbridge, shaping subject depth, statements, and interviews with clarity.",
  "Europe & Global Pathways": "Clear guidance across global systems, aligning requirements so families make confident choices.",
  "Indian Admissions Support": "Focused support for exams and SOPs, navigating India’s competitive timelines with precision.",
};
function initRegionCards() {
  document.querySelectorAll(".framer-7iWAU").forEach((card) => {
    const content = card.querySelector('[data-framer-name="content"]');
    const title = card.querySelector('[data-framer-name="College name"]')?.textContent.replace(/\s+/g, " ").trim();
    const body = REGION_BODY[title];
    if (!content || !body || content.querySelector(".ne-bottom-text")) return;
    const panel = document.createElement("div");
    panel.className = "ne-bottom-text";
    const p = document.createElement("p");
    p.textContent = body;
    panel.append(p);
    content.append(panel);
  });
}

/* Screen readers and AI agents navigate by heading level. Framer's design uses h4 straight after
   an h1 in places (picked for looks), so give visible headings a logical aria-level without
   touching their tags or styling. Re-run when the breakpoint changes. */
function initHeadingLevels() {
  const run = () => {
    let prev = 0;
    document.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach((h) => {
      if (!h.getClientRects().length) return;
      const tag = +h.tagName[1];
      const level = prev ? Math.min(tag, prev + 1) : tag;
      if (level !== tag) h.setAttribute("aria-level", level); else h.removeAttribute("aria-level");
      prev = level;
    });
  };
  run();
  let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(run, 200); });
}

/* Images ahead of the reader. Native lazy-loading (especially Safari's) only starts an image when
   it's almost on screen, so with smooth scrolling pictures popped in late. Here every lazy image in
   the layout that's actually showing starts loading well before it's reached (~2 screens ahead),
   and once the page is idle the rest of the visible layout's images load quietly in the background,
   a few at a time. Copies inside Framer's hidden breakpoint layouts are never loaded. */
function initImagePreload() {
  const shown = (img) => img.getClientRects().length > 0;
  const load = (img) => { if (img.loading === "lazy") { img.decoding = "async"; img.loading = "eager"; } };
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { load(e.target); io.unobserve(e.target); }
  }), { rootMargin: "300% 0px" });
  const pending = () => [...document.querySelectorAll('img[loading="lazy"]')].filter(shown);
  // Framer marks most images "sizes=100vw", so a 350px card fetched a 2048px file. Tell the browser
  // the real size (enough to cover the box at its aspect ratio) before anything downloads.
  const fitSizes = (img) => {
    const ar = +img.dataset.ar, r = img.getBoundingClientRect();
    if (!ar || !r.width || !img.srcset) return;
    const need = Math.ceil(Math.max(r.width, r.height * ar));
    const sizes = need + "px";
    img.sizes = sizes;
    if (img.parentElement.tagName === "PICTURE") img.parentElement.querySelectorAll("source").forEach((s) => (s.sizes = sizes));
  };
  pending().forEach((img) => { fitSizes(img); io.observe(img); });
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 300));
  const trickle = () => {
    const next = pending().slice(0, 4);
    if (!next.length) return;
    next.forEach(load);
    Promise.all(next.map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))).then(() => idle(trickle));
  };
  // Background loading of the rest of the page only on desktop/good connections; on phones the
  // two-screens-ahead loading is enough and doesn't eat into mobile data or bandwidth.
  // Every device (except data-saver / 2G) quietly fetches the rest of the page's photos once the
  // first screen is done, so they're already there when the reader scrolls to them.
  const conn = navigator.connection;
  const slow = conn && (conn.saveData || /(^|-)2g/.test(conn.effectiveType || ""));
  if (!slow) addEventListener("load", () => setTimeout(() => idle(trickle), 300), { once: true });
  let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => pending().forEach((img) => { fitSizes(img); io.observe(img); }), 300); });
}

export function initEffects() {
  initImagePreload();
  initHeadingLevels();
  initRegionCards();
  initFullBleed();
  initCardQuotes();
  initHovers();
  initFloatingLogos();
}
