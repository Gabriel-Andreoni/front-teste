// Dump a readable outline of an extracted Elementor page for the rebuild.
// Usage: node dump-page.mjs <slug>   (slug like "empresa" or "quiosques__quiosques-sape")
import { readFileSync, readdirSync } from 'node:fs';
import { load } from 'cheerio';

const root = '/var/home/zeeto/code/codered/new.mvquiosques.com.br';
const slug = process.argv[2];
const html = readFileSync(`${root}/src/wp/pages/${slug}.html`, 'utf8');

// concat all block css to resolve background images per element id
let css = '';
for (const f of readdirSync(`${root}/public/wp-css/blocks`)) {
  css += readFileSync(`${root}/public/wp-css/blocks/${f}`, 'utf8');
}
function bgFor(id) {
  const re = new RegExp(`\\.elementor-element\\.elementor-element-${id}(?:[^{}]*)\\{[^}]*background-image:url\\("?([^")]+)"?\\)`, 'g');
  const m = re.exec(css);
  return m ? m[1] : null;
}

const $ = load(html);
$('style,script').remove();

function txt(el) {
  return $(el).text().replace(/\s+/g, ' ').trim();
}

let depth = 0;
const out = [];
function log(s) { out.push('  '.repeat(depth) + s); }

function walk(el) {
  const $el = $(el);
  const cls = $el.attr('class') || '';
  const tokens = cls.split(/\s+/);
  const id = $el.attr('data-id');

  if (tokens.includes('elementor-section') || tokens.includes('e-container')) {
    const bg = id ? bgFor(id) : null;
    const boxed = cls.includes('elementor-section-boxed') ? 'boxed' : 'full';
    log(`SECTION ${id ?? ''} ${boxed}${bg ? ` bg=${bg}` : ''}${cls.includes('elementor-inner-section') ? ' (inner)' : ''}`);
    depth++;
    $el.children().each((_, c) => walk(c));
    depth--;
    return;
  }
  if (tokens.includes('elementor-column')) {
    const m = cls.match(/elementor-col-(\d+)/);
    const bg = id ? bgFor(id) : null;
    log(`COL ${m ? m[1] : '?'}${bg ? ` bg=${bg}` : ''}`);
    depth++;
    $el.children().each((_, c) => walk(c));
    depth--;
    return;
  }
  if (tokens.includes('elementor-widget')) {
    const type = ($el.attr('data-widget_type') || '?').replace('.default', '');
    const $c = $el.find('.elementor-widget-container').first();
    switch (type) {
      case 'heading': {
        const h = $c.find('h1,h2,h3,h4,h5,h6,p').first();
        log(`HEADING <${h.prop('tagName')?.toLowerCase()}> "${txt(h)}"`);
        break;
      }
      case 'text-editor':
        log(`TEXT "${txt($c).slice(0, 300)}"`);
        break;
      case 'image': {
        const img = $c.find('img').first();
        const a = $c.find('a').first();
        log(`IMAGE src=${img.attr('src')}${a.length ? ` link=${a.attr('href')}` : ''} alt="${img.attr('alt') || ''}"`);
        break;
      }
      case 'image-box': {
        const img = $c.find('img').first();
        const title = txt($c.find('.elementor-image-box-title'));
        const desc = txt($c.find('.elementor-image-box-description'));
        const a = $c.find('a').first();
        log(`IMAGE-BOX img=${img.attr('src')} title="${title}" desc="${desc.slice(0, 160)}" link=${a.attr('href') || '-'}`);
        break;
      }
      case 'icon-box': {
        const title = txt($c.find('.elementor-icon-box-title'));
        const desc = txt($c.find('.elementor-icon-box-description'));
        log(`ICON-BOX title="${title}" desc="${desc.slice(0, 160)}"`);
        break;
      }
      case 'counter': {
        const n = $c.find('.elementor-counter-number');
        const t = txt($c.find('.elementor-counter-title'));
        log(`COUNTER to=${n.attr('data-to-value')} suffix="${$c.find('.elementor-counter-number-suffix').text().trim()}" title="${t}"`);
        break;
      }
      case 'button': {
        const a = $c.find('a').first();
        log(`BUTTON "${txt(a)}" href=${a.attr('href')}`);
        break;
      }
      case 'video': {
        const s = $el.find('[data-settings]').attr('data-settings') || $el.attr('data-settings') || '';
        const m = s.match(/"youtube_url":"([^"]+)"/);
        const img = $c.find('img').first();
        log(`VIDEO url=${m ? m[1].replace(/\\\//g, '/') : '?'} poster=${img.attr('src') || '-'}`);
        break;
      }
      case 'divider':
      case 'spacer':
        break;
      case 'google_maps': {
        const iframe = $c.find('iframe');
        log(`MAP src=${(iframe.attr('src') || '').slice(0, 140)}`);
        break;
      }
      default: {
        // widgets embedding a nested Elementor template document
        const nested = $el.find('[data-elementor-type]').first();
        if (nested.length) {
          log(`TEMPLATE (${type})`);
          depth++;
          nested.children().each((_, c) => walk(c));
          depth--;
          break;
        }
        if ($c.find('.envira-gallery-public').length) {
          const links = $c.find('a.envira-gallery-link').map((_, a) => $(a).attr('href')).get();
          log(`GALLERY n=${links.length} [${links.slice(0, 3).join(', ')}${links.length > 3 ? ', …' : ''}]`);
        } else if ($c.find('form').length) {
          log(`FORM (${type})`);
        } else {
          log(`WIDGET ${type} "${txt($c).slice(0, 120)}"`);
        }
      }
    }
    return;
  }
  // transparent wrappers
  $el.children().each((_, c) => walk(c));
}

$('body').length ? $('body').children().each((_, c) => walk(c)) : $.root().children().each((_, c) => walk(c));
console.log(out.join('\n'));
