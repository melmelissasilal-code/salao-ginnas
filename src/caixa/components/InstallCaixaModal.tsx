import { useEffect } from 'react';
import { Download, ExternalLink, MoreVertical, Share, Smartphone, X } from 'lucide-react';

interface InstallCaixaModalProps {
  open: boolean;
  onClose: () => void;
  canPromptNatively: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isInAppBrowser: boolean;
  onNativeInstall: () => void;
  appName?: string;
  subtitle?: string;
}

export function InstallCaixaModal({
  open,
  onClose,
  canPromptNatively,
  isIOS,
  isAndroid,
  isInAppBrowser,
  onNativeInstall,
  appName = 'Serviços Ginnas',
  subtitle = 'Salve na tela inicial para lançar atendimentos rápido',
}: InstallCaixaModalProps) {
  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-caixa-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C191D]/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#FAF6F4] border border-[#D8B27A]/40 shadow-2xl p-5 space-y-4 text-[#1C191D]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#1C191D] text-[#D8B27A] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 id="install-caixa-title" className="text-base font-extrabold text-[#1C191D]">
                Instalar App {appName}
              </h2>
              <p className="text-xs text-[#1C191D]/70">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de instalação"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#1C191D]/60 hover:bg-[#1C191D]/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-white rounded-xl p-4 border border-[#1C191D]/10 space-y-3 text-sm">
          {canPromptNatively ? (
            <>
              <p className="text-xs text-[#1C191D]/80 leading-relaxed">
                Instale o atalho do <strong>{appName}</strong> como aplicativo separado do site público.
              </p>
              <button
                type="button"
                onClick={onNativeInstall}
                className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4 text-[#D8B27A]" />
                Instalar Aplicativo Agora
              </button>
            </>
          ) : isInAppBrowser ? (
            <div className="space-y-2.5">
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                <ExternalLink className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Você abriu o link dentro do WhatsApp/Instagram. Abra no navegador principal para instalar.
                </span>
              </div>
              <ol className="space-y-2 text-xs text-[#1C191D]/85">
                <li>1. Toque nos 3 pontinhos (<strong>⋮</strong> ou <strong>•••</strong>) no canto da tela.</li>
                <li>2. Escolha <strong>Abrir no Chrome</strong> ou <strong>Abrir no Safari</strong>.</li>
                <li>3. Toque novamente em <strong>Instalar</strong> aqui no topo.</li>
              </ol>
            </div>
          ) : isIOS ? (
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#D48394]">
                No iPhone / iPad (Safari)
              </p>
              <ol className="space-y-2 text-xs text-[#1C191D]/85">
                <li className="flex items-center gap-2">
                  <Share className="w-4 h-4 text-[#D48394] shrink-0" />
                  <span>1. Toque em <strong>Compartilhar</strong> na barra inferior do Safari.</span>
                </li>
                <li>2. Role e toque em <strong>Adicionar à Tela de Início</strong>.</li>
                <li>3. Confirme em <strong>Adicionar</strong>.</li>
              </ol>
            </div>
          ) : isAndroid ? (
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#D48394]">
                No Android (Chrome)
              </p>
              <ol className="space-y-2 text-xs text-[#1C191D]/85">
                <li className="flex items-center gap-2">
                  <MoreVertical className="w-4 h-4 text-[#D48394] shrink-0" />
                  <span>1. Toque no menu <strong>⋮</strong> no canto superior direito.</span>
                </li>
                <li>2. Toque em <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
                <li>3. Confirme tocando em <strong>Instalar</strong>.</li>
              </ol>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#D48394]">
                No Computador (Chrome ou Edge)
              </p>
              <p className="text-xs text-[#1C191D]/85 leading-relaxed">
                Clique no ícone de instalação na barra de endereços ou abra o menu <strong>⋮</strong> e escolha <strong>Instalar {appName}</strong>.
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] rounded-xl bg-white border border-[#1C191D]/15 text-xs font-bold text-[#1C191D]"
        >
          Entendi
        </button>
      </div>
    </div>
  );
}
