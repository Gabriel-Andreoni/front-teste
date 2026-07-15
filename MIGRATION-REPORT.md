# Migration report — www.mvquiosques.com.br → Astro

Generated: 2026-07-04

## Crawl

| Metric | Value |
| --- | --- |
| URLs processed (after normalization/dedupe) | 223 |
| Unique pages captured (HTTP 200, HTML) | 200 |
| Non-200 URLs found while crawling | 8 (see "Broken links inherited from the source") |
| External links found (kept as external) | 129 unique origins/paths (`src/data/sitemap.json → externalLinks`) |

## Pages implemented

| Type | Count | Notes |
| --- | --- | --- |
| Elementor pages | 15 | home, empresa, contato, orcamento, decks, pergolados-madeira, playgrounds, espaco-pet, palhas-forracao, quiosques + 4 sub-pages, casas-na-arvore |
| Blog posts | 133 | content collection (`src/content/posts`) |
| Archive pages | 52 | category (14), tag (4), author (16), month (18) incl. pagination — identical post ordering to the source |
| Redirects | 3 | `/projetos/ → /projetos-deck-de-madeira/`, `/quiosques/casas-na-arvore/ → /casas-na-arvore/`, `/quiosques/playgrounds/ → /playgrounds/` (same as origin) |
| **Total routes built** | **200 + 3 redirects** | `npm run build` — all green |

## Skipped URLs and reasons

- `wp-json`, `xmlrpc.php`, `/feed/`, oEmbed endpoints — API/feed endpoints, not user-facing pages.
- `/cdn-cgi/l/email-protection` — Cloudflare artifact; e-mails were decoded into the markup instead.
- Query-string variants and `utm_*`/`fbclid`/`gclid` parameters — normalized away.

## Assets

| Metric | Value |
| --- | --- |
| Assets downloaded (images, fonts, icons, CSS-referenced files) | 1,608 → `public/assets/**` (~600 MB) |
| Stylesheets mirrored (linked CSS incl. self-hosted Google Fonts) | 42 → `public/wp-css/**` |
| Inline style blocks captured (content-deduplicated) | 42 |
| Failed downloads | 7 decorative UIkit SVGs that return 404 **on the source site** (`bdthemes-prime-slider-lite/images/backgrounds/*.svg`); empty placeholder SVGs were generated so no reference is broken |

## Forms found

1. **Contact form** (`/contato/`, Contact Form 7 id 754): nome, e-mail, telefone, mensagem;
   original action `POST /contato/#wpcf7-f754-p28-o1` via CF7 AJAX. Recreated visually; submission
   intercepted with a notice (no backend).
2. **Budget form** (`/orcamento/`, Gravity Forms id 2): personal data, product choice
   (Quiosque/Deck/Pérgola/Playground/Espaço Pet/Palha de Forração), per-product sections with
   image-choice fields, measurements, observations, multi-file upload, reCAPTCHA. Original action
   `POST /orcamento/` (multipart). Conditional show/hide logic (17 rule sets + section cascades)
   was extracted verbatim and reimplemented in `src/scripts/gform-logic.ts`. Submission
   intercepted with a notice (no backend).
3. **Sidebar search** (`GET /?s=`): kept for parity; no search backend.

## Interactive components recreated (no jQuery, no WP runtime)

- Mobile navigation with submenu accordions, ESC-close and slide animations — React island.
- Desktop dropdown menu (CSS hover, superfish replacement) with current-page classes.
- Sticky header ("Sticky Header Effects for Elementor" behaviour: fixed bar after 60 px).
- Hero slideshow ("Prime Slider — dragon" skin, UIkit replacement): 7 s autoplay cross-fade,
  21:9 / min-440 px stage, content reveal — React island.
- Elementor counters (empresa page): count-up on scroll with delimiter formatting.
- Envira gallery lightbox (Fancybox replacement) with keyboard navigation.
- Elementor video lightbox (YouTube, empresa + homepage).
- Gravity Forms conditional logic engine.
- Floating WhatsApp button (wired to wa.me link instead of plugin JS).

## Broken links inherited from the source (left as-is on purpose)

- 404 on origin: `/our-team/`, `/news/`, `/faqs/` (hidden top-bar items), `/_wp_link_placeholder/`,
  `/deck-de-madeira-campinas/`, `/deck-modular-madeira/`, `/manutencao-de-decks/`,
  `/espaco-pet-para-condominio/`, `/parquinho/`, `/pergolado-coberto-com-vidro/`,
  `/playground-e-brinquedos-de-madeira/`.
- Malformed hrefs in post content pointing at the typo'd domain `www.mvquiosque.com.br`
  (missing scheme, so they resolve as relative paths — same behaviour as the original).

## Known visual differences

- No reCAPTCHA badge in the bottom-right corner (forms have no backend).
- The hero slide text reveal approximates the original UIkit parallax with a CSS transition.
- Envira gallery lightbox uses a clean minimal design instead of the Fancybox skin.
- Counters/lightboxes animate with the Web Animations API / CSS rather than jQuery easing —
  differences are in easing curves only.
- Everything else was verified against the original with side-by-side headless-browser
  screenshots at 1366 px and 390 px (home, empresa, contato, orcamento, decks,
  quiosques-sape incl. galleries, blog post, category archive incl. pagination, mobile menu
  open/closed): layout, typography, spacing and colors match; remaining pixel diffs are
  JPEG noise and the items listed above.

## Addendum — 2026-07-05: Tailwind CSS redesign

The mirrored WordPress/Elementor stylesheets (`public/wp-css`, 42 sheets + inline blocks) were
removed and the whole site was restyled with a Tailwind CSS v4 design system built on the original
brand palette and typography. Pages are no longer rendered from captured Elementor markup: content
was extracted into structured data (`src/data/product-pages.json`, `src/data/orcamento-form.json`,
`src/data/services.ts`) and rebuilt as Astro/React components with Tailwind classes. Blog post
bodies keep their original WordPress HTML, styled via `@tailwindcss/typography`. Layout, spacing
and component design are therefore a modernized interpretation of the original, not a pixel copy;
the demo/placeholder client-logo strips and the sape page's leftover theme demo widget were
dropped. Route inventory (200 pages + 3 redirects), SEO metadata, archive ordering and the budget
form's conditional logic are unchanged.
