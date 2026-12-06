import { useState, useEffect } from 'react'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Portfolio from './components/Portfolio'
import PriceTable from './components/PriceTable'
import Testimonials from './components/Testimonials'
import BookingForm from './components/BookingForm'
import Location from './components/Location'
import Footer from './components/Footer'
import InstallAppModal from './components/InstallAppModal'
import { usePwaInstall } from './hooks/usePwaInstall'
import { buildSalonWhatsAppUrl } from './config/salon'

function App() {
  const {
    isStandalone,
    isIOS,
    isAndroid,
    isInAppBrowser,
    canPromptNatively,
    showBanner,
    dismissBanner,
    promptInstall,
  } = usePwaInstall('ginnas_pwa_dismissed')

  const [showInstallModal, setShowInstallModal] = useState(false)
  const [preselectedService, setPreselectedService] = useState(null)

  const handleSelectPortfolioService = (serviceName) => {
    setPreselectedService({ name: serviceName, nonce: Date.now() })
    document.getElementById('agendamento')?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleInstallAction = async () => {
    if (canPromptNatively) {
      const outcome = await promptInstall()
      if (outcome === 'instructions') {
        setShowInstallModal(true)
      }
      return
    }
    setShowInstallModal(true)
  }

  const handleModalNativeInstall = async () => {
    const outcome = await promptInstall()
    if (outcome === 'accepted') {
      setShowInstallModal(false)
    }
  }

  // Intersection Observer for scroll animations
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('section-visible')
            entry.target.classList.remove('section-hidden')
          }
        })
      },
      { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
    )

    const sections = document.querySelectorAll('.animate-section')
    sections.forEach((section) => observer.observe(section))

    return () => observer.disconnect()
  }, [])

  const showInstallOption = !isStandalone
  const isBannerVisible =
    showInstallOption && showBanner && (canPromptNatively || isIOS || isAndroid)

  return (
    <div className="min-h-screen bg-offwhite overflow-x-hidden w-full max-w-[100vw]">
      <Navbar
        showInstallOption={showInstallOption}
        onInstallClick={handleInstallAction}
      />
      <Hero
        showInstallOption={showInstallOption}
        onInstallClick={handleInstallAction}
      />
      <div className="animate-section section-hidden">
        <Portfolio onSelectService={handleSelectPortfolioService} />
      </div>
      <div className="animate-section section-hidden">
        <PriceTable />
      </div>
      <div className="animate-section section-hidden">
        <Testimonials />
      </div>
      <div className="animate-section section-hidden">
        <BookingForm preselectedService={preselectedService} />
      </div>
      <div className="animate-section section-hidden">
        <Location />
      </div>
      <Footer
        showInstallOption={showInstallOption}
        onInstallClick={handleInstallAction}
      />

      {/* Botão flutuante discreto do WhatsApp (oculto enquanto o banner PWA estiver aberto) */}
      {!isBannerVisible && (
        <a
          href={buildSalonWhatsAppUrl('Olá! Vim pelo site do Salão Ginnas e gostaria de informações.')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar com o Salão Ginnas no WhatsApp"
          className="fixed bottom-5 right-5 z-30 w-13 h-13 rounded-full bg-[#25D366] text-white shadow-xl hover:scale-105 active:scale-95 transition-transform flex items-center justify-center"
        >
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
          </svg>
        </a>
      )}

      {/* PWA Install Banner */}
      {isBannerVisible && (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md bg-white/95 backdrop-blur-md border border-rose-salon/20 p-4 rounded-2xl shadow-2xl z-40 animate-fade-in-up flex flex-col gap-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-rose-salon/10 flex items-center justify-center border border-rose-salon/20 shrink-0">
                <img src="/images/pwa-icon-192.png" alt="Ginnas Logo" className="w-10 h-10 object-contain rounded-lg" />
              </div>
              <div>
                <h4 className="font-display font-semibold text-gray-800 text-sm">Aplicativo Salão Ginnas</h4>
                <p className="text-xs text-gray-500">Adicione à tela do celular para agendar mais rápido!</p>
              </div>
            </div>
            <button onClick={dismissBanner} className="text-gray-400 hover:text-gray-600 transition-colors p-1 cursor-pointer" aria-label="Fechar">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {isIOS && !canPromptNatively ? (
            <div className="space-y-2">
              <div className="text-xs text-gray-600 bg-nude-light/50 p-2.5 rounded-lg border border-nude/30 flex flex-col gap-1">
                <p>
                  No Safari, toque em <strong>Compartilhar</strong>{' '}
                  <svg className="inline h-4 w-4 text-rose-salon mx-0.5 align-text-bottom" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                  </svg>{' '}
                  e depois em <span className="font-bold text-rose-salon">Adicionar à Tela de Início</span>.
                </p>
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={dismissBanner} className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-gray-700 transition-colors cursor-pointer">
                  Agora não
                </button>
                <button onClick={handleInstallAction} className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-salon to-gold rounded-lg shadow-md hover:brightness-105 active:scale-95 transition-all cursor-pointer">
                  Ver Passo a Passo
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2 justify-end">
              <button onClick={dismissBanner} className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-gray-700 transition-colors cursor-pointer">
                Agora não
              </button>
              <button onClick={handleInstallAction} className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-salon to-gold rounded-lg shadow-md hover:brightness-105 active:scale-95 transition-all cursor-pointer">
                Instalar App
              </button>
            </div>
          )}
        </div>
      )}

      <InstallAppModal
        open={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        canPromptNatively={canPromptNatively}
        isIOS={isIOS}
        isAndroid={isAndroid}
        isInAppBrowser={isInAppBrowser}
        onNativeInstall={handleModalNativeInstall}
      />
    </div>
  )
}

export default App
