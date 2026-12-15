import { existsSync } from "node:fs";
import { join } from "node:path";
import imgmeta from "./imgmeta.json";

// Build-time fixes to the Framer markup for accessibility, AI agents and loading speed.
// Purely additive (attributes only), so the design is untouched.

const FIELD_HINTS: Record<string, [string, string]> = {
  "First Name": ["given-name", "Student's (or parent's) first name"],
  "Last Name": ["family-name", "Last name"],
  Email: ["email", "Email address we can reply to"],
  "Phone number": ["tel", "Phone number with country code, e.g. +91 98765 43210"],
  School: ["organization", "Name of the student's current school"],
  "Year of Graduation": ["off", "Year the student finishes high school"],
  "How did you hear about us?": ["off", "How the family heard about Notion Education"],
};

export function enhanceBody(body: string, eager: Set<number>, priority: Set<number>, sizesMap: Record<string, string> = {}) {
  let b = body;

  // One <main> landmark for screen readers and agents.
  b = b.replace('<div id="main">', '<div id="main" role="main">');

  // Logo links are image-only: give them a name.
  b = b.replace(/(<a\b[^>]*data-framer-name="Logo"(?![^>]*aria-label)[^>]*)>/g, '$1 aria-label="Notion Education home">');

  // Contact form: WebMCP declarative tool + autocomplete hints so browsers and AI agents can fill it reliably.
  b = b.replace(/<form class="framer-27pk9b"/, '<form toolname="book_free_consultation" tooldescription="Request a free admissions consultation with Notion Education. Collects the student\'s name, email, phone, school, graduation year and how they heard about us." class="framer-27pk9b"');
  b = b.replace(/<(input|select)\b([^>]*?)name="([^"]+)"/g, (m, tag, pre, name) => {
    const hint = FIELD_HINTS[name];
    if (!hint || /autocomplete=/.test(m)) return m;
    return `<${tag}${pre}name="${name}" autocomplete="${hint[0]}" toolparamdescription="${hint[1]}"`;
  });
  b = b.replace('placeholder="jane@framer.com"', 'placeholder="jane@example.com"');
  // Every field is required (client wants no half-filled enquiries): email was optional in Framer.
  b = b.replace('<input type="email" name="Email"', '<input type="email" required name="Email"');
  // Red asterisk after every field label in the form.
  b = b.replace(/(<label class="framer-[\w-]+" data-framer-name="[^"]*"><div [^>]*data-framer-component-type="RichTextContainer"[^>]*><p [^>]*>)([^<]+)(<\/p>)/g,
    '$1$2<span class="ne-req" aria-hidden="true">&nbsp;*</span>$3');

  // Animated GIF illustrations (≈18 MB on the mentorship page) → MP4 on the same white background
  // (≈1.3 MB total). The visible copy becomes a still frame; the hidden copy is a video that
  // extras.js plays when it scrolls into view and cross-fades in, exactly like the GIF loader did.
  b = b.replace(/<img src="\/assets\/([\w-]+)\.gif" alt="Animated GIF" style="([^"]*)">/g, (m, stem, style) =>
    /opacity:1/.test(style)
      ? `<img src="/assets/${stem}-still.webp" alt="" style="${style}">`
      : `<video data-ne-gif src="/assets/${stem}.mp4" poster="/assets/${stem}-still.webp" muted loop playsinline preload="none" aria-hidden="true" style="${style}"></video>`);

  // (Framer "stretch" images keep object-fit: fill — the designer framed the region-card photos that way.)

  // Add the 1536px step to every srcset that jumps 1024 → 2048.
  b = b.replace(/\/assets\/([\w-]+)-2048\.webp 2048w/g, "/assets/$1-1536.webp 1536w, /assets/$1-2048.webp 2048w");

  // Admissions page illustrations were transparent WebM (VP9 alpha), which Safari/iOS can't play,
  // so they stayed blank there. Same animation as H.264 MP4 on the white card: works everywhere, ~4x smaller.
  b = b.replace(/(<video\b[^>]*src="\/assets\/[\w-]+)\.webm"/g, '$1.mp4"');
  // Videos don't autoplay from the HTML (that made phones download all 8 at once, including the
  // hidden desktop copies); extras.js switches autoplay on as each one nears the screen.
  b = b.replace(/<video\b([^>]*?)\sautoplay\b/g, "<video$1");
  b = b.replace(/(<video\b[^>]*?)\spreload="[^"]*"/g, "$1").replace(/<video\b/g, '<video preload="none"');

  // Cap images at the 2048px version. "sizes" says 100vw for many of these, so Retina screens were
  // picking the untouched originals (3000–4000px PNGs, 2–3 MB each): ~16 MB on the home page alone.
  b = b.replace(/srcset="([^"]*)"/g, (m, set: string) => {
    if (!/-2048\.webp 2048w/.test(set)) return m;
    const kept = set.split(/,\s*/).filter((e) => { const w = +(e.match(/ (\d+)w$/)?.[1] || 0); return w <= 2048; });
    return `srcset="${kept.join(", ")}"`;
  });
  b = b.replace(/(<img\b[^>]*srcset="[^"]*\/assets\/([\w-]+)-2048\.webp 2048w"[^>]*?)\ssrc="\/assets\/\2\.(?:png|jpe?g|webp)"/g, '$1 src="/assets/$2-2048.webp"');
  b = b.replace(/(<img\b[^>]*?)\ssrc="\/assets\/([\w-]+)\.(?:png|jpe?g|webp)"([^>]*srcset="[^"]*\/assets\/\2-2048\.webp 2048w")/g, '$1 src="/assets/$2-2048.webp"$3');

  // Footer texture → low-res shading image + CSS grain layer (see .ne-grain in site.css).
  b = b.replace(/<img\b([^>]*)\/assets\/9nfBhgMbn8O0N5Ebjj6VGHM6g[^>]*>/g, (m) =>
    m.replace(/\s(?:srcset|sizes)="[^"]*"/g, "").replace(/\ssrc="[^"]*"/, ' src="/assets/9nfBhgMbn8O0N5Ebjj6VGHM6g-coarse.webp"') + '<span class="ne-grain" aria-hidden="true"></span>');

  // Aspect ratio for the right-size fetch (effects.js), plus a tiny blurred preview behind big photos
  // so a section never sits empty while its photo downloads.
  const META = imgmeta as Record<string, { ar: number; lqip?: string }>;
  b = b.replace(/<img\b([^>]*)>/g, (m, attrs: string) => {
    const stem = attrs.match(/\/assets\/([\w]+?)(?:-\d+)?\.(?:webp|png|jpe?g)/)?.[1];
    const info = stem && META[stem];
    if (!info) return m;
    let a = attrs + ` data-ar="${info.ar}"`;
    // Blurred previews were removed: on slow connections they looked like broken, "lagging" photos.
    if (false && info.lqip) a = a.replace(/style="([^"]*)"/, (_s, st) => `style="${st};background:url(${info.lqip}) center/cover no-repeat"`);
    return `<img${a}>`;
  });

  // AVIF where it's much smaller (made by tools/avif.py): the transparent illustrations shrink 5–10x
  // at no visible difference. Wrapped in <picture> with display:contents so layout is untouched;
  // browsers without AVIF ignore the <source> and keep using the WebP/PNG.
  const ASSETS = join(process.cwd(), "public", "assets");
  const avifOf = (u: string) => {
    const m = u.match(/^\/assets\/([\w-]+)\.(?:webp|png|jpe?g)$/);
    return m && !m[1].endsWith("-still") && existsSync(join(ASSETS, m[1] + ".avif")) ? `/assets/${m[1]}.avif` : null;
  };
  b = b.replace(/<img\b([^>]*)>/g, (m, attrs: string) => {
    const srcset = attrs.match(/\ssrcset="([^"]*)"/)?.[1];
    const sizes = attrs.match(/\ssizes="([^"]*)"/)?.[1];
    let set: string | null;
    if (srcset) {
      const parts = srcset.split(/,\s*/).map((e) => { const [u, w] = e.trim().split(/\s+/); const a = avifOf(u); return a ? `${a} ${w}` : null; });
      set = parts.every(Boolean) ? parts.join(", ") : null;
    } else {
      const src = attrs.match(/\ssrc="([^"]*)"/)?.[1];
      set = src ? avifOf(src) : null;
    }
    if (!set) return m;
    return `<picture style="display:contents"><source type="image/avif" srcset="${set}"${sizes ? ` sizes="${sizes}"` : ""}>${m}</picture>`;
  });

  // Images: only the ones visible in the first screen (at any breakpoint) load eagerly;
  // the largest of those gets fetchpriority=high. Everything else (including the copies inside
  // Framer's hidden breakpoint variants) waits until it's near the viewport.
  let i = -1;
  b = b.replace(/<img\b([^>]*)>/g, (m, attrs: string) => {
    i++;
    let a = attrs.replace(/\s+loading="[^"]*"/, "").replace(/\s+fetchpriority="[^"]*"/, "");
    if (eager.has(i)) a += priority.has(i) ? ' fetchpriority="high"' : "";
    else a += ' loading="lazy"';
    // Real rendered width per breakpoint (measured by tools/sizes.py) so the browser picks the
    // right file up front, without waiting for scripts.
    const sz = sizesMap[String(i)];
    if (sz && /\ssrcset=/.test(a)) a = /\ssizes="/.test(a) ? a.replace(/\ssizes="[^"]*"/, ` sizes="${sz}"`) : a + ` sizes="${sz}"`;
    return `<img data-i="${i}"${a}>`;
  });
  // Keep each AVIF <source> in step with its <img>.
  b = b.replace(/(<source type="image\/avif" srcset="[^"]*")(?: sizes="[^"]*")?>(<img\b[^>]*?\ssizes="([^"]*)")/g, '$1 sizes="$3">$2');
  return b;
}
