import { useEffect, useRef } from 'react';

const portfolioItems = [
  { image: '/images/mechas.jpg', label: 'Mechas & Balayage', serviceName: 'Mechas / Balayage', imgPosition: 'object-center' },
  { image: '/images/cortes.jpg', label: 'Cortes Modernos', serviceName: 'Corte Feminino', imgPosition: 'object-center' },
  { image: '/images/unhas.jpg', label: 'Manicure & Pedicure', serviceName: 'Manicure Simples', imgPosition: 'object-center' },
  { image: '/images/penteados.jpg', label: 'Penteados', serviceName: 'Penteado Festivo', imgPosition: 'object-center' },
  { image: '/images/maquiagem.jpg', label: 'Maquiagem Profissional', serviceName: 'Maquiagem Social', imgPosition: 'object-center' },
  { image: '/images/mechas.jpg', label: 'Coloração', serviceName: 'Coloração Completa', imgPosition: 'object-top' },
];

function PortfolioCard({ image, label, serviceName, imgPosition, index, onSelect }) {
  const cardRef = useRef(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.style.transitionDelay = `${index * 120}ms`;
          el.classList.add('section-visible');
          observer.unobserve(el);
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [index]);

  return (
    <button
      type="button"
      ref={cardRef}
      onClick={() => onSelect?.(serviceName)}
      className="section-hidden group relative rounded-2xl overflow-hidden shadow-lg cursor-pointer text-left w-full"
    >
      {/* Image */}
      <div className="aspect-[4/5] overflow-hidden">
        <img
          src={image}
          alt={label}
          loading="lazy"
          className={`h-full w-full object-cover ${imgPosition} transition-transform duration-700 ease-out group-hover:scale-110`}
        />
      </div>

      {/* Hover Overlay */}
      <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/75 via-black/25 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100">
        <div className="w-full p-5 pb-6">
          <p className="font-display text-xl font-semibold text-white tracking-wide">
            {label}
          </p>
          <span className="mt-1 inline-block text-xs font-medium text-gold-light">
            Agendar este serviço →
          </span>
          <div className="mt-2 h-0.5 w-10 bg-gold transition-all duration-500 group-hover:w-16" />
        </div>
      </div>

      {/* Persistent Bottom Label (visible by default, fades on hover) */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-5 py-4 transition-opacity duration-500 group-hover:opacity-0">
        <p className="font-display text-lg font-medium text-white">
          {label}
        </p>
      </div>
    </button>
  );
}

export default function Portfolio({ onSelectService }) {
  const headingRef = useRef(null);

  useEffect(() => {
    const el = headingRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('section-visible');
          observer.unobserve(el);
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="portfolio"
      className="bg-offwhite py-20 px-4 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section Header */}
        <div ref={headingRef} className="section-hidden mb-14 text-center">
          <h2 className="font-display text-3xl font-bold text-graphite sm:text-4xl lg:text-5xl">
            Nosso Portfólio
          </h2>

          {/* Decorative gold line */}
          <div className="mx-auto mt-4 flex items-center justify-center gap-2">
            <span className="block h-px w-8 bg-gold-dark/40" />
            <span className="block h-1 w-14 rounded-full bg-gold" />
            <span className="block h-px w-8 bg-gold-dark/40" />
          </div>

          <p className="mt-5 text-base text-graphite-light sm:text-lg">
            Confira alguns dos nossos trabalhos mais recentes
          </p>
        </div>

        {/* Portfolio Grid */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 sm:gap-6 lg:gap-7">
          {portfolioItems.map((item, i) => (
            <PortfolioCard
              key={item.label}
              image={item.image}
              label={item.label}
              serviceName={item.serviceName}
              imgPosition={item.imgPosition}
              index={i}
              onSelect={onSelectService}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
