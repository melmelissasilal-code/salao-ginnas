export default function Hero({ onInstallClick, showInstallOption = false }) {
  const scrollTo = (id) => {
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section
      id="inicio"
      className="relative min-h-screen flex items-center overflow-hidden"
    >
      {/* ── Background Gradient Layer ── */}
      <div
        className="absolute inset-0 -z-20"
        style={{
          background: `
            radial-gradient(ellipse 80% 60% at 70% 40%, rgba(196,134,139,0.12) 0%, transparent 70%),
            linear-gradient(135deg, rgba(196,134,139,0.08) 0%, rgba(245,230,216,0.5) 40%, rgba(255,250,245,1) 100%)
          `,
        }}
      />

      {/* ── Floating Decorative Elements ── */}
      <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none" aria-hidden="true">
        {/* Rose circle – top-left */}
        <div className="absolute -top-16 -left-16 w-64 h-64 rounded-full bg-rose-salon/6 blur-3xl animate-pulse" />
        {/* Gold circle – bottom-right */}
        <div className="absolute -bottom-20 -right-20 w-80 h-80 rounded-full bg-gold/8 blur-3xl" style={{ animation: 'pulse 4s ease-in-out infinite' }} />
        {/* Small floating dots */}
        <span className="absolute top-[18%] left-[12%] w-3 h-3 rounded-full bg-rose-salon/20" />
        <span className="absolute top-[30%] left-[8%] w-2 h-2 rounded-full bg-gold/30" />
        <span className="absolute top-[60%] left-[15%] w-2.5 h-2.5 rounded-full bg-nude/40" />
        <span className="absolute bottom-[25%] right-[20%] w-3 h-3 rounded-full bg-rose-salon/15 hidden lg:block" />
        <span className="absolute top-[15%] right-[30%] w-2 h-2 rounded-full bg-gold/25 hidden lg:block" />
        {/* Subtle ring */}
        <div className="absolute top-[40%] right-[10%] w-24 h-24 rounded-full border border-rose-salon/10 hidden lg:block" />
      </div>

      {/* ── Hero Image (Desktop Right Side) ── */}
      <div className="absolute top-0 right-0 h-full w-full lg:w-[55%] -z-10">
        <img
          src="/images/hero-bg.jpg"
          alt="Salão Ginnas – Ambiente premium de beleza"
          className="h-full w-full object-cover object-center opacity-20 lg:opacity-30"
        />
        {/* Fade overlay left-to-right */}
        <div className="absolute inset-0 bg-gradient-to-r from-offwhite via-offwhite/90 to-transparent" />
        {/* Fade overlay bottom */}
        <div className="absolute inset-0 bg-gradient-to-t from-offwhite via-transparent to-offwhite/60" />
      </div>

      {/* ── Main Content ── */}
      <div className="relative max-w-7xl mx-auto w-full px-5 lg:px-8 pt-28 pb-16 lg:pt-32 lg:pb-20">
        <div className="max-w-2xl">
          {/* Eyebrow */}
          <p className="opacity-0 animate-fade-in-up text-sm md:text-base font-medium tracking-widest uppercase text-rose-salon mb-4 lg:mb-6">
            Salão de Beleza Premium
          </p>

          {/* Main Heading */}
          <h1
            className="opacity-0 animate-fade-in-up animate-delay-100 font-display text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold leading-[1.1] mb-6 lg:mb-8"
          >
            <span
              className="bg-clip-text text-transparent"
              style={{
                backgroundImage: 'linear-gradient(135deg, #2D2D2D 0%, #A06B70 45%, #C4868B 65%, #B8860B 100%)',
              }}
            >
              Realce sua
            </span>
            <br />
            <span
              className="bg-clip-text text-transparent"
              style={{
                backgroundImage: 'linear-gradient(135deg, #C4868B 0%, #B8860B 50%, #DAA520 100%)',
              }}
            >
              Beleza Única
            </span>
          </h1>

          {/* Subtitle */}
          <p className="opacity-0 animate-fade-in-up animate-delay-200 text-base md:text-lg lg:text-xl text-graphite-light leading-relaxed max-w-xl mb-8 lg:mb-10">
            No Salão Ginnas, cada detalhe é pensado para transformar seu visual
            e elevar sua autoestima. Especialistas em mechas, cortes e muito
            mais.
          </p>

          {/* CTA Buttons */}
          <div className="opacity-0 animate-fade-in-up animate-delay-300 flex flex-wrap items-center gap-3 mb-10 lg:mb-12">
            <button
              onClick={() => scrollTo('agendamento')}
              className="btn-cta inline-flex items-center gap-2 px-8 py-4 rounded-full text-base md:text-lg tracking-wide cursor-pointer"
            >
              Agende seu Horário
            </button>
            {showInstallOption && (
              <button
                type="button"
                onClick={() => onInstallClick?.()}
                className="inline-flex items-center gap-2 px-6 py-4 rounded-full text-sm md:text-base font-semibold bg-white/85 backdrop-blur-sm border border-rose-salon/30 text-graphite hover:border-rose-salon hover:text-rose-dark shadow-sm transition-all cursor-pointer"
              >
                <svg className="w-5 h-5 text-rose-salon" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                Instalar App
              </button>
            )}
          </div>

          {/* Badges */}
          <div className="opacity-0 animate-fade-in-up animate-delay-400 flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/70 backdrop-blur-sm border border-rose-salon/15 text-sm text-graphite shadow-sm">
              <span className="font-semibold">+1.700</span> seguidores
            </span>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/70 backdrop-blur-sm border border-rose-salon/15 text-sm text-graphite shadow-sm">
              Fortaleza, CE
            </span>
          </div>
        </div>
      </div>

      {/* ── Bottom gradient fade into next section ── */}
      <div className="absolute bottom-0 left-0 w-full h-24 bg-gradient-to-t from-offwhite to-transparent" />
    </section>
  )
}
