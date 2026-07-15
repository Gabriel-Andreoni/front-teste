#!/usr/bin/env node
/**
 * Extraction pipeline: parses the crawled WordPress HTML snapshots and emits
 * structured data, HTML partials, CSS and a local asset mirror for the Astro site.
 *
 * Input:  crawl snapshot dir (SCRATCH/pages/*.html + crawl-results.json)
 * Output: src/data/*.json, src/wp/**, src/content/posts/*.json, public/assets/**, public/wp-css/**
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'fs';
import { createHash } from 'crypto';
import { dirname, join } from 'path';
import * as cheerio from 'cheerio';

const SCRATCH = process.env.SCRATCH || '/tmp/claude-1000/-var-home-zeeto-code-codered-new-mvquiosques-com-br/23785459-f82d-40e9-b159-9bed9c21232e/scratchpad';
const PAGES_DIR = join(SCRATCH, 'pages');
const ROOT = new URL('..', import.meta.url).pathname;
const ORIGIN = 'https://www.mvquiosques.com.br';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const out = (p) => join(ROOT, p);
const write = (p, c) => { mkdirSync(dirname(out(p)), { recursive: true }); writeFileSync(out(p), c); };
const hash8 = (s) => createHash('sha1').update(s).digest('hex').slice(0, 8);

// ---------------------------------------------------------------------------
// Asset registry: original URL -> local public path
// ---------------------------------------------------------------------------
const assets = new Map();
function localAssetPath(u) {
  // /wp-content/uploads/2022/02/x.png -> /assets/uploads/2022/02/x.png
  let p = new URL(u, ORIGIN).pathname;
  p = p.replace(/^\/wp-content\//, '/assets/').replace(/^\/wp-includes\//, '/assets/wp-includes/');
  if (!p.startsWith('/assets/')) p = '/assets/misc' + p;
  return p.replace(/[^a-zA-Z0-9/._@-]/g, '_');
}
function registerAsset(u) {
  try {
    const abs = new URL(u, ORIGIN);
    if (!abs.hostname.includes('mvquiosques.com.br')) return null;
    if (!/\/(wp-content|wp-includes)\//.test(abs.pathname)) return null;
    const clean = abs.origin + abs.pathname; // drop ?ver=
    const local = localAssetPath(clean);
    assets.set(clean, local);
    return local;
  } catch { return null; }
}

// ---------------------------------------------------------------------------
// URL rewriting helpers
// ---------------------------------------------------------------------------
function rewriteUrl(raw) {
  if (!raw) return raw;
  const t = raw.trim();
  if (t.startsWith('data:') || t.startsWith('#') || t.startsWith('mailto:') || t.startsWith('tel:')) return raw;
  let abs;
  try { abs = new URL(t, ORIGIN); } catch { return raw; }
  if (!abs.hostname.includes('mvquiosques.com.br')) return raw; // external: keep
  if (/\/(wp-content|wp-includes)\//.test(abs.pathname)) {
    const local = registerAsset(t);
    return local || raw;
  }
  // internal page link -> path only
  let path = abs.pathname;
  if (!path.match(/\.\w+$/) && !path.endsWith('/')) path += '/';
  return path + abs.search + abs.hash;
}
function rewriteSrcset(v) {
  return v.split(',').map(part => {
    const [u, d] = part.trim().split(/\s+/);
    return [rewriteUrl(u), d].filter(Boolean).join(' ');
  }).join(', ');
}
function rewriteCssUrls(css) {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, u) => {
    if (u.startsWith('data:') || u.startsWith('#')) return m;
    const r = rewriteUrl(u);
    return `url(${q}${r}${q})`;
  });
}
const decodeCfEmail = (hex) => {
  const key = parseInt(hex.slice(0, 2), 16);
  let s = '';
  for (let i = 2; i < hex.length; i += 2) s += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  return s;
};

// ---------------------------------------------------------------------------
// HTML sanitation on a cheerio fragment
// ---------------------------------------------------------------------------
function sanitize($, $root) {
  $root.find('script').remove();
  // Cloudflare email obfuscation (spans and anchors)
  $root.find('.__cf_email__').each((_, el) => {
    const $el = $(el);
    const email = decodeCfEmail($el.attr('data-cfemail') || '');
    if (el.tagName === 'a') {
      $el.removeClass('__cf_email__').removeAttr('data-cfemail').attr('href', `mailto:${email}`).text(email);
    } else {
      $el.replaceWith($('<span></span>').text(email));
    }
  });
  $root.find('a[href^="/cdn-cgi/l/email-protection"]').each((_, el) => {
    $(el).attr('href', 'mailto:mvquiosques@mvquiosques.com.br');
  });
  // Envira lazy images: swap in the real source the plugin would load and
  // drop the base64 placeholder srcset that would otherwise win
  $root.find('img[data-envira-src]').each((_, el) => {
    const $el = $(el);
    $el.attr('src', $el.attr('data-envira-src'));
    $el.removeAttr('data-envira-src');
  });
  $root.find('img.envira-lazy, img.envira-gallery-image').each((_, el) => {
    const $el = $(el);
    // placeholder srcset and the plugin's mixed-descriptor srcset both
    // distort the intrinsic size — the plain src is the correct source
    $el.removeAttr('srcset');
    $el.removeAttr('data-safe-src');
    $el.removeAttr('data-envira-srcset');
  });
  // lazyload images (Smush)
  $root.find('img').each((_, el) => {
    const $el = $(el);
    const ds = $el.attr('data-src');
    if (ds) { $el.attr('src', ds); $el.removeAttr('data-src'); }
    const dss = $el.attr('data-srcset');
    if (dss) { $el.attr('srcset', dss); $el.removeAttr('data-srcset'); }
    const cls = ($el.attr('class') || '').replace(/\blazyload\b/, 'lazyloaded').trim();
    if (cls) $el.attr('class', cls);
    if (!$el.attr('loading')) $el.attr('loading', 'lazy');
    for (const attr of ['src']) {
      const v = $el.attr(attr);
      if (v) $el.attr(attr, rewriteUrl(v));
    }
    const ss = $el.attr('srcset');
    if (ss) $el.attr('srcset', rewriteSrcset(ss));
  });
  // lazy background images
  $root.find('[data-bg-image]').each((_, el) => {
    const $el = $(el);
    const v = ($el.attr('data-bg-image') || '').replace(/&#0?39;/g, "'");
    const m = v.match(/url\(['"]?([^'")]+)['"]?\)/);
    if (m) {
      const local = rewriteUrl(m[1]);
      const style = ($el.attr('style') || '').replace(/background-image\s*:\s*[^;]+;?/, '');
      $el.attr('style', `${style}background-image:url('${local}');`.replace(/^;/, ''));
    }
    $el.removeAttr('data-bg-image');
    const cls = ($el.attr('class') || '').replace(/\blazyload\b/, 'lazyloaded').trim();
    if (cls) $el.attr('class', cls); else $el.removeAttr('class');
  });
  // Elementor drop caps are wrapped by frontend JS at runtime; do it statically
  $root.find('.elementor-drop-cap-yes').each((_, widget) => {
    const $p = $(widget).find('.elementor-widget-container > p').first();
    const node = $p.contents().first()[0];
    if (!node || node.type !== 'text') return;
    const text = node.data || '';
    const m = text.match(/^\s*(\S)/);
    if (!m) return;
    const rest = text.slice(text.indexOf(m[1]) + 1);
    $(node).replaceWith(
      `<span class="elementor-drop-cap"><span class="elementor-drop-cap-letter">${m[1]}</span></span>` + rest,
    );
  });
  // Gravity Forms hides the wrapper until its theme JS runs; show it statically
  $root.find('.gform_wrapper').each((_, el) => {
    const style = ($(el).attr('style') || '').replace(/display\s*:\s*none;?/, '').trim();
    if (style) $(el).attr('style', style); else $(el).removeAttr('style');
  });
  // generic href/src/style rewrite
  $root.find('[href]').each((_, el) => $(el).attr('href', rewriteUrl($(el).attr('href'))));
  $root.find('[src]').each((_, el) => $(el).attr('src', rewriteUrl($(el).attr('src'))));
  $root.find('[srcset]').each((_, el) => $(el).attr('srcset', rewriteSrcset($(el).attr('srcset'))));
  $root.find('[style*="url("]').each((_, el) => $(el).attr('style', rewriteCssUrls($(el).attr('style'))));
}

// ---------------------------------------------------------------------------
// Load crawl results
// ---------------------------------------------------------------------------
const crawl = JSON.parse(readFileSync(join(SCRATCH, 'crawl-results.json'), 'utf8'));
const files = readdirSync(PAGES_DIR).filter(f => f.endsWith('.html'));
const fileToUrl = new Map();
for (const r of crawl.results) if (r.file) fileToUrl.set(r.file, r.finalUrl || r.url);

// ---------------------------------------------------------------------------
// Extract SEO meta from head
// ---------------------------------------------------------------------------
function extractSeo($) {
  const meta = (sel) => $(`meta[${sel}]`).attr('content') || null;
  const jsonld = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try { jsonld.push(JSON.parse($(el).text())); } catch {}
  });
  return {
    title: $('title').first().text().trim(),
    description: meta('name="description"'),
    robots: meta('name="robots"'),
    canonical: (() => { const c = $('link[rel="canonical"]').attr('href'); return c ? rewriteUrl(c) : null; })(),
    ogTitle: meta('property="og:title"'),
    ogDescription: meta('property="og:description"'),
    ogImage: (() => { const v = meta('property="og:image"'); return v ? rewriteUrl(v) : null; })(),
    ogType: meta('property="og:type"'),
    twitterCard: meta('name="twitter:card"'),
    twitterTitle: meta('name="twitter:title"'),
    twitterDescription: meta('name="twitter:description"'),
    twitterImage: (() => { const v = meta('name="twitter:image"'); return v ? rewriteUrl(v) : null; })(),
    jsonld,
  };
}

// ---------------------------------------------------------------------------
// Style blocks: content-addressed dedupe
// ---------------------------------------------------------------------------
const styleFiles = new Map(); // hash -> {file, content, count}
function collectStyles($) {
  const list = [];
  $('style').each((_, el) => {
    const id = ($(el).attr('id') || 'style').replace(/-inline-css$/, '');
    let css = $(el).text();
    if (!css.trim()) return;
    if (id === 'wp-emoji-styles' ) return; // emoji styles not needed
    css = rewriteCssUrls(css);
    const h = hash8(css);
    if (!styleFiles.has(h)) styleFiles.set(h, { file: `/wp-css/blocks/${id}-${h}.css`, content: css, count: 0 });
    const entry = styleFiles.get(h);
    entry.count++;
    if (!list.includes(entry.file)) list.push(entry.file);
  });
  return list;
}

// ---------------------------------------------------------------------------
// Linked stylesheets (union across pages, homepage order first)
// ---------------------------------------------------------------------------
const linkedCss = new Map(); // clean url -> local file
function collectLinkedCss($) {
  const list = [];
  $('link[rel="stylesheet"]').each((_, el) => {
    let href = $(el).attr('href') || '';
    if (href.startsWith('//')) href = 'https:' + href;
    let abs; try { abs = new URL(href, ORIGIN); } catch { return; }
    if (abs.hostname === 'fonts.googleapis.com') {
      const key = 'google-fonts:' + abs.search;
      if (!linkedCss.has(key)) linkedCss.set(key, { url: abs.toString(), local: `/wp-css/google-fonts-${hash8(abs.toString())}.css`, google: true });
      list.push(linkedCss.get(key).local);
      return;
    }
    if (!abs.hostname.includes('mvquiosques.com.br')) return;
    const clean = abs.origin + abs.pathname;
    if (/dashicons/.test(clean)) return; // admin icon font, unused on front-end
    if (!linkedCss.has(clean)) {
      const name = clean.split('/wp-content/')[1]?.replace(/[^a-zA-Z0-9._-]/g, '_') || hash8(clean) + '.css';
      linkedCss.set(clean, { url: clean, local: `/wp-css/${name}` });
    }
    list.push(linkedCss.get(clean).local);
  });
  return list;
}

// ---------------------------------------------------------------------------
// Per-page-type extraction
// ---------------------------------------------------------------------------
const pages = [];      // elementor pages
const posts = [];      // blog posts
const archiveSnapshots = []; // for cross-checking + card data
let sidebarHtml = null;
let paginationSample = null;

function pathFromUrl(u) {
  return new URL(u).pathname;
}

for (const file of files) {
  const url = fileToUrl.get(file);
  if (!url) continue;
  const html = readFileSync(join(PAGES_DIR, file), 'utf8');
  const $ = cheerio.load(html);
  const bodyClass = $('body').attr('class') || '';
  const seo = extractSeo($);
  const styles = collectStyles($);
  const links = collectLinkedCss($);
  const path = pathFromUrl(url);

  if (/\bsingle-post\b/.test(bodyClass)) {
    // ---- blog post ----
    const $title = $('#page-title-pro');
    const category = [];
    $title.find('.blog-single-category-display a').each((_, a) => {
      category.push({ name: $(a).text().trim(), href: rewriteUrl($(a).attr('href')) });
    });
    const authorA = $title.find('.blog-meta-author-display a');
    const dateA = $title.find('.blog-category-date-list a');
    const bgAttr = ($('#page-title-overlay-image').attr('data-bg-image') || $('#page-title-overlay-image').attr('style') || '').replace(/&#0?39;/g, "'");
    const bgm = bgAttr.match(/url\(['"]?([^'")]+)['"]?\)/);
    const $content = $('#progression-blog-single-content');
    sanitize($, $content);
    // prev/next
    const nav = {};
    for (const dir of ['previous', 'next']) {
      const $a = $(`#progression-studios-${dir}-post`);
      if ($a.length) {
        const nb = ($a.attr('data-bg-image') || '').replace(/&#0?39;/g, "'").match(/url\(['"]?([^'")]+)['"]?\)/);
        nav[dir] = { href: rewriteUrl($a.attr('href')), title: $a.find('h3').text().trim(), image: nb ? rewriteUrl(nb[1]) : null };
      }
    }
    // capture sidebar once (site-wide identical)
    if (!sidebarHtml) {
      const $sb = $('.progression-studios-sidebar').first();
      if ($sb.length) { sanitize($, $sb); sidebarHtml = $.html($sb); }
    }
    // date from JSON-LD
    let datePublished = null, dateModified = null;
    for (const block of seo.jsonld) {
      const g = block['@graph'] || [block];
      for (const node of g) {
        if (node['@type'] === 'BlogPosting' || node['@type'] === 'Article' || (Array.isArray(node['@type']) && node['@type'].includes('BlogPosting'))) {
          datePublished = node.datePublished || datePublished;
          dateModified = node.dateModified || dateModified;
        }
      }
    }
    const slug = path.replace(/^\/|\/$/g, '');
    posts.push({
      slug, path, url, seo, bodyClass,
      title: $title.find('h1.page-title').text().trim(),
      categories: category,
      author: { name: authorA.text().trim(), href: rewriteUrl(authorA.attr('href') || '') },
      dateDisplay: dateA.text().trim(),
      dateArchive: rewriteUrl(dateA.attr('href') || ''),
      datePublished, dateModified,
      bannerImage: bgm ? rewriteUrl(bgm[1]) : null,
      nav,
      styles, links,
      contentFile: `src/wp/posts/${slug}.html`,
    });
    write(`src/wp/posts/${slug}.html`, $content.html() || '');
  } else if (/\barchive\b/.test(bodyClass) || /\bblog\b/.test(bodyClass) || /\bpaged\b/.test(bodyClass) || /\bdate\b/.test(bodyClass)) {
    // ---- archive: capture loop cards + pagination + banner title ----
    const cards = [];
    $('.progression_studios_blog-index > [id^="post-"]').each((_, el) => {
      const $el = $(el);
      const href = rewriteUrl($el.find('.progression-blog-title a').attr('href') || '');
      const img = $el.find('.progression-studios-feaured-image img');
      const imgSrc = img.attr('data-src') || img.attr('src') || null;
      const $ex = $el.find('.progression-studios-blog-excerpt');
      sanitize($, $ex);
      cards.push({
        href,
        title: $el.find('.progression-blog-title a').text().trim(),
        image: imgSrc ? rewriteUrl(imgSrc) : null,
        imageW: img.attr('width') || null, imageH: img.attr('height') || null,
        excerptHtml: $ex.html() || '',
        cats: $el.find('.blog-meta-category-list a').map((_, a) => ({ name: $(a).text().trim(), href: rewriteUrl($(a).attr('href')) })).get(),
      });
    });
    if (!paginationSample && $('.progression-studios-pagination, .pagination-progression, nav.pagination').length) {
      paginationSample = $.html($('.progression-studios-pagination, .pagination-progression, nav.pagination').first());
    }
    const bannerTitle = $('.progression-studios-page-title h1, h1.progression-studios-title').first().text().trim()
      || $('#page-title-pro h1').first().text().trim();
    const bannerSubtitle = $('.progression-studios-page-title h6, h6.progression-studios-title').first().text().trim() || null;
    archiveSnapshots.push({ path, url, seo, bannerTitle, bannerSubtitle, cards, styles, links, bodyClass });
  } else {
    // ---- elementor page ----
    const start = html.indexOf('<div id="content-pro">');
    const end = html.indexOf('<div id="progression-studios-footer-page-builder">');
    if (start < 0 || end < 0) { console.warn('SKIP page (no markers):', url); continue; }
    const frag = html.slice(start, end);
    // cut trailing unclosed wrappers? keep as-is; cheerio will balance
    const $f = cheerio.load(frag, null, false);
    sanitize($f, $f.root());
    const bannerTitle = $('.elementor-35 h1.progression-studios-title').first().text().trim() || null;
    const bannerSubtitle = $('.elementor-35 h6.progression-studios-title').first().text().trim() || null;
    const slug = path.replace(/^\/|\/$/g, '') || 'index';
    const fileSafe = slug.replace(/\//g, '__');
    pages.push({
      slug, path, url, seo, bodyClass, bannerTitle, bannerSubtitle,
      hasBanner: $('.elementor-35').length > 0,
      styles, links,
      contentFile: `src/wp/pages/${fileSafe}.html`,
    });
    write(`src/wp/pages/${fileSafe}.html`, $f.root().html() || '');
  }
}

// ---------------------------------------------------------------------------
// Header / footer partials from homepage
// ---------------------------------------------------------------------------
{
  const html = readFileSync(join(PAGES_DIR, 'index.html'), 'utf8');
  // header: from sticky wrapper (before doc 605) to <div id="content-pro">
  const hStart = html.indexOf('<div id="progression-studios-sticky-header"') >= 0
    ? html.indexOf('<div id="progression-studios-sticky-header"')
    : html.indexOf('<div data-elementor-type="section" data-elementor-id="605"');
  const hEnd = html.indexOf('<div id="content-pro">');
  const headerFrag = html.slice(hStart, hEnd);
  const $h = cheerio.load(headerFrag, null, false);
  sanitize($h, $h.root());
  write('src/wp/partials/header.html', $h.root().html() || '');

  // footer: select the whole wrapper from the parsed document
  const $full = cheerio.load(html);
  const $fw = $full('#progression-studios-footer-page-builder').first();
  sanitize($full, $fw);
  write('src/wp/partials/footer.html', $full.html($fw));

  // whatsapp button (keep its inner <style> which carries the widget styling)
  const $ctc = $full('.ht-ctc.ht-ctc-chat').first();
  if ($ctc.length) {
    sanitize($full, $ctc);
    // ht-ctc script normally flips it visible; show it statically
    const style = ($ctc.attr('style') || '').replace(/display:\s*none;?/, '');
    $ctc.attr('style', style);
    write('src/wp/partials/whatsapp.html', $full.html($ctc));
  }

  // header banner (page title) template from empresa
  const eh = readFileSync(join(PAGES_DIR, 'empresa.html'), 'utf8');
  const bStart = eh.indexOf('<div data-elementor-type="section" data-elementor-id="35"');
  const bEnd = eh.indexOf('<div id="content-pro">');
  const $b = cheerio.load(eh.slice(bStart, bEnd), null, false);
  sanitize($b, $b.root());
  write('src/wp/partials/page-banner.html', $b.root().html() || '');
}
if (sidebarHtml) write('src/wp/partials/sidebar.html', sidebarHtml);
if (paginationSample) write('src/wp/partials/pagination-sample.html', paginationSample);

// ---------------------------------------------------------------------------
// Gravity Forms conditional-logic config (orcamento form)
// ---------------------------------------------------------------------------
{
  const html = readFileSync(join(PAGES_DIR, 'orcamento.html'), 'utf8');
  const marker = "window['gf_form_conditional_logic'][2] = ";
  const i = html.indexOf(marker);
  if (i >= 0) {
    // the object literal runs until the matching closing brace
    let depth = 0, j = i + marker.length, end = -1;
    for (; j < html.length; j++) {
      if (html[j] === '{') depth++;
      else if (html[j] === '}') { depth--; if (depth === 0) { end = j + 1; break; } }
    }
    if (end > 0) {
      const objSrc = html.slice(i + marker.length, end);
      const cfg = new Function('return (' + objSrc + ')')();
      write('src/data/gform-logic.json', JSON.stringify({ formId: 2, logic: cfg.logic, dependents: cfg.dependents ?? {}, defaults: cfg.defaults ?? {} }, null, 2));
      console.log('gform conditional logic: fields =', Object.keys(cfg.logic).length);
    }
  }
}

// ---------------------------------------------------------------------------
// Write style block files
// ---------------------------------------------------------------------------
for (const { file, content } of styleFiles.values()) write('public' + file, content);

// ---------------------------------------------------------------------------
// Download linked CSS + google fonts, rewrite urls, collect nested assets
// ---------------------------------------------------------------------------
const googleFontFiles = new Map();
async function fetchText(u) {
  const res = await fetch(u, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${u}`);
  return await res.text();
}
for (const entry of linkedCss.values()) {
  try {
    let css = await fetchText(entry.url);
    if (entry.google) {
      // self-host google fonts
      css = await selfHostGoogleFonts(css);
    } else {
      css = rewriteCssUrlsRelative(css, entry.url);
    }
    write('public' + entry.local, css);
  } catch (e) { console.warn('CSS FAIL', entry.url, String(e)); }
}
function rewriteCssUrlsRelative(css, baseUrl) {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, u) => {
    if (u.startsWith('data:') || u.startsWith('#')) return m;
    let abs; try { abs = new URL(u, baseUrl); } catch { return m; }
    if (!abs.hostname.includes('mvquiosques.com.br')) return m;
    const local = registerAsset(abs.origin + abs.pathname);
    return local ? `url(${q}${local}${q})` : m;
  });
}
async function selfHostGoogleFonts(css) {
  const urls = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g)].map(m => m[1]);
  for (const u of urls) {
    if (googleFontFiles.has(u)) continue;
    const name = '/assets/fonts/google/' + u.split('/').slice(-2).join('-').replace(/[^a-zA-Z0-9._-]/g, '_');
    googleFontFiles.set(u, name);
    try {
      const res = await fetch(u, { headers: { 'User-Agent': UA } });
      const buf = Buffer.from(await res.arrayBuffer());
      write('public' + name, buf);
    } catch (e) { console.warn('FONT FAIL', u, String(e)); }
  }
  return css.replace(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g, (m, u) => `url(${googleFontFiles.get(u) || u})`);
}

// ---------------------------------------------------------------------------
// Download all registered assets
// ---------------------------------------------------------------------------
const failed = [];
{
  // favicon is referenced from <head>, which the page loop doesn't sanitize
  registerAsset(ORIGIN + '/wp-content/uploads/2023/06/icon-150x150-1.png');
  const entries = [...assets.entries()];
  console.log(`Downloading ${entries.length} assets...`);
  let done = 0;
  const CONC = 8;
  async function worker(queue) {
    while (queue.length) {
      const [url, local] = queue.shift();
      const dest = out('public' + local);
      if (existsSync(dest)) { done++; continue; }
      try {
        const res = await fetch(url, { headers: { 'User-Agent': UA } });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const buf = Buffer.from(await res.arrayBuffer());
        mkdirSync(dirname(dest), { recursive: true });
        writeFileSync(dest, buf);
      } catch (e) { failed.push({ url, error: String(e) }); }
      done++;
      if (done % 50 === 0) console.log(`  ${done}/${entries.length}`);
    }
  }
  const queue = [...entries];
  await Promise.all(Array.from({ length: CONC }, () => worker(queue)));
  // decorative uikit SVGs that 404 on the source site: write empty placeholders
  for (const f of failed) {
    if (f.url.endsWith('.svg')) {
      const local = assets.get(f.url.split('?')[0]);
      if (local) write('public' + local, '<svg xmlns="http://www.w3.org/2000/svg"/>');
    }
  }
}

// ---------------------------------------------------------------------------
// Data files
// ---------------------------------------------------------------------------
posts.sort((a, b) => (b.datePublished || '').localeCompare(a.datePublished || ''));

// archive card lookup: prefer archive snapshot data per post URL
const cardByPath = new Map();
for (const snap of archiveSnapshots) for (const c of snap.cards) {
  const p = c.href;
  if (!cardByPath.has(p)) cardByPath.set(p, c);
}
for (const post of posts) {
  const card = cardByPath.get(post.path);
  post.cardImage = card?.image || post.bannerImage;
  post.excerptFile = null;
  if (card?.excerptHtml) {
    post.excerptFile = `src/wp/excerpts/${post.slug}.html`;
    write(post.excerptFile, card.excerptHtml);
  }
}

// content collection entries
for (const p of posts) {
  write(`src/content/posts/${p.slug}.json`, JSON.stringify(p, null, 2));
}

write('src/data/pages.json', JSON.stringify(pages, null, 2));
write('src/data/archives-snapshots.json', JSON.stringify(archiveSnapshots.map(a => ({
  path: a.path, url: a.url, bodyClass: a.bodyClass, bannerTitle: a.bannerTitle, bannerSubtitle: a.bannerSubtitle,
  cardCount: a.cards.length, cardPaths: a.cards.map(c => c.href), seo: a.seo, styles: a.styles,
})), null, 2));

// union of linked css in homepage order
const homeLinks = (() => {
  const $ = cheerio.load(readFileSync(join(PAGES_DIR, 'index.html'), 'utf8'));
  return collectLinkedCss($);
})();
const allLinked = [...new Set([...homeLinks, ...[...linkedCss.values()].map(v => v.local)])];
// global style blocks = present on (almost) every page
const totalDocs = pages.length + posts.length + archiveSnapshots.length;
const globalBlocks = [...styleFiles.values()].filter(b => b.count >= totalDocs * 0.9).map(b => b.file);
write('src/data/css-manifest.json', JSON.stringify({ linked: allLinked, globalBlocks }, null, 2));

// sitemap
write('src/data/sitemap.json', JSON.stringify({
  generated: new Date().toISOString(),
  source: ORIGIN,
  pages: pages.map(p => ({ path: p.path, type: 'page', title: p.seo.title })),
  posts: posts.map(p => ({ path: p.path, type: 'post', title: p.title, date: p.datePublished })),
  archives: archiveSnapshots.map(a => ({ path: a.path, type: 'archive', title: a.bannerTitle })),
  externalLinks: crawl.externals,
}, null, 2));

console.log(JSON.stringify({
  pages: pages.length, posts: posts.length, archives: archiveSnapshots.length,
  assets: assets.size, failedAssets: failed.length,
  styleBlocks: styleFiles.size, linkedCss: linkedCss.size, globalBlocks: globalBlocks.length,
}, null, 2));
write('src/data/asset-report.json', JSON.stringify({ total: assets.size, failed }, null, 2));
