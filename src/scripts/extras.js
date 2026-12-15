// Component behaviour that Framer's runtime used to provide, rebuilt per component.
import { ease } from "./util.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Mentorship & Admissions cards: fade up to full opacity while in view ---------- */
// Framer: scroll-variant "2" (opacity 0.2) → "1" (opacity 1) when the card is 50% in view.
function initFocusCards() {
  // Framer scroll-target variants: the card whose top has reached the middle of the screen is
  // the active one (opacity 1); every other card sits at 0.2. Past the last card, it stays active.
  const groups = new Map();
  document.querySelectorAll(".framer-BQUxg, .framer-kgZUd").forEach((el) => {
    if (!/opacity:0\.2/.test(el.getAttribute("style") || "")) return;
    el.style.transition = "opacity 0.4s cubic-bezier(0.22, 1, 0.36, 1)";
    const key = el.classList[0];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(el);
  });
  if (!groups.size) return;
  const update = () => {
    const mid = window.innerHeight * 0.5;
    groups.forEach((cards) => {
      const visible = cards.filter((c) => c.offsetParent !== null);
      let active = null;
      visible.forEach((c) => { if (c.getBoundingClientRect().top <= mid) active = c; });
      visible.forEach((c) => (c.style.opacity = c === active ? "1" : "0.2"));
    });
  };
  let ticking = false;
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); } };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  update();
}

/* ---------- Animated illustrations (MP4s that replaced the GIFs) ----------
   Still frame shows first; the video only downloads when it comes near the screen, plays while
   visible, pauses off-screen, and cross-fades in over the still once it is actually playing. */
// Safari is strict about silent autoplay: the video must be muted as a property (not just the
// attribute), inline, actually loaded, and visible. If it still refuses (Low Power Mode, data
// saver, some in-app browsers), swap in an animated GIF, which no browser blocks.
function gifFallback(v) {
  if (v.dataset.neFallback) return;
  v.dataset.neFallback = "1";
  const stem = v.src.split("/").pop().replace(/\.mp4$/, "");
  const img = document.createElement("img");
  img.alt = ""; img.setAttribute("aria-hidden", "true"); img.decoding = "async";
  img.style.cssText = v.style.cssText; img.style.opacity = "1";
  img.onload = () => { v.replaceWith(img); v.dispatchEvent(new Event("ne-started")); img.dispatchEvent(new Event("ne-started", { bubbles: true })); };
  img.src = `/assets/${stem}${v.hasAttribute("data-ne-gif") ? "" : "-fallback"}.gif`;
}
function tryPlay(v) {
  if (v.dataset.neFallback) return;
  v.muted = true; v.defaultMuted = true; v.playsInline = true;
  if (!v.autoplay) v.autoplay = true; // native autoplay, switched on only once it's near the screen
  if (v.preload !== "auto") { v.preload = "auto"; if (v.readyState === 0) v.load(); }
  const p = v.play();
  if (p) p.catch((err) => {
    if (err && err.name === "NotAllowedError") return gifFallback(v);
    v.addEventListener("canplay", () => v.play().catch(() => gifFallback(v)), { once: true });
  });
  clearTimeout(v._neTimer);
  v._neTimer = setTimeout(() => { if (!v.isConnected) return; if (v.currentTime === 0) gifFallback(v); }, 3000);
}

function initGifLoaders() {
  const vids = [...document.querySelectorAll("video[data-ne-gif]")];
  if (!vids.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(({ target: v, isIntersecting }) => (isIntersecting ? tryPlay(v) : v.pause()));
  }, { rootMargin: "600px 0px" });
  vids.forEach((v) => {
    const still = [...v.parentElement.children].find((el) => el !== v);
    // Video sits underneath the still frame, fully visible (Safari won't autoplay a hidden video);
    // the still fades away once frames are actually playing.
    if (still) { v.parentElement.insertBefore(v, still); still.style.transition = "opacity 0.5s ease-in-out"; }
    v.style.opacity = "1";
    const reveal = () => { if (v.currentTime > 0 && still) still.style.opacity = "0"; };
    v.addEventListener("timeupdate", reveal);
    v.parentElement.addEventListener("ne-started", () => { if (still) still.style.opacity = "0"; });
    io.observe(v);
  });
}

