import { useEffect, useState } from 'react';
import navigation from '../../data/navigation.json';
import site from '../../data/site-metadata.json';

/**
 * Main navigation bar (logo + menu + CTA), styled with Tailwind.
 * - Desktop: hover/focus dropdown for items with children.
 * - Mobile: hamburger toggling an accordion drawer; closes on ESC.
 * - Sticky: the bar is position:sticky and gains a shadow after scrolling.
 */

interface NavItem {
  label: string;
  href: string;
  children?: NavItem[];
}

const chevron = (cls: string) => (
  <svg aria-hidden="true" className={cls} viewBox="0 0 448 512" fill="currentColor">
    <path d="M207.029 381.476L12.686 187.132c-9.373-9.373-9.373-24.569 0-33.941l22.667-22.667c9.357-9.357 24.522-9.375 33.901-.04L224 284.505l154.745-154.021c9.379-9.335 24.544-9.317 33.901.04l22.667 22.667c9.373 9.373 9.373 24.569 0 33.941L240.971 381.476c-9.373 9.372-24.569 9.372-33.942 0z" />
  </svg>
);

function isCurrent(item: NavItem, currentPath: string): boolean {
  return item.href !== '#' && item.href === currentPath;
}
function isAncestor(item: NavItem, currentPath: string): boolean {
  return !!item.children?.some((c) => c.href === currentPath);
}

function DesktopItem({ item, currentPath }: { item: NavItem; currentPath: string }) {
  const active = isCurrent(item, currentPath) || isAncestor(item, currentPath);
  return (
    <li className="group relative">
      <a
        href={item.href}
        aria-current={isCurrent(item, currentPath) ? 'page' : undefined}
        className={`inline-flex items-center gap-1.5 px-3 py-2 font-accent text-[15px] font-medium transition-colors hover:text-brand-600 ${
          active ? 'text-brand-600' : 'text-ink'
        }`}
      >
        {item.label}
        {item.children && chevron('h-3 w-3 opacity-60 transition-transform duration-200 group-hover:rotate-180')}
      </a>
      {item.children && (
        <ul className="invisible absolute left-0 top-full z-50 min-w-64 translate-y-2 rounded-lg border border-brand-100 bg-white py-2 opacity-0 shadow-card transition-all duration-200 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
          {item.children.map((child) => (
            <li key={child.label}>
              <a
                href={child.href}
                aria-current={isCurrent(child, currentPath) ? 'page' : undefined}
                className={`block px-5 py-2.5 font-accent text-sm transition-colors hover:bg-brand-50 hover:text-brand-700 ${
                  isCurrent(child, currentPath) ? 'text-brand-600' : 'text-ink-soft'
                }`}
              >
                {child.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function MobileItem({ item, currentPath }: { item: NavItem; currentPath: string }) {
  const [open, setOpen] = useState(isAncestor(item, currentPath));
  return (
    <li className="border-b border-brand-100 last:border-b-0">
      <div className="flex items-center justify-between">
        <a
          href={item.href}
          aria-current={isCurrent(item, currentPath) ? 'page' : undefined}
          className={`block flex-1 py-3 font-accent text-base font-medium ${
            isCurrent(item, currentPath) || isAncestor(item, currentPath) ? 'text-brand-600' : 'text-ink'
          }`}
        >
          {item.label}
        </a>
        {item.children && (
          <button
            type="button"
            aria-expanded={open}
            aria-label={`Abrir submenu ${item.label}`}
            onClick={() => setOpen(!open)}
            className="flex h-10 w-10 items-center justify-center text-muted"
          >
            {chevron(`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180 text-brand-600' : ''}`)}
          </button>
        )}
      </div>
      {item.children && (
        <div
          className={`grid transition-[grid-template-rows] duration-300 ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
        >
          <ul className="min-h-0 overflow-hidden">
            {item.children.map((child) => (
              <li key={child.label}>
                <a
                  href={child.href}
                  aria-current={isCurrent(child, currentPath) ? 'page' : undefined}
                  className={`block py-2.5 pl-4 font-accent text-[15px] ${
                    isCurrent(child, currentPath) ? 'text-brand-600' : 'text-ink-soft'
                  }`}
                >
                  {child.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

export default function MainNav({ currentPath = '/' }: { currentPath?: string; transparent?: boolean }) {
  const items = navigation.main as NavItem[];
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className={`sticky top-0 z-50 bg-white transition-shadow duration-300 ${scrolled ? 'shadow-header' : ''}`}>
      <div className="container-site flex items-center justify-between gap-6 py-3">
        <a href="/" className="shrink-0" aria-label="MV Quiosques — página inicial">
          <img src={site.logo} alt="MV Quiosques" className="h-12 w-auto sm:h-14" />
        </a>

        <nav aria-label="Navegação principal" className="hidden xl:block">
          <ul className="flex items-center">
            {items.map((item) => (
              <DesktopItem key={item.label} item={item} currentPath={currentPath} />
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <a href="/orcamento/" className="btn-primary hidden px-5 py-2.5 sm:inline-flex">
            Orçamento
          </a>
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setMobileOpen(!mobileOpen)}
            className="flex h-11 w-11 items-center justify-center rounded-md text-ink transition-colors hover:bg-brand-50 xl:hidden"
          >
            {mobileOpen ? (
              <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 352 512" fill="currentColor">
                <path d="M242.72 256l100.07-100.07c12.28-12.28 12.28-32.19 0-44.48l-22.24-22.24c-12.28-12.28-32.19-12.28-44.48 0L176 189.28 75.93 89.21c-12.28-12.28-32.19-12.28-44.48 0L9.21 111.45c-12.28 12.28-12.28 32.19 0 44.48L109.28 256 9.21 356.07c-12.28 12.28-12.28 32.19 0 44.48l22.24 22.24c12.28 12.28 32.2 12.28 44.48 0L176 322.72l100.07 100.07c12.28 12.28 32.2 12.28 44.48 0l22.24-22.24c12.28-12.28 12.28-32.19 0-44.48L242.72 256z" />
              </svg>
            ) : (
              <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 448 512" fill="currentColor">
                <path d="M16 132h416c8.837 0 16-7.163 16-16V76c0-8.837-7.163-16-16-16H16C7.163 60 0 67.163 0 76v40c0 8.837 7.163 16 16 16zm0 160h416c8.837 0 16-7.163 16-16v-40c0-8.837-7.163-16-16-16H16c-8.837 0-16 7.163-16 16v40c0 8.837 7.163 16 16 16zm0 160h416c8.837 0 16-7.163 16-16v-40c0-8.837-7.163-16-16-16H16c-8.837 0-16 7.163-16 16v40c0 8.837 7.163 16 16 16z" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      <div
        className={`overflow-hidden border-t border-brand-100 bg-white transition-[max-height] duration-300 xl:hidden ${
          mobileOpen ? 'max-h-[80vh] overflow-y-auto' : 'max-h-0 border-t-0'
        }`}
        aria-hidden={!mobileOpen}
      >
        <nav aria-label="Navegação móvel" className="container-site py-2">
          <ul>
            {items.map((item) => (
              <MobileItem key={item.label} item={item} currentPath={currentPath} />
            ))}
            <li className="py-4">
              <a href="/orcamento/" className="btn-primary w-full">
                Orçamento
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
