import { useState, useEffect, useRef } from 'react';

const categories = [
  { id: 'cabelo', icon: '', label: 'Cabelo' },
  { id: 'unhas', icon: '', label: 'Unhas' },
  { id: 'maquiagem', icon: '', label: 'Maquiagem' },
];

const services = {
  cabelo: [
    { name: 'Escova Modelada', duration: '45 min', price: 'R$ 70' },
    { name: 'Corte Feminino', duration: '40 min', price: 'R$ 80' },
    { name: 'Mechas / Balayage', duration: '3h', price: 'R$ 250', popular: true },
    { name: 'Coloração Completa', duration: '2h', price: 'R$ 180' },
    { name: 'Hidratação Profunda', duration: '1h', price: 'R$ 90' },
    { name: 'Penteado Festivo', duration: '1h30', price: 'R$ 150' },
  ],
  unhas: [
    { name: 'Manicure Simples', duration: '40 min', price: 'R$ 35' },
    { name: 'Pedicure Completa', duration: '50 min', price: 'R$ 45' },
    { name: 'Unhas em Gel', duration: '1h30', price: 'R$ 120', popular: true },
    { name: 'Nail Art Premium', duration: '2h', price: 'R$ 80' },
  ],
  maquiagem: [
    { name: 'Maquiagem Social', duration: '1h', price: 'R$ 120' },
    { name: 'Maquiagem para Noiva', duration: '2h', price: 'R$ 350' },
    { name: 'Design de Sobrancelhas', duration: '30 min', price: 'R$ 50' },
  ],
};

function ServiceRow({ service, isEven }) {
  const { name, duration, price, popular } = service;

  return (
    <div
      className={`
        relative overflow-hidden rounded-xl transition-all duration-300 hover:shadow-md
        ${popular
          ? 'border-2 border-gold bg-white shadow-sm'
          : isEven
            ? 'border border-nude-light/60 bg-white'
            : 'border border-nude-light/60 bg-nude-lightest'
        }
      `}
    >
      {/* Popular badge */}
      {popular && (
        <div className="absolute right-0 top-0 rounded-bl-xl bg-gold px-3 py-1">
          <span className="text-xs font-semibold text-white">Mais Popular</span>
        </div>
      )}

      {/* Desktop layout */}
      <div className="hidden items-center justify-between px-5 py-4 sm:flex">
        <div className="flex-1">
          <span className="font-body text-base font-medium text-graphite">
            {name}
          </span>
        </div>

        <div className="flex items-center gap-6">
          <span className="inline-flex items-center rounded-full bg-nude-light/70 px-3 py-1 text-xs font-medium text-graphite-light">
            {duration}
          </span>
          <span className="min-w-[110px] text-right font-display text-lg font-semibold text-rose-salon">
            A partir de {price}
          </span>
        </div>
      </div>

      {/* Mobile layout – stacked */}
      <div className="flex flex-col gap-2 px-4 py-4 sm:hidden">
        <div className="flex items-start justify-between">
          <span className="font-body text-sm font-medium text-graphite pr-2">
            {name}
          </span>
          <span className="inline-flex shrink-0 items-center rounded-full bg-nude-light/70 px-2.5 py-0.5 text-xs font-medium text-graphite-light">
            {duration}
          </span>
        </div>
        <span className="font-display text-base font-semibold text-rose-salon">
          A partir de {price}
        </span>
      </div>
    </div>
  );
}

export default function PriceTable() {
  const [activeTab, setActiveTab] = useState('cabelo');
  const sectionRef = useRef(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('section-visible');
          observer.unobserve(el);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const currentServices = services[activeTab] || [];

  return (
    <section
      id="servicos"
      className="bg-offwhite py-20 px-4 sm:px-6 lg:px-8"
    >
      <div ref={sectionRef} className="section-hidden mx-auto max-w-4xl">
        {/* Section Header */}
        <div className="mb-12 text-center">
          <h2 className="font-display text-3xl font-bold text-graphite sm:text-4xl lg:text-5xl">
            Nossos Serviços & Valores
          </h2>

          {/* Decorative gold line */}
          <div className="mx-auto mt-4 flex items-center justify-center gap-2">
            <span className="block h-px w-8 bg-gold-dark/40" />
            <span className="block h-1 w-14 rounded-full bg-gold" />
            <span className="block h-px w-8 bg-gold-dark/40" />
          </div>
        </div>

        {/* Category Tabs */}
        <div className="mb-8 flex justify-center">
          <div className="inline-flex flex-wrap justify-center gap-2 rounded-2xl bg-nude-light/50 p-1.5 shadow-inner sm:gap-0 sm:rounded-full sm:p-1">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveTab(cat.id)}
                className={`
                  rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-300 
                  sm:rounded-full sm:px-6 sm:py-2
                  ${activeTab === cat.id
                    ? 'bg-rose-salon text-white shadow-md'
                    : 'bg-transparent text-graphite-light hover:bg-nude-light hover:text-graphite'
                  }
                `}
              >
                <span className="mr-1.5">{cat.icon}</span>
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Services List */}
        <div className="space-y-3">
          {currentServices.map((service, i) => (
            <ServiceRow
              key={`${activeTab}-${i}`}
              service={service}
              isEven={i % 2 === 0}
            />
          ))}
        </div>

        {/* Footer note */}
        <p className="mt-8 text-center text-sm text-graphite-light/70">
          * Os valores são referência e podem variar. Consulte via WhatsApp para orçamento personalizado.
        </p>

        {/* CTA */}
        <div className="mt-8 text-center">
          <a
            href="https://api.whatsapp.com/send?phone=558588008837&text=Ola!%20Gostaria%20de%20agendar%20um%20horario%20no%20Ginnas"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-cta inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold uppercase tracking-wider sm:text-base"
          >
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
              <path d="M12 0C5.373 0 0 5.373 0 12c0 2.625.846 5.059 2.284 7.034L.789 23.492a.75.75 0 0 0 .913.913l4.458-1.495A11.952 11.952 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-2.387 0-4.596-.84-6.32-2.238l-.44-.363-3.258 1.092 1.092-3.258-.363-.44A9.958 9.958 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" />
            </svg>
            Agendar pelo WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