/* ---------- FAQ accordion (contact page) ---------- */
const FAQ_OPEN = { "framer-v-1emmyv2": "framer-v-1v2uu27", "framer-v-186fnr6": "framer-v-14jqlnh" };
function initFaq() {
  // Framer FAQ variants: open = red 1px border, answer in EB Garamond 18px, "+" rotates 135° to "×",
  // all on a 0.6s spring with a little bounce.
  const SPRING = "cubic-bezier(0.34, 1.25, 0.64, 1)";
  document.querySelectorAll(".framer-H6rlW").forEach((item) => {
    const closed = Object.keys(FAQ_OPEN).find((c) => item.classList.contains(c));
    if (!closed) return;
    const open = FAQ_OPEN[closed];
    const answer = item.querySelector(".framer-1ugqcai");
    const icon = item.querySelector(".framer-1jxsqtf svg") || item.querySelector("svg");
    item.setAttribute("role", "button");
    item.setAttribute("tabindex", "0");
    item.setAttribute("aria-expanded", "false");
    item.style.cursor = "pointer";
    if (icon) icon.style.transition = `transform 0.6s ${SPRING}`;
    if (answer) answer.style.transition = "opacity 0.35s ease 0.08s";
    let anim;
    const toggle = () => {
      const isOpen = item.classList.contains(open);
      anim?.cancel();
      const h0 = item.offsetHeight;
      item.classList.toggle(open, !isOpen);
      item.classList.toggle(closed, isOpen);
      item.classList.toggle("ne-open", !isOpen);
      item.setAttribute("aria-expanded", String(!isOpen));
      if (answer) answer.style.opacity = isOpen ? "0" : "1";
      if (icon) icon.style.transform = isOpen ? "none" : "rotate(135deg)";
      if (!reduceMotion) {
        const h1 = item.offsetHeight;
        item.style.overflow = "hidden";
        anim = item.animate([{ height: h0 + "px" }, { height: h1 + "px" }], { duration: 600, easing: SPRING });
        anim.onfinish = () => (item.style.overflow = "");
      }
    };
    item.addEventListener("click", toggle);
    item.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
  });
}

/* ---------- "Read more" truncated text (about page) ---------- */
function initReadMore() {
  document.querySelectorAll('div[style*="overflow:hidden;height:"]').forEach((box) => {
    const measure = box.parentElement?.previousElementSibling;
    if (!measure || measure.style.visibility !== "hidden") return;
    const collapsed = box.style.height;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ne-readmore";
    btn.textContent = "Read more";
    btn.setAttribute("aria-expanded", "false");
    box.parentElement.appendChild(btn);
    btn.addEventListener("click", () => {
      const expand = btn.getAttribute("aria-expanded") === "false";
      const from = box.offsetHeight;
      box.style.height = expand ? "auto" : collapsed;
      const to = box.offsetHeight;
      if (!reduceMotion) box.animate([{ height: from + "px" }, { height: to + "px" }], { duration: 300, easing: ease.framerTween });
      btn.textContent = expand ? "Read less" : "Read more";
      btn.setAttribute("aria-expanded", String(expand));
    });
  });
}

