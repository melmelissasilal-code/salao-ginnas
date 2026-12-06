import { useState, useEffect } from 'react'

const navLinks = [
  { label: 'Início', target: 'inicio' },
  { label: 'Portfólio', target: 'portfolio' },
  { label: 'Serviços', target: 'servicos' },
  { label: 'Depoimentos', target: 'depoimentos' },
  { label: 'Localização', target: 'localizacao' },
  { label: 'Agendar', target: 'agendamento' },
]

export default function Navbar({ onInstallClick, showInstallOption = false }) {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  const scrollTo = (id) => {
    setMobileOpen(false)
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      <nav
        className={`fixed top-0 left-0 w-full z-50 transition-all duration-500 ${
          scrolled
            ? 'bg-[#FFFAF5]/95 backdrop-blur-md shadow-lg shadow-rose-salon/10'
            : 'bg-[#FFFAF5]/80 backdrop-blur-md'
        }`}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between px-5 py-3 lg:px-8 lg:py-4">
        {/* ── Logo ── */}
        <button
          onClick={() => scrollTo('inicio')}
          className="relative group flex items-center gap-2"
        >
          {/* Small decorative dot */}
          <span className="block w-2 h-2 rounded-full bg-rose-salon group-hover:scale-125 transition-transform" />
          <span className="font-display text-2xl md:text-3xl tracking-wide text-graphite select-none">
            Ginnas
          </span>
          <span className="absolute -bottom-1 left-0 w-0 h-[2px] bg-gradient-to-r from-rose-salon to-gold transition-all duration-300 group-hover:w-full" />
        </button>

        {/* ── Desktop Links ── */}
        <ul className="hidden lg:flex items-center gap-8">
          {navLinks.map(({ label, target }) => (
            <li key={target}>
              <button
                onClick={() => scrollTo(target)}
                className="relative text-sm font-medium text-graphite-light hover:text-graphite transition-colors duration-300 after:content-[''] after:absolute after:left-0 after:-bottom-1 after:h-[2px] after:w-0 after:bg-rose-salon after:transition-all after:duration-300 hover:after:w-full"
              >
                {label}
              </button>
            </li>
          ))}
        </ul>

        {/* ── Desktop CTA ── */}
        <div className="hidden lg:flex items-center gap-3">
          {showInstallOption && (
            <button
              type="button"
              onClick={() => onInstallClick?.()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold border border-rose-salon/30 text-graphite hover:border-rose-salon hover:text-rose-dark bg-white/70 transition-colors cursor-pointer"
              title="Adicionar à tela inicial / Instalar aplicativo"
            >
              <svg className="w-4 h-4 text-rose-salon" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              Instalar App
            </button>
          )}
          <button
            onClick={() => scrollTo('agendamento')}
            className="btn-cta px-6 py-2.5 rounded-full text-sm tracking-wide cursor-pointer"
          >
            Agende Agora
          </button>
        </div>

        {/* ── Mobile Hamburger ── */}
        <button
          onClick={() => setMobileOpen((o) => !o)}
          className={`lg:hidden relative w-8 h-6 flex flex-col justify-between ${
            mobileOpen ? 'hamburger-open' : ''
          }`}
          aria-label="Abrir menu"
        >
          <span className="hamburger-line block w-full h-[2px] bg-graphite rounded-full origin-center" />
          <span className="hamburger-line block w-full h-[2px] bg-graphite rounded-full origin-center" />
          <span className="hamburger-line block w-full h-[2px] bg-graphite rounded-full origin-center" />
        </button>
        </div>
      </nav>

      {/* ── Mobile Menu Overlay ── */}
      <div
        className={`fixed inset-0 top-0 bg-[#2D2D2D]/60 backdrop-blur-sm z-40 transition-opacity duration-300 lg:hidden ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setMobileOpen(false)}
      />

      {/* ── Mobile Slide-in Panel ── */}
      <div
        className={`fixed top-0 right-0 h-[100dvh] w-72 bg-[#FFFAF5] z-50 shadow-2xl transition-transform duration-500 ease-out lg:hidden ${
          mobileOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Close button */}
        <div className="flex justify-end p-5">
          <button
            onClick={() => setMobileOpen(false)}
            className="text-graphite-light hover:text-graphite text-2xl leading-none"
            aria-label="Fechar menu"
          >
            ✕
          </button>
        </div>

        {/* Logo inside panel */}
        <div className="px-8 mb-8">
          <span className="font-display text-3xl text-graphite">Ginnas</span>
          <div className="mt-1 w-10 h-[2px] bg-gradient-to-r from-rose-salon to-gold" />
        </div>

        {/* Links */}
        <ul className="flex flex-col gap-1 px-6">
          {navLinks.map(({ label, target }, i) => (
            <li key={target}>
              <button
                onClick={() => scrollTo(target)}
                className="w-full text-left px-4 py-3 rounded-lg text-graphite-light hover:text-graphite hover:bg-nude-light/60 transition-all duration-300 font-medium text-base"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>

        {/* CTA */}
        <div className="px-8 mt-8 space-y-3">
          <button
            onClick={() => scrollTo('agendamento')}
            className="btn-cta w-full py-3 rounded-full text-sm tracking-wide cursor-pointer"
          >
            Agende Agora
          </button>
          {showInstallOption && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false)
                onInstallClick?.()
              }}
              className="w-full py-2.5 px-4 rounded-full text-xs font-semibold border border-rose-salon/35 text-graphite hover:bg-nude-light/50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <svg className="w-4 h-4 text-rose-salon" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              Adicionar à Tela Inicial
            </button>
          )}
        </div>

        {/* Social link */}
        <div className="absolute bottom-8 left-0 w-full px-8">
          <a
            href="https://www.instagram.com/salaoginnas_"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm text-graphite-light hover:text-rose-salon transition-colors"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
            </svg>
            @salaoginnas_
          </a>
        </div>
      </div>
    </>
  )
}
