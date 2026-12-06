import { SALON_CONFIG } from '../config/salon';

export default function Footer({ onInstallClick, showInstallOption = false }) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative">
      {/* Gold/Rose gradient top border */}
      <div
        className="h-1"
        style={{
          background: 'linear-gradient(90deg, #C4868B 0%, #DAA520 50%, #C4868B 100%)',
        }}
      />

      <div className="bg-[#2D2D2D] pt-14 pb-6 md:pt-16 md:pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Three Columns */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8 lg:gap-12 mb-12">
            {/* Column 1 — Brand */}
            <div>
              <h3
                className="text-2xl md:text-3xl font-bold text-white mb-2"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Ginnas
              </h3>
              <p
                className="text-[#DAA520] text-sm font-medium tracking-widest uppercase mb-4"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                Realce sua beleza única
              </p>
              <p
                className="text-gray-400 text-sm leading-relaxed max-w-xs"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                Um espaço dedicado a valorizar a sua beleza com técnicas modernas,
                produtos de qualidade e o carinho que você merece. Localizado no
                coração de Fortaleza, CE.
              </p>
            </div>

            {/* Column 2 — Hours */}
            <div>
              <h4
                className="text-lg font-semibold text-white mb-4 flex items-center gap-2"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                <svg
                  className="w-5 h-5 text-[#DAA520]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                Horário de Funcionamento
              </h4>
              <ul
                className="space-y-3 text-sm"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                <li className="flex justify-between items-center max-w-[290px] gap-2">
                  <span className="text-gray-300">Terça a Sábado</span>
                  <span className="text-white font-medium bg-white/10 px-3 py-1 rounded-full text-xs whitespace-nowrap">
                    09h às 18h
                  </span>
                </li>
                <li className="flex justify-between items-center max-w-[290px] gap-2">
                  <span className="text-gray-300">Sábado e Domingo</span>
                  <span className="bg-[#DAA520]/20 text-[#DAA520] font-semibold px-3 py-1 rounded-full text-xs whitespace-nowrap">
                    Também por agendamento
                  </span>
                </li>
                <li className="flex justify-between items-center max-w-[290px] gap-2">
                  <span className="text-gray-300">Segunda</span>
                  <span className="text-[#C4868B] font-medium text-xs">Fechado</span>
                </li>
              </ul>
            </div>

            {/* Column 3 — Contact & Social */}
            <div>
              <h4
                className="text-lg font-semibold text-white mb-4 flex items-center gap-2"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                <svg
                  className="w-5 h-5 text-[#DAA520]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
                  />
                </svg>
                Contato &amp; Redes
              </h4>

              <ul className="space-y-4" style={{ fontFamily: "'Inter', sans-serif" }}>
                {/* Instagram */}
                <li>
                  <a
                    href={SALON_CONFIG.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-gray-300 hover:text-white transition-colors duration-300 group"
                  >
                    <span className="w-9 h-9 rounded-full bg-white/10 group-hover:bg-[#C4868B] flex items-center justify-center transition-colors duration-300">
                      <svg
                        className="w-4 h-4"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
                      </svg>
                    </span>
                    <span className="text-sm">{SALON_CONFIG.instagramHandle}</span>
                  </a>
                </li>

                {/* WhatsApp */}
                <li>
                  <a
                    href={SALON_CONFIG.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-gray-300 hover:text-white transition-colors duration-300 group"
                  >
                    <span className="w-9 h-9 rounded-full bg-white/10 group-hover:bg-green-600 flex items-center justify-center transition-colors duration-300">
                      <svg
                        className="w-4 h-4"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                      </svg>
                    </span>
                    <span className="text-sm">{SALON_CONFIG.whatsappDisplay}</span>
                  </a>
                </li>

                {/* Google Maps */}
                <li>
                  <a
                    href={SALON_CONFIG.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-gray-300 hover:text-white transition-colors duration-300 group"
                  >
                    <span className="w-9 h-9 rounded-full bg-white/10 group-hover:bg-[#DAA520] flex items-center justify-center transition-colors duration-300">
                      <svg
                        className="w-4 h-4"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z" />
                      </svg>
                    </span>
                    <span className="text-sm">📍 {SALON_CONFIG.addressShort} — Google Maps</span>
                  </a>
                </li>

                {/* Instalar App / Adicionar à Tela Inicial */}
                {showInstallOption && (
                  <li>
                    <button
                      type="button"
                      onClick={() => onInstallClick?.()}
                      className="flex items-center gap-3 text-gray-300 hover:text-white transition-colors duration-300 group cursor-pointer text-left"
                    >
                      <span className="w-9 h-9 rounded-full bg-white/10 group-hover:bg-[#C4868B] flex items-center justify-center transition-colors duration-300">
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"
                          />
                        </svg>
                      </span>
                      <span className="text-sm">Adicionar à Tela do Celular</span>
                    </button>
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Bottom Divider */}
          <div
            className="h-px mb-6"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, #C4868B 30%, #DAA520 50%, #C4868B 70%, transparent 100%)',
            }}
          />

          {/* Copyright */}
          <div className="text-center">
            <p
              className="text-gray-500 text-xs md:text-sm"
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              &copy; {currentYear} Salão Ginnas. Todos os direitos reservados.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