/* ---------- Contact form: two steps, then submit to Web3Forms ---------- */
// Submissions are emailed to the address the Web3Forms key was created for
// (contact.notionedu@gmail.com on the old Framer form).
const WEB3FORMS_KEY = "17d85441-441b-45dd-89fe-832c8377d68a";
function initContactForm() {
  const root = document.querySelector(".framer-NRrRJ");
  const form = root?.querySelector("form");
  if (!form) return;
  const step1 = form.querySelector(".framer-2eworr");
  const step2 = form.querySelector(".framer-mgrnj9");
  const back = root.querySelector(".framer-2tq3vn");
  const next = root.querySelector(".framer-4zileu");
  const nextLabel = next.querySelector("p");
  const bars = [root.querySelector(".framer-122lz40"), root.querySelector(".framer-1n9466s")];
  const ORANGE = "rgb(217, 62, 26)", GREY = "rgb(227, 227, 227)";
  let step = 1;

  next.setAttribute("role", "button");
  back.setAttribute("role", "button");
  back.setAttribute("tabindex", "0");

  const fields = (el) => [...el.querySelectorAll("input:not([disabled]), select")];

  // "How did you hear about us?" → Other: a required "please specify" box slides in beside the
  // dropdown on the same line, so the card never changes height.
  const source = form.querySelector('select[name="How did you hear about us?"]');
  if (source) {
    const selWrap = source.parentElement;
    const row = document.createElement("div");
    row.className = "ne-src-row";
    selWrap.before(row);
    row.appendChild(selWrap);
    const otherWrap = document.createElement("div");
    otherWrap.className = form.querySelector('input[name="School"]').parentElement.className + " ne-other";
    otherWrap.innerHTML = '<input type="text" name="Other source" placeholder="Please specify" aria-label="Please specify where you heard about us" class="framer-form-input framer-form-input-empty" disabled>';
    row.appendChild(otherWrap);
    // Framer scopes the input styling (placeholder colour, radius, focus ring…) to the school field's
    // position in the form, so copy those values across to keep the new box identical.
    const ref = getComputedStyle(form.querySelector('input[name="School"]').parentElement);
    for (const prop of ref) if (prop.startsWith("--framer-input")) otherWrap.style.setProperty(prop, ref.getPropertyValue(prop));
    const otherInput = otherWrap.querySelector("input");
    otherInput.addEventListener("input", () => otherInput.classList.toggle("framer-form-input-empty", !otherInput.value));
    const sync = () => {
      const on = source.value === "Other";
      row.classList.toggle("ne-other-on", on);
      otherInput.disabled = !on; otherInput.required = on;
      if (on) setTimeout(() => otherInput.focus(), 250);
    };
    source.addEventListener("change", sync);
  }
  const setDisabled = (el, off) => fields(el).forEach((f) => (f.disabled = off));
  const render = () => {
    const two = step === 2;
    root.classList.toggle("framer-v-f64jez", !two);
    root.classList.toggle("framer-v-19nytf5", two);
    step1.style.opacity = two ? "0" : "1";
    step1.style.pointerEvents = two ? "none" : "";
    step2.style.opacity = two ? "1" : "0";
    step2.style.transform = two ? "none" : "translateX(-50%)";
    step2.style.pointerEvents = two ? "" : "none";
    setDisabled(step1, false);
    back.style.opacity = two ? "1" : "0";
    back.style.pointerEvents = two ? "" : "none";
    back.style.cursor = "pointer";
    nextLabel.textContent = two ? "Submit" : "Next";
    bars[0].style.backgroundColor = two ? GREY : ORANGE;
    bars[1].style.backgroundColor = two ? ORANGE : GREY;
  };
  const valid = (el) => fields(el).every((f) => f.reportValidity());

  next.addEventListener("click", async () => {
    if (step === 1) { if (valid(step1)) { step = 2; render(); step2.querySelector("input")?.focus(); } return; }
    if (!valid(step2)) return;
    if (form.querySelector('[name="botcheck"]')?.checked) return;
    const data = Object.fromEntries(new FormData(form));
    delete data.botcheck;
    if (data["Other source"]) { data["How did you hear about us?"] = "Other: " + data["Other source"]; delete data["Other source"]; }
    nextLabel.textContent = "Sending…";
    next.style.pointerEvents = "none";
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject: "New Enquiry", from_name: "Notion Education website", ...data }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      root.style.minHeight = root.offsetHeight + "px"; // keep the card's size so the page doesn't jump
      form.innerHTML = '<div class="ne-form-done"><h3>Thank you.</h3><p>We’ve received your details and will reach out shortly to schedule your introductory call.</p></div>';
      root.querySelector(".framer-1ahd35h")?.remove();
      root.querySelector(".framer-djdlva")?.remove();
    } catch {
      nextLabel.textContent = "Try again";
      next.style.pointerEvents = "";
      alert("Sorry, something went wrong sending your details. Please email contact.notionedu@gmail.com.");
    }
  });
  back.addEventListener("click", () => { step = 1; render(); });
  form.addEventListener("submit", (e) => { e.preventDefault(); next.click(); });
  form.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); next.click(); } });
  render();
}


