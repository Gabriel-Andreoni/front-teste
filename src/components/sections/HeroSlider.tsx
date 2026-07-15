import { useEffect, useState } from 'react';

/**
 * Homepage hero slideshow (replaces the "Prime Slider" Elementor widget):
 * autoplay cross-fade with dot navigation and a content reveal on the
 * active slide.
 */
export interface Slide {
  image: string;
  title: string;
  excerpt: string;
  href: string;
}

interface Props {
  slides: Slide[];
  interval?: number;
}

export default function HeroSlider({ slides, interval = 7000 }: Props) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setActive((i) => (i + 1) % slides.length), interval);
    return () => window.clearInterval(timer);
  }, [interval, slides.length]);

  return (
    <section aria-label="Destaques" className="relative min-h-[440px] w-full overflow-hidden bg-ink lg:aspect-[21/9] lg:max-h-[720px]">
      {slides.map((slide, i) => (
        <div
          key={slide.title}
          aria-hidden={i !== active}
          className={`absolute inset-0 transition-opacity duration-1000 ${i === active ? 'z-10 opacity-100' : 'z-0 opacity-0 pointer-events-none'}`}
        >
          <img
            src={slide.image}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            loading={i === 0 ? 'eager' : 'lazy'}
            fetchPriority={i === 0 ? 'high' : undefined}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/40 to-transparent" />
          <div className="container-site relative flex h-full min-h-[440px] flex-col justify-center py-20">
            <div
              className={`max-w-xl transition-all delay-300 duration-700 ${
                i === active ? 'translate-x-0 opacity-100' : 'translate-x-24 opacity-0'
              }`}
            >
              <h1 className="font-display text-4xl font-semibold text-white sm:text-5xl lg:text-6xl">{slide.title}</h1>
              <p className="mt-4 text-base leading-relaxed text-white/85 sm:text-lg">{slide.excerpt}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a href={slide.href} className="btn-primary">
                  Saiba Mais
                </a>
                <a href="/orcamento/" className="btn-outline">
                  Orçamento
                </a>
              </div>
            </div>
          </div>
        </div>
      ))}

      <div className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 gap-2.5">
        {slides.map((slide, i) => (
          <button
            key={slide.title}
            type="button"
            aria-label={`Ir para o destaque ${slide.title}`}
            aria-current={i === active}
            onClick={() => setActive(i)}
            className={`h-2.5 rounded-full transition-all duration-300 ${
              i === active ? 'w-8 bg-brand-500' : 'w-2.5 bg-white/50 hover:bg-white/80'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
