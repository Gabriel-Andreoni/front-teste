# MV Quiosques — Astro migration

Static reimplementation of [www.mvquiosques.com.br](https://www.mvquiosques.com.br) (WordPress +
Elementor, "Valla Progression" theme) as an **Astro 7 + React 19 + TypeScript** project. The site
ships no WordPress runtime and no jQuery and builds to a fully static site. All styling is a
**Tailwind CSS v4 design system** (`src/styles/global.css`) built around the original brand
palette (wood tan `#c0956a`, dark brown `#865f37`, cream surfaces) and typography (Roboto,
Roboto Slab, Poppins — self-hosted); the mirrored WordPress/Elementor stylesheets were removed.

## How the site was scraped

1. `scripts` — a crawler (run once, snapshot kept outside the repo) started at the homepage and
   recursively followed every internal link (menus, footer, cards, pagination, breadcrumb, in-content
   links), normalizing URLs and dropping tracking parameters, wp-admin/wp-json/feed endpoints and
   duplicate variants. 223 URLs were processed, 200 unique pages saved.
2. `scripts/extract.mjs` parses the snapshots and emits everything the Astro build consumes:
   - `src/data/*.json` — sitemap, navigation, site metadata, per-page SEO + CSS manifests,
     archive snapshots, Gravity Forms conditional-logic rules;
   - `src/wp/**` — sanitized HTML partials (header, footer, sidebar, WhatsApp button, one partial
     per Elementor page, post bodies and archive excerpts). Sanitizing removes all WordPress
     scripts, decodes Cloudflare-obfuscated e-mails, resolves lazy-load placeholders, statically
     applies Elementor drop caps and rewrites every URL to local paths;
   - `public/assets/**` — local mirror of all images/fonts/icons (1,608 files);
   - `scripts/extract-product-content.mjs` — parses the captured Elementor product pages into
     `src/data/product-pages.json` (title, hero image, intro copy, feature rows, gallery items),
     consumed by `src/components/pages/ProductPage.astro`. `scripts/dump-page.mjs <slug>` prints a
     readable outline of a captured page (used to drive the Tailwind rebuild).
   - Fonts are self-hosted: `src/styles/fonts.css` declares the Poppins/Roboto/Roboto Slab faces
     used by the design, pointing at the mirrored files under `public/assets/**`.

To re-run extraction you need a crawl snapshot; set `SCRATCH` to its location:
`SCRATCH=/path/to/snapshot node scripts/extract.mjs`.

## Install & run

```bash
npm install
npm run dev       # dev server (use `astro dev --background` in this workspace)
npm run build     # production build → dist/ (200 pages + redirects)
npm run preview   # serve the production build
npx astro check   # type checking (0 errors)
```

## Architecture

- `src/styles/global.css` — the Tailwind v4 design system: `@theme` tokens (brand palette, fonts,
  shadows), base styles, component classes (`.btn-*`, `.container-site`, `.section-*`, `.form-*`)
  and legacy WordPress content helpers for raw post HTML (`alignleft`/`aligncenter`, …).
- `src/layouts/BaseLayout.astro` — head/SEO, Tailwind CSS, sticky header, footer, WhatsApp button,
  behaviour scripts.
- `src/layouts/PostLayout.astro` / `ArchiveLayout.astro` — blog templates (banner over featured
  image, prose article via @tailwindcss/typography, sidebar, prev/next navigation, post cards,
  pagination).
- `src/pages/index.astro` — homepage (hero slider, highlights, about, services grid, video band,
  experience band, recent posts, residential/business split).
- `src/pages/[...path].astro` — every other route: 14 pages, 133 posts, 52 archive pages
  (category/tag/author/date + pagination, rebuilt from crawl snapshots so ordering matches the
  original exactly). Content pages map to components in `src/components/pages/`:
  `ProductPage` (the ten product/gallery pages), `QuiosquesPage`, `EmpresaPage`, `ContatoPage`,
  `OrcamentoPage`.
- React islands (`src/components/…`):
  - `navigation/MainNav.tsx` — sticky nav bar (logo, desktop dropdown, mobile accordion drawer,
    ESC-close, scroll shadow).
  - `sections/HeroSlider.tsx` — hero slideshow (7 s autoplay cross-fade, dot navigation, content
    reveal).
- Vanilla behaviour scripts (`src/scripts/`):
  - `interactions.ts` — count-up counters (`[data-counter-to]`), gallery lightbox
    (`a[data-gallery]` + legacy Envira markup in post bodies), YouTube lightbox
    (`[data-video-url]`), form placeholder handling (`form[data-static-form]`).
  - `gform-logic.ts` — Gravity Forms conditional logic for the budget form, driven by the exact
    rule set extracted from the original page.

## Unsupported WordPress functionality / integration TODOs

- **Form submissions.** The contact form (Contact Form 7, POSTed to the WP AJAX endpoint) and the
  budget form (Gravity Forms #2, POST + file upload + reCAPTCHA) are fully recreated visually and
  the budget form's conditional logic works, but there is no backend. Submissions are intercepted
  client-side and show a notice pointing to WhatsApp/phone. Integrate a form backend (e.g.
  Formspree, Netlify Forms, or a small API) in `src/scripts/interactions.ts` (`initForms`).
- **Site search.** The sidebar search form kept its original markup (`GET /?s=`) for visual
  parity but there is no search backend.
- **Comments.** The original had comments disabled/empty; nothing to migrate.
- **RSS feeds** (`/feed/`) were not migrated.
- **reCAPTCHA badge** does not appear (no forms backend).

## Assumptions

- Author/date/category/tag archives were reproduced exactly as crawled (same post order, 10 posts
  per page); they are regenerated from snapshots, not from a query engine.
- Links that were already broken on the source site (see the migration report) were kept as-is.
- Envira galleries render as the same stacked image list the original shows after its JS runs;
  the lightbox is a lightweight replacement for Fancybox.

See `MIGRATION-REPORT.md` for the full inventory.