/* ---------- Services wheel (admissions page): highlight each segment in turn ---------- */
// Framer component "pie": every 2s the next segment turns orange with a white icon + label,
// and its name shows in the centre.
const BEIGE = "rgb(244, 235, 230)", BRAND = "rgb(217, 62, 26)", LABEL = "rgb(84, 84, 84)";
function inlineUse(svg) {
  svg.querySelectorAll("use").forEach((u) => {
    const def = document.getElementById((u.getAttribute("href") || "").slice(1));
    if (!def) return;
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    [...def.childNodes].forEach((n) => g.appendChild(n.cloneNode(true)));
    g.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    u.replaceWith(g);
  });
}
function initWheels() {
  document.querySelectorAll(".framer-vSIpB").forEach((root) => {
    const svgs = [...root.querySelectorAll("svg")];
    const big = svgs.find((s) => s.getAttribute("data-framer-name") === "Group 3") || svgs[0];
    if (!big) return;
    let ready = false, segs = [], items = [], centre, timer, i = -1;
    const angle = (r, c) => (Math.atan2(r.left + r.width / 2 - c.x, -(r.top + r.height / 2 - c.y)) * 180 / Math.PI + 360) % 360;
    const setup = () => {
      inlineUse(big);
      const br = big.getBoundingClientRect();
      const c = { x: br.left + br.width / 2, y: br.top + br.height / 2 };
      segs = [...big.querySelectorAll("path")].filter((pth) => (pth.getAttribute("fill") || "").replace(/\s/g, "") === BEIGE.replace(/\s/g, ""))
        .map((el) => ({ el, a: angle(el.getBoundingClientRect(), c) })).sort((x, y) => x.a - y.a);
      const labels = [...root.querySelectorAll('[data-framer-component-type="RichTextContainer"]')];
      const icons = svgs.filter((s) => s !== big);
      icons.forEach(inlineUse);
      items = segs.map((sg) => {
        const near = (els) => els.map((el) => ({ el, d: Math.abs(((angle(el.getBoundingClientRect(), c) - sg.a + 540) % 360) - 180) })).sort((x, y) => x.d - y.d)[0]?.el;
        return { seg: sg.el, label: near(labels), icon: near(icons) };
      });
      centre = document.createElement("p");
      centre.className = "ne-wheel-centre";
      centre.style.cssText = `position:absolute;left:${br.left - root.getBoundingClientRect().left + br.width / 2}px;top:${br.top - root.getBoundingClientRect().top + br.height / 2}px;transform:translate(-50%,-50%);width:${br.width * 0.3}px`;
      root.appendChild(centre);
      ready = true;
    };
    // Smooth hand-off: segment colour, label, icon and centre text all ease together.
    const EASE = "0.55s cubic-bezier(0.4, 0, 0.2, 1)";
    const paint = (k) => {
      items.forEach((it, j) => {
        const on = j === k;
        it.seg.style.transition = `fill ${EASE}`;
        it.seg.style.fill = on ? BRAND : BEIGE;
        it.label?.querySelectorAll("p").forEach((pp) => { pp.style.transition = `color ${EASE}`; pp.style.color = on ? "#fff" : LABEL; });
        it.icon?.querySelectorAll("[stroke]").forEach((n) => {
          n.dataset.neStroke ??= n.getAttribute("stroke");
          n.style.transition = `stroke ${EASE}`; n.style.stroke = on ? "#fff" : n.dataset.neStroke;
        });
      });
      const text = [...(items[k].label?.querySelectorAll("p") || [])].map((pp) => pp.textContent.trim()).join(" ");
      centre.style.transition = "opacity 0.25s ease";
      centre.style.opacity = "0";
      setTimeout(() => { centre.textContent = text; centre.style.opacity = "1"; }, 250);
    };
    const STEP = 1500; // was 2000 — client found it a bit slow
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && big.getBoundingClientRect().width > 0) {
        if (!ready) setup();
        if (!timer && !reduceMotion) {
          if (i < 0) { i = 0; paint(0); }
          timer = setInterval(() => { i = (i + 1) % items.length; paint(i); }, STEP);
        }
      } else if (timer) { clearInterval(timer); timer = null; }
    }, { threshold: 0.3 });
    io.observe(root);
  });
}

/* ---------- Background videos (admissions page): play while on screen ---------- */
function initVideos() {
  // Plays like the GIF-style illustrations they are (Framer played them regardless of reduced-motion).
  const vids = [...document.querySelectorAll("video[loop]:not([data-ne-gif])")];
  if (!vids.length) return;
  const io = new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? tryPlay(e.target) : e.target.pause())),
    { rootMargin: "600px 0px" });
  vids.forEach((v) => io.observe(v));
}

export function initPageExtras() {
  initVideos();
  initWheels();
  initFocusCards();
  initGifLoaders();
  initFaq();
  initReadMore();
  initContactForm();
}
