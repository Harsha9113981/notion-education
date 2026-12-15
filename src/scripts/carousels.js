// "They Got In" testimonial carousels.
// One click = one card: the next card slides in so its left edge lands exactly where the first
// card started. The last step stops when the final card is fully in view.

function clipOf(row) {
  let p = row.parentElement;
  while (p && getComputedStyle(p).overflow === "visible" && getComputedStyle(p).overflowX === "visible") p = p.parentElement;
  return p || row.parentElement;
}

function cardSteps(row) {
  const cards = [...row.children].filter((c) => c.offsetWidth > 0);
  if (cards.length < 2) return [0];
  const clip = clipOf(row);
  const prev = row.style.transform;
  row.style.transition = "none";
  row.style.transform = "none";
  const c = clip.getBoundingClientRect();
  // visual order can differ from DOM order (Framer uses CSS `order`), so sort by position
  const rects = cards.map((el) => el.getBoundingClientRect()).sort((a, b) => a.left - b.left);
  const first = rects[0];
  const last = rects[rects.length - 1];
  row.style.transform = prev;
  void row.offsetWidth; // apply before re-enabling the transition
  row.style.transition = "";
  const inset = Math.max(0, first.left - c.left);
  const maxShift = Math.max(0, last.right - c.left - (c.width - inset));
  const steps = [0];
  for (const r of rects.slice(1)) {
    const shift = Math.min(r.left - first.left, maxShift);
    if (shift > steps[steps.length - 1] + 1) steps.push(shift);
    if (shift >= maxShift) break;
  }
  return steps.map((v) => -Math.round(v));
}

export function initCarousels() {
  document.querySelectorAll(".framer-fkieA").forEach((root) => {
    const row = root.querySelector(".framer-1rv4oq7");
    const left = root.querySelector('[data-framer-name="Nav Arrows"]');
    const right = root.querySelector(".framer-Ara4k");
    if (!row || !right) return;
    let steps = null;
    let i = 0;

    row.style.transition = "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)"; // quick, eased-out: feels instant but readable
    const ease = row.style.transition;
    const setState = (el, active) => {
      if (!el) return;
      el.style.opacity = active ? "1" : "0.5";
      el.style.cursor = active ? "pointer" : "default";
      // Framer's CSS disables clicks on the arrow that's inactive in the first step; manage it here
      el.style.pointerEvents = active ? "auto" : "none";
      el.setAttribute("aria-disabled", String(!active));
    };
    const render = () => {
      if (!steps) { steps = cardSteps(row); row.style.transition = ease; }
      i = Math.min(i, steps.length - 1);
      row.style.transform = `translateX(${steps[i]}px)`;
      setState(left, i > 0);
      setState(right, i < steps.length - 1);
    };
    [left, right].forEach((el, dir) => {
      if (!el) return;
      el.setAttribute("role", "button");
      el.setAttribute("tabindex", "0");
      el.setAttribute("aria-label", dir ? "Next" : "Previous");
      const go = () => {
        if (!steps) { steps = cardSteps(row); row.style.transition = ease; }
        i = Math.max(0, Math.min(steps.length - 1, i + (dir ? 1 : -1)));
        render();
      };
      el.addEventListener("click", go);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    });
    // arrow keys move the carousel when focus is inside it
    root.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); right.click(); }
      if (e.key === "ArrowLeft") { e.preventDefault(); left?.click(); }
    });
    // swipe on touch screens
    let x0 = null;
    root.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    root.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) (dx < 0 ? right : left)?.click();
    });
    // card widths change with the screen size, so re-measure on resize
    let t;
    window.addEventListener("ne:layout", () => { if (!root.offsetParent) return; steps = cardSteps(row); row.style.transition = ease; render(); });
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { if (!root.offsetParent) return; steps = cardSteps(row); row.style.transition = ease; render(); }, 150); });
    if (root.offsetParent) render(); else setState(left, false);
  });
}
