import { useEffect } from 'react';

export default function InstallAppModal({
  open,
  onClose,
  canPromptNatively,
  isIOS,
  isAndroid,
  isInAppBrowser,
  onNativeInstall,
}) {
  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const renderInstructions = () => {
    if (canPromptNatively) {
      return (
        <div className="space-y-4">
          <p className="text-sm text-graphite-light leading-relaxed">
            Seu aparelho permite instalar o aplicativo do <strong className="text-graphite">Salão Ginnas</strong> diretamente com um toque, sem precisar baixar na loja.
          </p>
          <button
            type="button"
            onClick={onNativeInstall}
            className="btn-cta w-full py-3.5 px-5 rounded-xl text-sm tracking-wide cursor-pointer"
          >
            Instalar Aplicativo Agora
          </button>
        </div>
      );
    }

    if (isInAppBrowser) {
      return (
        <div className="space-y-3">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 leading-relaxed">
            Você abriu o site dentro do navegador interno (Instagram, WhatsApp ou Facebook), que bloqueia a instalação direta.
          </div>
          <ol className="space-y-2.5 text-sm text-graphite">
            <li className="flex gap-2.5">
              <span className="w-6 h-6 rounded-full bg-rose-salon/15 text-rose-dark font-bold text-xs flex items-center justify-center shrink-0">1</span>
              <span>Toque nos três pontinhos (<strong>⋮</strong> ou <strong>•••</strong>) no canto da tela.</span>
            </li>
            <li className="flex gap-2.5">
              <span className="w-6 h-6 rounded-full bg-rose-salon/15 text-rose-dark font-bold text-xs flex items-center justify-center shrink-0">2</span>
              <span>Escolha <strong>Abrir no Chrome</strong> (Android) ou <strong>Abrir no Safari</strong> (iPhone).</span>
            </li>
            <li className="flex gap-2.5">
              <span className="w-6 h-6 rounded-full bg-rose-salon/15 text-rose-dark font-bold text-xs flex items-center justify-center shrink-0">3</span>
              <span>Depois toque novamente em <strong>Instalar App</strong>.</span>
            </li>
          </ol>
        </div>
      );
    }

    if (isIOS) {
      return (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-salon">
            Passo a passo no iPhone / iPad (Safari)
          </p>
          <ol className="space-y-2.5 text-sm text-graphite">
            <li className="flex gap-2.5 items-start">
              <span className="w-6 h-6 rounded-full bg-rose-salon/15 text-rose-dark font-bold text-xs flex items-center justify-center shrink-0">1</span>
              <span>
                Toque no ícone de <strong>Compartilhar</strong>{' '}
                <svg className="inline h-4 w-4 text-rose-salon align-text-bottom" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>{' '}
                na barra inferior do Safari.
              </span>
            </li>
            <li className="flex gap-2.5 items-start">
              <span className="w-6 h-6 rounded-full bg-rose-salon/15 text-rose-dark font-bold text-xs flex items-center justify-center shrink-0">2</span>
              <span>Role as opções para baixo e toque em <strong>Adicionar à Tela de Início</strong>.</span>
            </li>
            <li className="flex gap-2.5 items-start">
              <span className="w-6 h-6 rounded-full bg-rose-salon/15 text-rose-dark font-bold text-xs flex items-center justify-center shrink-0">3</span>
              <span>Toque em <strong>Adicionar</strong> no canto superior direito.</span>
            </li>
          </ol>
        </div>
      );
    }

    if (isAndroid) {
      return (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-salon">
            Passo a passo no Android (Chrome)
          </p>
          <ol className="space-y-2.5 text-sm text-graphite">
            <li className="flex gap-2.5 items-start">
              <span className="w-6 h-6 rounded-full bg-rose-salon/15 text-rose-dark font-bold text-xs flex items-center justify-center shrink-0">1</span>
              <span>Toque no menu <strong>⋮</strong> no canto superior direito do navegador.</span>
            </li>
            <li className="flex gap-2.5 items-start">
              <span className="w-6 h-6 rounded-full bg-rose-salon/15 text-rose-dark font-bold text-xs flex items-center justify-center shrink-0">2</span>
              <span>Toque em <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</span>
            </li>
            <li className="flex gap-2.5 items-start">
              <span className="w-6 h-6 rounded-full bg-rose-salon/15 text-rose-dark font-bold text-xs flex items-center justify-center shrink-0">3</span>
              <span>Confirme tocando em <strong>Instalar</strong>.</span>
            </li>
          </ol>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-rose-salon">
          Instalar no Computador (Chrome ou Edge)
        </p>
        <ol className="space-y-2.5 text-sm text-graphite">
          <li className="flex gap-2.5 items-start">
            <span className="w-6 h-6 rounded-full bg-rose-salon/15 text-rose-dark font-bold text-xs flex items-center justify-center shrink-0">1</span>
            <span>Clique no ícone de instalação na barra de endereços (canto direito) ou abra o menu <strong>⋮</strong>.</span>
          </li>
          <li className="flex gap-2.5 items-start">
            <span className="w-6 h-6 rounded-full bg-rose-salon/15 text-rose-dark font-bold text-xs flex items-center justify-center shrink-0">2</span>
            <span>Selecione <strong>Instalar Salão Ginnas</strong> e confirme.</span>
          </li>
        </ol>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-app-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-graphite/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-offwhite border border-rose-salon/20 shadow-2xl p-6 space-y-5 animate-fade-in-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl overflow-hidden bg-rose-salon/10 border border-rose-salon/20 flex items-center justify-center shrink-0">
              <img
                src="/images/pwa-icon-192.png"
                alt="Ícone Salão Ginnas"
                className="w-10 h-10 object-contain rounded-xl"
              />
            </div>
            <div>
              <h3
                id="install-app-modal-title"
                className="font-display text-lg font-bold text-graphite"
              >
                Instalar App Salão Ginnas
              </h3>
              <p className="text-xs text-graphite-light">
                Acesso direto da tela inicial do seu celular
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de instalação"
            className="w-8 h-8 rounded-full flex items-center justify-center text-graphite-light hover:text-graphite hover:bg-nude-light/60 transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-white p-2.5 border border-nude-light/80">
            <span className="block text-xs font-semibold text-graphite">Ícone na Tela</span>
            <span className="text-[11px] text-graphite-light">Acesso em 1 toque</span>
          </div>
          <div className="rounded-xl bg-white p-2.5 border border-nude-light/80">
            <span className="block text-xs font-semibold text-graphite">Tela Cheia</span>
            <span className="text-[11px] text-graphite-light">Visual de app</span>
          </div>
          <div className="rounded-xl bg-white p-2.5 border border-nude-light/80">
            <span className="block text-xs font-semibold text-graphite">Leve</span>
            <span className="text-[11px] text-graphite-light">Não ocupa memória</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 border border-nude-light/80">
          {renderInstructions()}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-graphite-light hover:text-graphite hover:bg-nude-light/50 transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
