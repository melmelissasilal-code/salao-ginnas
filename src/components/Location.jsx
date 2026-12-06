import { SALON_CONFIG } from '../config/salon';

export default function Location() {
  return (
    <section id="localizacao" className="py-20 px-5 lg:px-8 max-w-7xl mx-auto">
      <div className="text-center mb-10">
        <h2 className="font-display text-3xl md:text-4xl text-graphite mb-4">Como Chegar</h2>
        <div className="w-24 h-1 bg-gradient-to-r from-rose-salon to-gold mx-auto mb-6 rounded-full"></div>
        <p className="text-graphite-light max-w-2xl mx-auto mb-4">
          Venha nos visitar! Estamos em um espaço pensado especialmente para o seu conforto e bem-estar em Fortaleza.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <p className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-rose-salon/20 text-sm font-medium text-graphite shadow-sm">
            <span>📍</span>
            <span>{SALON_CONFIG.address}</span>
          </p>
          <p className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-gold/30 text-sm font-medium text-graphite shadow-sm">
            <span>🕒</span>
            <span>{SALON_CONFIG.openingHours}</span>
          </p>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden shadow-lg border border-nude-light aspect-video md:aspect-[21/9] w-full relative">
        <iframe
          src="https://maps.google.com/maps?q=-3.8029378,-38.5689714&t=&z=17&ie=UTF8&iwloc=&output=embed"
          width="100%"
          height="100%"
          style={{ border: 0, position: 'absolute', top: 0, left: 0 }}
          allowFullScreen=""
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          title="Localização do Salão Ginnas"
        ></iframe>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <a
          href={SALON_CONFIG.mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-rose-salon text-white text-sm font-semibold shadow-md hover:bg-rose-dark transition-colors"
        >
          Abrir no Google Maps
        </a>
        <a
          href={SALON_CONFIG.wazeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-rose-salon/30 text-graphite text-sm font-semibold shadow-sm hover:border-rose-salon hover:text-rose-dark transition-colors"
        >
          Abrir no Waze
        </a>
      </div>
    </section>
  );
}
