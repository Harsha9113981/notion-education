# notioneducation.com — Astro rebuild

Static rebuild of the Framer site. The markup and CSS come from Framer's published HTML, and the interactions are rewritten in vanilla JS. There's no server code, and it runs on Cloudflare Workers static assets (free tier).

## Run locally

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # → dist/
npm run preview
```

## Structure

| Path | What |
|---|---|
| `src/content/*.json` | Per-page head/CSS/body extracted from the Framer export |
| `src/layouts/Page.astro` | Shared shell: favicons, GA (G-W08F271PQ4, loaded after the page) |
| `src/lib/seo.ts` | One clean set of meta/OG tags + JSON-LD (organisation, breadcrumbs, services, FAQ) per page |
| `src/lib/enhance.ts` | Build-time fixes: landmarks, link labels, lazy/eager images, GIF→MP4, form hints for AI agents |
| `src/lib/eager.json` | Which images are on the first screen per page (regenerate if hero images change) |
| `public/llms.txt` | Plain-language summary of the site for ChatGPT, Claude, Perplexity etc. |
| `public/og/*.jpg` | Link-preview images (WhatsApp, LinkedIn, X) |
| `src/scripts/site.js` | Appear/scroll reveals, tickers, counters, Lenis smooth scroll |
| `src/scripts/nav.js` | Nav colour change on scroll, mobile menu |
| `src/scripts/carousels.js` | "They Got In" carousels |
| `src/scripts/extras.js` | Services wheel, FAQ, read-more, focus cards, contact form |
| `public/assets`, `public/fonts` | Images/videos/fonts, self-hosted (no Framer CDN) |
| `public/_redirects` | Old template blog URLs → `/` |
| `public/_headers` | Security headers + long cache for assets |
| `wrangler.jsonc` | Cloudflare Workers config |

## Before launch

1. **Contact form:** create a free access key at https://web3forms.com with `contact.notionedu@gmail.com`. Paste it into `WEB3FORMS_KEY` in `src/scripts/extras.js`.
2. `npm run build`, then click through every page on `npm run preview`.

## Deploy (Cloudflare)

```bash
npx wrangler@4 login
npm run deploy     # astro build && wrangler deploy
```

This gives a `notion-education.<account>.workers.dev` URL. Test the site there first.

## Domain switch (zero downtime)

1. Cloudflare dashboard → **Add a domain** → `notioneducation.com` → Free plan. Cloudflare copies the existing DNS records. Check that the email (MX/TXT) records are there; they must stay.
   - When it asks about AI crawlers, pick **Do not block** so the site can show up in ChatGPT, Perplexity and Google AI answers.
2. At the domain registrar, replace the nameservers with the two Cloudflare gives you. Wait for the zone to show **Active** (usually under an hour, at most 24h). The Framer site keeps working meanwhile.
3. Workers & Pages → `notion-education` → Settings → Domains & Routes → **Add → Custom domain** → `notioneducation.com`. Cloudflare replaces the old Framer A/CNAME record and issues SSL automatically.
4. www → root: Rules → Redirect Rules → template **"Redirect from WWW to root"** → Deploy. If there's an old `www` CNAME to Framer, delete it first; the template adds the right record.
5. SSL/TLS → Edge Certificates: turn on **Always Use HTTPS**. Leave **Bot Fight Mode** off; it blocks AI agents and Lighthouse.
6. Check: https on both `notioneducation.com` and `www.`, `/blog/page` redirects to `/`, `/sitemap.xml`, `/llms.txt`, and send one test enquiry through the form.
7. Google Search Console: submit `https://notioneducation.com/sitemap.xml`. Do the same in Bing Webmaster Tools; you can import from Search Console in one click, and Bing powers ChatGPT search.
8. Paste a page link into WhatsApp or LinkedIn to check the preview image.
9. Cancel the Framer site plan **only after** all of the above works. Keep it 1–2 days to be safe.

## Editing content

Text lives in `src/content/<page>.json` → `body`. To change copy, search for the sentence and edit it, then run `npm run deploy`.
