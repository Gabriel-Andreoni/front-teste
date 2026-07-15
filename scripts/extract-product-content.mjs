// Extract structured content from the captured Elementor product pages into
// src/data/product-pages.json, consumed by src/components/pages/ProductPage.astro.
import { readFileSync, writeFileSync } from 'node:fs';
import { load } from 'cheerio';

const PAGES = [
  'decks',
  'pergolados-madeira',
  'playgrounds',
  'espaco-pet',
  'palhas-forracao',
  'casas-na-arvore',
  'quiosques__quiosques-sape',
  'quiosques__quiosques-telha',
  'quiosques__quiosques-palha',
  'quiosques__quiosques-piacava',
];

// Demo/leftover theme content that must not be migrated
const JUNK_TEXT = /Let’s Make a Call|\(123\) 456-7890/;

const out = {};

for (const slug of PAGES) {
  const html = readFileSync(`src/wp/pages/${slug}.html`, 'utf8');
  const $ = load(html);
  $('style,script').remove();

  const page = {
    title: null,
    sideLinks: [],
    heroImage: null,
    intro: [],
    features: [],
    gallery: [],
  };

  // ---- side navigation (first icon-list widget with links)
  $('.elementor-widget-icon-list').first().find('li').each((_, li) => {
    const a = $(li).find('a').first();
    const label = $(li).text().replace(/\s+/g, ' ').trim();
    if (label) page.sideLinks.push({ label, href: a.attr('href') || '#' });
  });

  // ---- galleries: pick the largest unique set
  let best = [];
  $('.envira-gallery-public').each((_, gal) => {
    const items = [];
    $(gal).find('a.envira-gallery-link').each((_, a) => {
      const img = $(a).find('img').first();
      items.push({
        full: $(a).attr('href'),
        thumb: img.attr('src') || $(a).attr('href'),
        alt: (img.attr('alt') || '').trim(),
      });
    });
    if (items.length > best.length) best = items;
  });
  const seen = new Set();
  page.gallery = best.filter((it) => (seen.has(it.full) ? false : (seen.add(it.full), true)));

  // ---- walk widgets in document order for title / hero / intro / features
  let pendingImage = null;
  let pendingHeading = null;
  $('.elementor-widget').each((_, el) => {
    const $el = $(el);
    const type = ($el.attr('data-widget_type') || '').replace('.default', '');
    const $c = $el.find('.elementor-widget-container').first();

    if (type === 'heading') {
      const h = $c.find('h1,h2,h3,h4,h5,h6').first();
      const text = h.text().replace(/\s+/g, ' ').trim();
      if (JUNK_TEXT.test(text) || !text) return;
      const tag = (h.prop('tagName') || '').toLowerCase();
      if (!page.title && tag === 'h2') {
        page.title = text;
      } else if (pendingImage) {
        pendingHeading = text;
      }
      return;
    }

    if (type === 'image') {
      const img = $c.find('img').first();
      const src = img.attr('src');
      if (!src) return;
      const link = $c.find('a').first().attr('href') || '';
      if (link.startsWith('#')) return; // "see gallery" grid banner — replaced by gallery anchor
      if (page.title && !page.heroImage) {
        page.heroImage = { src, alt: (img.attr('alt') || '').trim() };
      } else if (page.heroImage) {
        // flush an unconsumed image (feature without text yet)
        if (pendingImage) page.features.push({ image: pendingImage, heading: pendingHeading, html: '' });
        pendingImage = { src, alt: (img.attr('alt') || '').trim() };
        pendingHeading = null;
      }
      return;
    }

    if (type === 'text-editor') {
      let inner = $c.html()?.trim() || '';
      // inline-only widget content (e.g. a bare <strong> pseudo-heading)
      // still needs paragraph spacing when rendered as prose
      if (inner && !/^<(p|ul|ol|h[1-6]|div|blockquote|figure)\b/i.test(inner)) inner = `<p>${inner}</p>`;
      const text = $c.text().replace(/\s+/g, ' ').trim();
      if (!text || JUNK_TEXT.test(text)) return;
      if (pendingImage) {
        page.features.push({ image: pendingImage, heading: pendingHeading, html: inner });
        pendingImage = null;
        pendingHeading = null;
      } else {
        page.intro.push(inner);
      }
    }
  });
  if (pendingImage) page.features.push({ image: pendingImage, heading: pendingHeading, html: '' });

  out[slug] = page;
}

writeFileSync('src/data/product-pages.json', JSON.stringify(out, null, 2));
console.log(
  Object.entries(out)
    .map(([k, v]) => `${k}: title="${v.title}" side=${v.sideLinks.length} intro=${v.intro.length} features=${v.features.length} gallery=${v.gallery.length} hero=${v.heroImage ? 'y' : 'n'}`)
    .join('\n'),
);
