# Muhammad Aakif — Portfolio

A personal portfolio for **Muhammad Aakif** — website designer, app developer and AI builder from Rawalpindi, Pakistan.

Built with **Next.js 16 (App Router)**, **React 19**, **TypeScript** and hand-written CSS (no UI kit), exported as a fully static site. Fonts are self-hosted, the portrait ships as AVIF/WebP with a JPG fallback, and every project preview is hand-built in HTML/CSS — so the page loads fast and makes no external requests.

## Highlights

- **Obsidian design system** — black obsidian bed, graphite slabs, silver type and one champagne-gold accent; Instrument Sans + Instrument Serif + Geist Mono, with Noto Nastaliq Urdu for the Urdu lines. Sections sit as inset rounded slabs with ghost index numerals and pointer-tracked 3D tilt.
- **Three live products** — DukaanWhats, KaamHoGaya.pk and Financify Pro, each with a bespoke miniature UI preview, expandable highlights, tech stack and a link to the live site.
- **Sections** — Hero with portrait, marquee, Selected Work, About (bilingual), Services (6 cards + FAQ accordion), Journey & toolkit, Contact with working form, Footer.
- **Contact form** — validates on the client (with inline errors and a honeypot), then POSTs to [FormSubmit](https://formsubmit.co) AJAX, which emails **aakifhabib8844@gmail.com**. If delivery fails, visitors get a one-click fallback to email or WhatsApp — never a silent failure.
- **Details** — sticky header with scroll-spy and mobile menu, scroll-reveal motion (respects `prefers-reduced-motion`), SEO metadata, Open Graph/Twitter tags, JSON-LD (`Person`, `WebSite`, `ProfilePage`, projects, `FAQPage`), `sitemap.xml`, `robots.txt` and an SVG favicon.

## Contact form — one-time activation

FormSubmit requires the recipient address to be activated once:

1. Open the live site and submit the contact form with a real message.
2. Check the **aakifhabib8844@gmail.com** inbox (including Spam / Promotions) for an email from FormSubmit and click **Activate Form**.
3. Future submissions go straight to the inbox; `Reply` answers the visitor directly.

Until activation, the form shows an honest error with the direct email and WhatsApp fallback. To change the recipient, update `FORM_ENDPOINT` in `components/ContactForm.tsx` and the address in `lib/content.ts`. After activation FormSubmit can also give you a random alias so the raw address is not in the page source.

## Edit the content

Almost everything — bio, facts, services, projects, journey, stats, contact details — lives in **`lib/content.ts`**. Layout is in `components/`, styles in `app/globals.css`, and the portrait in `public/aakif.{jpg,webp,avif}`.

## Local development

Requires Node 20.9+.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static export to ./out
npm run lint
npm run typecheck
```

Preview the exported site with `npx serve out`.

## Deploy

- **Vercel** — import `aakifhabib/My-Portfolio`; the Next.js preset works as-is (`output: "export"` is detected). Optionally set `NEXT_PUBLIC_SITE_URL` (for example `https://stackcraftstudios.vercel.app`) so canonical/OG/sitemap URLs match the production domain. Default: `https://stackcraftstudios.vercel.app`.
- **Any static host** — upload the `out/` folder.

## Structure

```
app/
  layout.tsx        metadata, JSON-LD, font preloads, MotionProvider
  page.tsx          section composition
  fonts.css         @font-face rules for the hand-subset fonts in public/fonts
  globals.css       design tokens + all styling
  icon.svg          favicon
  robots.ts, sitemap.ts
components/
  Header, Hero, HeroBackdrop, Marquee, Work, Previews, About, Services, Faq, Journey, Contact, ContactForm, CopyButton, Footer
  HoloCard, ScrollFX, MotionProvider (client interactions), icons.tsx
lib/
  content.ts        all copy and data
  site.ts           canonical site URL
  hero-shader/      GLSL for the WebGL hero backdrop
public/
  aakif.jpg / .webp / .avif
  fonts/            woff2 subsets (generated with scripts/subset-fonts.py)
scripts/
  subset-fonts.py   re-subset the fonts after copy changes
```

Fonts are subset to the glyphs the site actually renders. After changing visible copy, re-run
`pip install fonttools brotli && python3 scripts/subset-fonts.py` and commit the refreshed files in `public/fonts/`.
