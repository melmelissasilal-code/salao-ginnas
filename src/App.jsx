import { useState, useEffect } from 'react'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Portfolio from './components/Portfolio'
import PriceTable from './components/PriceTable'
import Testimonials from './components/Testimonials'
import BookingForm from './components/BookingForm'
import Location from './components/Location'
import Footer from './components/Footer'

function App() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [showInstallBanner, setShowInstallBanner] = useState(false)
  const [isIOS, setIsIOS] = useState(false)

  // Detect and handle PWA installation prompt
  useEffect(() => {
    const dismissed = localStorage.getItem('ginnas_pwa_dismissed')
    if (dismissed === 'true') return

    const userAgent = window.navigator.userAgent.toLowerCase()
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent)
    setIsIOS(isIOSDevice)

    // iOS check: if standalone mode is false, show install instructions
    if (isIOSDevice && !window.navigator.standalone) {
      const timer = setTimeout(() => setShowInstallBanner(true), 3000)
      return () => clearTimeout(timer)
    }

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setTimeout(() => setShowInstallBanner(true), 3000)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
  }, [])

  const handleInstallClick = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    console.log(`PWA install outcome: ${outcome}`)
    setDeferredPrompt(null)
    setShowInstallBanner(false)
  }

  const handleDismiss = () => {
    localStorage.setItem('ginnas_pwa_dismissed', 'true')
    setShowInstallBanner(false)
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

  return (
    <div className="min-h-screen bg-offwhite overflow-x-hidden w-full max-w-[100vw]">
      <Navbar />
      <Hero />
      <div className="animate-section section-hidden">
        <Portfolio />
      </div>
      <div className="animate-section section-hidden">
        <PriceTable />
      </div>
      <div className="animate-section section-hidden">
        <Testimonials />
      </div>
      <div className="animate-section section-hidden">
        <BookingForm />
      </div>
      <div className="animate-section section-hidden">
        <Location />
      </div>
      <Footer />

      {/* PWA Install Banner */}
      {showInstallBanner && (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md bg-white/95 backdrop-blur-md border border-rose-salon/20 p-4 rounded-2xl shadow-2xl z-50 animate-fade-in-up flex flex-col gap-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-rose-salon/10 flex items-center justify-center border border-rose-salon/20 shrink-0">
                <img src="/images/pwa-icon-192.png" alt="Ginnas Logo" className="w-10 h-10 object-contain rounded-lg" />
              </div>
              <div>
                <h4 className="font-display font-semibold text-gray-800 text-sm">Aplicativo Salão Ginnas</h4>
                <p className="text-xs text-gray-500">Instale em seu celular para agendar mais rápido!</p>
              </div>
            </div>
            <button onClick={handleDismiss} className="text-gray-400 hover:text-gray-600 transition-colors p-1" aria-label="Fechar">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          
          {isIOS ? (
            <div className="text-xs text-gray-600 bg-nude-light/50 p-2.5 rounded-lg border border-nude-dark/15 flex flex-col gap-1">
              <p>
                Para instalar no seu iPhone, toque no botão de compartilhar 
                <svg className="inline h-4 w-4 text-rose-salon mx-1 align-text-bottom" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                no Safari.
              </p>
              <p>
                Depois selecione a opção <span className="font-bold text-rose-salon">Adicionar à Tela de Início</span>.
              </p>
            </div>
          ) : (
            <div className="flex gap-2 justify-end">
              <button onClick={handleDismiss} className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-gray-700 transition-colors">
                Agora não
              </button>
              <button onClick={handleInstallClick} className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-salon to-gold rounded-lg shadow-md hover:brightness-105 active:scale-95 transition-all">
                Instalar App ✨
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default App
