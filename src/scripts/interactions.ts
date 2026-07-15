/**
 * Site-wide interactive behaviours, reimplemented without jQuery:
 *
 * - count-up counters ([data-counter-to], empresa page)
 * - image lightbox for galleries ([data-gallery] links, plus legacy Envira
 *   markup still present in raw blog-post HTML)
 * - YouTube video lightbox ([data-video-url] triggers)
 * - form placeholder handling (no backend in the static build)
 */

// ---------------------------------------------------------------------------
// Counters
// ---------------------------------------------------------------------------
function initCounters() {
  const counters = document.querySelectorAll<HTMLElement>('[data-counter-to]');
  if (!counters.length) return;
  const format = (value: number, delimiter: string) =>
    Math.round(value)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, delimiter);
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target as HTMLElement;
      observer.unobserve(el);
      const to = parseFloat(el.dataset.counterTo || '0');
      const duration = parseInt(el.dataset.counterDuration || '2000', 10);
      const delimiter = el.dataset.counterDelimiter || '.';
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / duration);
        el.textContent = format(to * p, delimiter);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }, { threshold: 0.5 });
  counters.forEach((el) => observer.observe(el));
}

// ---------------------------------------------------------------------------
// Lightbox (galleries + video)
// ---------------------------------------------------------------------------
let lightboxEl: HTMLDivElement | null = null;
let lightboxState: { items: string[]; index: number } | null = null;

const BTN_CLASS =
  'absolute z-10 cursor-pointer border-0 bg-transparent p-3 text-5xl leading-none text-white opacity-80 transition-opacity hover:opacity-100';

function closeLightbox() {
  lightboxEl?.remove();
  lightboxEl = null;
  document.removeEventListener('keydown', onLightboxKey);
}

function onLightboxKey(e: KeyboardEvent) {
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowRight') stepLightbox(1);
  if (e.key === 'ArrowLeft') stepLightbox(-1);
}

function stepLightbox(dir: number) {
  if (!lightboxEl || !lightboxState || lightboxState.items.length < 2) return;
  lightboxState.index = (lightboxState.index + dir + lightboxState.items.length) % lightboxState.items.length;
  const img = lightboxEl.querySelector('img');
  if (img) img.src = lightboxState.items[lightboxState.index];
}

function createOverlay(): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'fixed inset-0 z-[100] flex items-center justify-center bg-black/90';
  return el;
}

function openImageLightbox(items: string[], index: number) {
  closeLightbox();
  lightboxState = { items, index };
  lightboxEl = createOverlay();
  lightboxEl.innerHTML = `
    <button class="mv-close ${BTN_CLASS} right-4 top-2" aria-label="Fechar">&times;</button>
    ${items.length > 1 ? `<button class="mv-prev ${BTN_CLASS} left-2 top-1/2 -translate-y-1/2" aria-label="Anterior">&lsaquo;</button>` : ''}
    <img src="${items[index]}" alt="" class="max-h-[90vh] max-w-[92vw] rounded-md shadow-2xl" />
    ${items.length > 1 ? `<button class="mv-next ${BTN_CLASS} right-2 top-1/2 -translate-y-1/2" aria-label="Próxima">&rsaquo;</button>` : ''}
  `;
  lightboxEl.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === lightboxEl || t.closest('.mv-close')) closeLightbox();
    else if (t.closest('.mv-prev')) stepLightbox(-1);
    else if (t.closest('.mv-next')) stepLightbox(1);
  });
  document.addEventListener('keydown', onLightboxKey);
  document.body.appendChild(lightboxEl);
}

function openVideoLightbox(embedUrl: string) {
  closeLightbox();
  lightboxState = null;
  lightboxEl = createOverlay();
  lightboxEl.innerHTML = `
    <button class="mv-close ${BTN_CLASS} right-4 top-2" aria-label="Fechar">&times;</button>
    <iframe src="${embedUrl}" class="aspect-video w-[min(1140px,92vw)] rounded-md border-0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowfullscreen></iframe>
  `;
  lightboxEl.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === lightboxEl || t.closest('.mv-close')) closeLightbox();
  });
  document.addEventListener('keydown', onLightboxKey);
  document.body.appendChild(lightboxEl);
}

function initLightboxes() {
  // Gallery links, grouped by their data-gallery value
  const groups = new Map<string, HTMLAnchorElement[]>();
  document.querySelectorAll<HTMLAnchorElement>('a[data-gallery]').forEach((a) => {
    const key = a.dataset.gallery || 'default';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(a);
  });
  for (const links of groups.values()) {
    const items = links.map((a) => a.href);
    links.forEach((a, i) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        openImageLightbox(items, i);
      });
    });
  }

  // Legacy Envira gallery markup inside raw blog-post HTML
  document.querySelectorAll<HTMLElement>('.envira-gallery-public').forEach((gallery) => {
    const links = Array.from(gallery.querySelectorAll<HTMLAnchorElement>('a.envira-gallery-link'));
    const items = links.map((a) => a.href);
    links.forEach((a, i) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        openImageLightbox(items, i);
      });
    });
  });

  // Video triggers
  document.querySelectorAll<HTMLElement>('[data-video-url]').forEach((el) => {
    el.addEventListener('click', () => openVideoLightbox(el.dataset.videoUrl!));
  });
}

// ---------------------------------------------------------------------------
// Forms: no backend in the static build — intercept and tell the visitor to
// use WhatsApp/phone instead. See README for backend integration notes.
// ---------------------------------------------------------------------------
function initForms() {
  document.querySelectorAll<HTMLFormElement>('form[data-static-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let note = form.querySelector<HTMLElement>('.mv-form-note');
      if (!note) {
        note = document.createElement('p');
        note.className = 'mv-form-note mt-4 rounded-md border-l-4 border-brand-500 bg-brand-100 px-4 py-3 text-sm text-ink';
        note.setAttribute('role', 'alert');
        form.appendChild(note);
      }
      note.textContent =
        'O envio de formulários ainda não está ativo nesta versão do site. ' +
        'Fale conosco pelo WhatsApp (19) 99608-4733 ou telefone (19) 3252-0250.';
    });
  });
}

function init() {
  initCounters();
  initLightboxes();
  initForms();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
