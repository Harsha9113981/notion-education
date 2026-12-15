// Navigation: transparent → orange on scroll (desktop), and the phone/tablet menu.

const ORANGE = "rgb(217, 62, 26)";
// Pages whose nav starts transparent ("white" variant in Framer) and turns orange
// once this section reaches the top of the screen.
const SCROLL_TARGET = {
  "/": "#why-choose-us",
  "/student-success": "#sec-2",
  "/contact": "#contact",
};
const MENU = [
  ["Home", "/"],
  ["About Notion", "/about-us"],
  ["Mentorship Programs", "/mentorship-program"],
  ["Admission Support", "/comprehensive-admissions-support"],
  ["Student Success", "/student-success"],
  ["Contact", "/contact"],
];

function initScrollColour() {
  const path = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
  const target = SCROLL_TARGET[path] && document.querySelector(SCROLL_TARGET[path]);
  const desktopNavs = [...document.querySelectorAll('nav[data-framer-name="white"]')];
  if (!target || !desktopNavs.length) return;
  desktopNavs.forEach((n) => (n.style.transition = "background-color 0.3s ease"));
  const update = () => {
    const past = target.getBoundingClientRect().top <= 80;
    desktopNavs.forEach((n) => (n.style.backgroundColor = past ? ORANGE : "rgba(245, 245, 245, 0)"));
  };
  update();
  window.addEventListener("scroll", update, { passive: true });
}

function initMobileMenu() {
  document.querySelectorAll('nav[data-framer-name="Phone-closed"]').forEach((nav) => {
    const burger = nav.querySelector(".framer-uCZu5");
    const row = nav.querySelector(".framer-1u0w9vi");
    if (!burger || !row) return;
    burger.setAttribute("role", "button");
    burger.setAttribute("aria-label", "Open menu");
    burger.setAttribute("aria-expanded", "false");

    const list = document.createElement("div");
    list.className = "ne-mobile-links";
    list.hidden = true;
    MENU.forEach(([label, href]) => {
      const a = document.createElement("a");
      a.href = href;
      a.textContent = label;
      list.appendChild(a);
    });
    row.appendChild(list);

    const toggle = (open) => {
      nav.classList.toggle("ne-open", open);
      list.hidden = !open;
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      document.documentElement.style.overflow = open ? "hidden" : "";
      window.__lenis?.[open ? "stop" : "start"]?.();
    };
    burger.addEventListener("click", () => toggle(!nav.classList.contains("ne-open")));
    burger.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); burger.click(); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("ne-open")) toggle(false); });
  });
}

export function initNav() {
  initScrollColour();
  initMobileMenu();
}
