// Notion Education — site interactions.
// The markup is Framer's pre-rendered HTML; this file replaces the parts of Framer's
// runtime the site actually uses (load/scroll animations, ticker, counters, smooth scroll).
import Lenis from "lenis";
import { initNav } from "./nav.js";
import { initCarousels } from "./carousels.js";
import { initPageExtras } from "./extras.js";
import { initEffects } from "./effects.js";
import { ease } from "./util.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- helpers ---------- */

/** Keep only percentage translates from a Framer inline transform (e.g. translateX(-50%) centring). */
export function restingTransform(t) {
  if (!t || t === "none") return "none";
  const keep = (t.match(/translate[XY]?\([^)]*%[^)]*\)/g) || []).join(" ");
  return keep || "none";
}

function isVisible(el) {
  return el.offsetParent !== null || getComputedStyle(el).position === "fixed";
}

/* ---------- 1. on-load appear animations (navigation etc.) ---------- */
function initAppear() {
  // The animations themselves are CSS keyframes rendered into the page head (see Page.astro),
  // so they run from the first paint. Nothing to do here.
}

/* ---------- 2. scroll-in reveals ---------- */
// Framer renders elements that animate in with their start state inline (opacity 0 + offset).
const SKIP = ".framer-mgrnj9, .framer-1ugqcai, [data-ne-skip-reveal]";
function initReveals() {
  const els = [...document.querySelectorAll('[style*="opacity:"]')].filter((el) => {
    if (el.matches("ul, img, video") || el.closest(SKIP) || el.hasAttribute("data-framer-appear-id")) return false;
    const s = el.getAttribute("style");
    const hidden = /opacity:0(\.0+1)?(;|$)/.test(s) && (/will-change:transform/.test(s) || /transform:translate/.test(s));
    const offset = /will-change:transform/.test(s) && /transform:translate[XY]?\(-?[\d.]+px\)/.test(s); // slides in without fading
    return hidden || offset;
  });
  if (reduceMotion) { els.forEach((el) => { el.style.opacity = "1"; el.style.transform = restingTransform(el.style.transform); }); return; }
  // Elements that slide in from outside a clipping box (e.g. the acceptance-rate bars on phones,
  // which start fully hidden at -92px inside a 67px-wide track) never "intersect" on their own,
  // so they're watched through their parent instead.
  const watch = new Map();
  els.forEach((el) => {
    const s = el.getAttribute("style");
    const slideOnly = !/opacity:0(\.0+1)?(;|$)/.test(s);
    const trigger = slideOnly && el.parentElement ? el.parentElement : el;
    if (!watch.has(trigger)) watch.set(trigger, []);
    watch.get(trigger).push(el);
  });
  const play = (el, delay) => {
    const from = el.style.transform || "none";
    const o0 = parseFloat(el.style.opacity || "0");
    el.animate([{ opacity: o0, transform: from }, { opacity: 1, transform: restingTransform(from) }],
      { duration: 800, delay, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" })
      .finished.then(() => { el.style.opacity = "1"; el.style.transform = restingTransform(from); });
  };
  const io = new IntersectionObserver((entries) => {
    let n = 0; // elements entering in the same frame cascade in, ~90ms apart (like Framer's staggered rows)
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const delay = Math.min(n++, 5) * 70;
      (watch.get(e.target) || []).forEach((el) => play(el, delay));
    });
  }, { threshold: 0.05, rootMargin: "0px 0px 5% 0px" }); // starts just before it scrolls into view
  watch.forEach((_, trigger) => io.observe(trigger));
}

/* ---------- 3. logo ticker ---------- */
function initTickers() {
  document.querySelectorAll("ul").forEach((ul) => {
    const items = [...ul.children].filter((li) => li.classList.contains("ticker-item"));
    if (!items.length) return;
    const wrap = ul.parentElement;
    ul.style.opacity = "1";
    ul.style.transform = "none";
    ul.style.width = "max-content";
    const setup = () => {
      if (!isVisible(ul) || ul.dataset.neTicker) return;
      ul.dataset.neTicker = "1";
      const gap = parseFloat(getComputedStyle(ul).columnGap) || 10;
      const setWidth = items.reduce((w, li) => w + li.getBoundingClientRect().width + gap, 0);
      // duplicate the set until it covers twice the visible width, so the loop is seamless
      let copies = Math.max(1, Math.ceil((wrap.clientWidth * 2) / setWidth));
      for (let c = 0; c < copies; c++) items.forEach((li) => { const k = li.cloneNode(true); k.setAttribute("aria-hidden", "true"); ul.appendChild(k); });
      if (reduceMotion) return;
      const speed = 100; // px per second (Framer ticker velocity)
      ul.animate([{ transform: "translateX(0)" }, { transform: `translateX(${-setWidth}px)` }],
        { duration: (setWidth / speed) * 1000, iterations: Infinity, easing: "linear" });
    };
    setup();
    window.addEventListener("resize", setup);
  });
}

/* ---------- 4. number counters ---------- */
const COUNTERS = { "framer-534w1f-container": { end: 4, speed: 150 }, "framer-19b3tof-container": { end: 93, speed: 20 } };
function initCounters() {
  Object.entries(COUNTERS).forEach(([cls, cfg]) => {
    document.querySelectorAll("." + cls + " span").forEach((span) => {
      if (reduceMotion) { span.textContent = String(cfg.end); return; }
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        let n = 0;
        const id = setInterval(() => { n += 1; span.textContent = String(n); if (n >= cfg.end) clearInterval(id); }, cfg.speed);
      }, { threshold: 0.4 });
      io.observe(span);
    });
  });
}

/* ---------- 5. smooth scroll (Framer "Smooth Scroll", intensity 15) ---------- */
function initSmoothScroll() {
  if (reduceMotion || window.matchMedia("(pointer: coarse)").matches) return;
  // Same feel as Framer's "Smooth Scroll" component used on the live site (intensity 15 → 1.5s glide)
  const lenis = new Lenis({ duration: 1.5, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
  const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  window.__lenis = lenis;
}

// Run the setup steps as separate short tasks (yielding to the browser in between), so the page
// stays responsive while it boots instead of freezing for one long block.
const yieldToMain = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
async function boot() {
  for (const step of [initAppear, initNav, initReveals, initTickers, initCounters, initCarousels, initPageExtras, initEffects, initSmoothScroll]) {
    step();
    await yieldToMain();
  }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
