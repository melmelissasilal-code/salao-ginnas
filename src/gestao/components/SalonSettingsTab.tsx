import { useEffect, useState } from 'react';
import { ExternalLink, LogOut, Save, ShieldCheck, Store } from 'lucide-react';
import { safeNumber } from '../../caixa/domain/pricing';
import type { AuthUserProfile, SalonProfile } from '../../caixa/domain/types';
import { storageService } from '../../caixa/services/storageService';
import type { ToastKind } from '../../caixa/components/Toast';

interface SalonSettingsTabProps {
  salon: SalonProfile;
  authUser: AuthUserProfile | null;
  onSaveSalon: (
    patch: Partial<Omit<SalonProfile, 'id' | 'createdAt' | 'updatedAt'>>
  ) => Promise<SalonProfile>;
  onSignOut: () => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

export function SalonSettingsTab({
  salon,
  authUser,
  onSaveSalon,
  onSignOut,
  onNotify,
}: SalonSettingsTabProps) {
  const [name, setName] = useState<string>(salon.name);
  const [slug, setSlug] = useState<string>(salon.slug);
  const [whatsapp, setWhatsapp] = useState<string>(salon.whatsapp);
  const [instagram, setInstagram] = useState<string>(salon.instagram);
  const [address, setAddress] = useState<string>(salon.address);
  const [openingHours, setOpeningHours] = useState<string>(salon.openingHours);
  const [cardDebitFeePct, setCardDebitFeePct] = useState<string>(String(salon.cardDebitFeePct));
  const [cardCreditFeePct, setCardCreditFeePct] = useState<string>(String(salon.cardCreditFeePct));
  const [googleReviewUrl, setGoogleReviewUrl] = useState<string>(salon.googleReviewUrl || '');
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    setName(salon.name);
    setSlug(salon.slug);
    setWhatsapp(salon.whatsapp);
    setInstagram(salon.instagram);
    setAddress(salon.address);
    setOpeningHours(salon.openingHours);
    setCardDebitFeePct(String(salon.cardDebitFeePct));
    setCardCreditFeePct(String(salon.cardCreditFeePct));
    setGoogleReviewUrl(salon.googleReviewUrl || '');
  }, [salon]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('error', 'Informe o nome do salão.');
      return;
    }
    setSaving(true);
    try {
      await onSaveSalon({
        name: name.trim(),
        slug: slug.trim(),
        whatsapp: whatsapp.trim(),
        instagram: instagram.trim(),
        address: address.trim(),
        openingHours: openingHours.trim(),
        cardDebitFeePct: Math.max(0, safeNumber(cardDebitFeePct, 0)),
        cardCreditFeePct: Math.max(0, safeNumber(cardCreditFeePct, 0)),
        googleReviewUrl: googleReviewUrl.trim() || undefined,
      });
      onNotify('success', 'Dados do salão salvos!');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar configurações.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white rounded-2xl p-4 sm:p-5 border border-[#1C191D]/10 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[#D48394]" />
            <h2 className="text-sm font-extrabold text-[#1C191D]">
              Perfil do Salão &amp; Parâmetros SaaS
            </h2>
          </div>
          <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-full bg-[#1C191D] text-[#D8B27A]">
            Plano {salon.plan}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Nome do Salão
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Slug SaaS (identificador da unidade)
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">WhatsApp</label>
            <input
              type="text"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">Instagram</label>
            <input
              type="text"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">Endereço</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Horário de Funcionamento
            </label>
            <input
              type="text"
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Taxa Maquininha Débito (%)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={cardDebitFeePct}
              onChange={(e) => setCardDebitFeePct(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-bold"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Taxa Maquininha Crédito (%)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={cardCreditFeePct}
              onChange={(e) => setCardCreditFeePct(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-bold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Link de Avaliação no Google Maps (usado no pós-atendimento)
            </label>
            <input
              type="url"
              value={googleReviewUrl}
              onChange={(e) => setGoogleReviewUrl(e.target.value)}
              placeholder="https://g.page/r/..."
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Save className="w-4 h-4 text-[#D8B27A]" />
          {saving ? 'Salvando...' : 'Salvar Dados do Salão'}
        </button>
      </form>

      {/* Segurança, Sessão & Atalhos */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#1C191D]/10 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#D48394]" />
          <h3 className="text-sm font-extrabold text-[#1C191D]">Sessão &amp; Acessos</h3>
        </div>
        <p className="text-xs text-[#1C191D]/75">
          Modo de dados: <strong>{storageService.mode === 'supabase' ? 'Supabase Nuvem' : 'LocalStorage (Offline)'}</strong>
          {authUser ? ` · Conectada como ${authUser.displayName} (${authUser.role})` : ' · Sessão por PIN de transição'}
        </p>

        <div className="flex flex-wrap gap-2">
          <a
            href="/caixa"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Abrir Balcão (/caixa)
          </a>
          <a
            href="/"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Abrir Site Público (/)
          </a>
          {storageService.mode === 'supabase' && (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="min-h-[40px] px-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 ml-auto"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair da Conta
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
