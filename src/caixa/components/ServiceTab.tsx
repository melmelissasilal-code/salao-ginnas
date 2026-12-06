import { useEffect, useMemo, useState } from 'react';
import { Check, Gift, MessageCircle, Sparkles, Trash2 } from 'lucide-react';
import {
  DEFAULT_PROFESSIONALS,
  DEFAULT_SERVICES,
  getProfessionalLabel,
} from '../domain/defaults';
import {
  BABYLISS_ADDON_PRICE,
  calculateCommission,
  calculateServiceTotal,
  formatBRL,
  formatDateBR,
  getDefaultCommissionRate,
  getLocalDateISO,
  safeNumber,
} from '../domain/pricing';
import { buildWhatsAppShareUrl, formatWhatsAppServiceLine } from '../domain/formatters';
import {
  PAYMENT_LABELS,
  type Client,
  type ClientPackage,
  type PaymentMethod,
  type Professional,
  type SalonProfessional,
  type SalonServiceItem,
  type Transaction,
} from '../domain/types';
import type { NewTransactionInput } from '../services/storageService';
import type { ToastKind } from './Toast';

interface ServiceTabProps {
  transactions: Transaction[];
  professionals?: SalonProfessional[];
  services?: SalonServiceItem[];
  clients?: Client[];
  packages?: ClientPackage[];
  onSaveTransaction: (input: NewTransactionInput) => Promise<Transaction>;
  onConsumePackageSession?: (pkg: ClientPackage) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

export function ServiceTab({
  transactions,
  professionals = DEFAULT_PROFESSIONALS,
  services = DEFAULT_SERVICES,
  clients = [],
  packages = [],
  onSaveTransaction,
  onConsumePackageSession,
  onDeleteTransaction,
  onNotify,
}: ServiceTabProps) {
  const activeProfessionals = useMemo(() => {
    const active = professionals.filter((p) => p.active);
    return active.length > 0 ? active : DEFAULT_PROFESSIONALS;
  }, [professionals]);

  const quickServices = useMemo(() => {
    const active = services.filter((s) => s.active && s.isQuick && s.basePrice > 0);
    return active.length > 0 ? active : DEFAULT_SERVICES.filter((s) => s.isQuick);
  }, [services]);

  const otherServices = useMemo(() => {
    const active = services.filter((s) => s.active && (!s.isQuick || s.basePrice <= 0));
    return active.length > 0 ? active : DEFAULT_SERVICES.filter((s) => !s.isQuick);
  }, [services]);

  const [professional, setProfessional] = useState<Professional>(
    activeProfessionals[0]?.slug || 'gina'
  );
  const [commissionRate, setCommissionRate] = useState<string>(
    String(activeProfessionals[0]?.defaultCommissionRate ?? 0)
  );
  const [selectedService, setSelectedService] = useState<string>('Escova Médio');
  const [basePriceInput, setBasePriceInput] = useState<string>('60');
  const [hasBabyliss, setHasBabyliss] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [clientName, setClientName] = useState<string>('');
  const [todayISO, setTodayISO] = useState<string>(() => getLocalDateISO());
  const [date, setDate] = useState<string>(todayISO);
  const [saving, setSaving] = useState<boolean>(false);
  const [usingPackageId, setUsingPackageId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const matchingPackages = useMemo(() => {
    const target = clientName.trim().toLowerCase();
    if (target.length < 2) return [];
    return packages.filter(
      (p) =>
        p.active &&
        p.usedSessions < p.totalSessions &&
        p.clientName.trim().toLowerCase() === target
    );
  }, [packages, clientName]);

  const handleUsePackageSession = async (pkg: ClientPackage) => {
    if (!onConsumePackageSession) return;
    setUsingPackageId(pkg.id);
    try {
      await onConsumePackageSession(pkg);
      const desc = `[Pacote] ${selectedService.trim() || pkg.name} (${pkg.usedSessions + 1}/${pkg.totalSessions})`;
      await onSaveTransaction({
        date: date || todayISO,
        type: 'entrada_servico',
        description: desc,
        amount: 0,
        professional,
        paymentMethod,
        clientName: clientName.trim() || pkg.clientName,
        hasBabyliss: false,
        commissionRate: 0,
        commissionAmount: 0,
        salonShare: 0,
        source: 'balcao',
      });
      resetFormAfterSave();
      onNotify(
        'success',
        `Sessão ${pkg.usedSessions + 1}/${pkg.totalSessions} do pacote registrada!`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao usar sessão do pacote.');
    } finally {
      setUsingPackageId(null);
    }
  };

  useEffect(() => {
    const syncDay = () => {
      const currentDay = getLocalDateISO();
      setTodayISO((prevDay) => {
        if (prevDay !== currentDay) {
          setDate((prevDate) => (prevDate === prevDay ? currentDay : prevDate));
          return currentDay;
        }
        return prevDay;
      });
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncDay();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', syncDay);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', syncDay);
    };
  }, []);

  const selectedProfObj = useMemo(
    () => activeProfessionals.find((p) => p.slug === professional),
    [activeProfessionals, professional]
  );

  const showCommissionBox = Boolean(
    selectedProfObj &&
      (selectedProfObj.defaultCommissionRate > 0 ||
        selectedProfObj.slug === 'mary' ||
        selectedProfObj.slug === 'outro')
  );

  useEffect(() => {
    const nextRate = getDefaultCommissionRate(
      professional,
      selectedService,
      selectedProfObj?.defaultCommissionRate
    );
    setCommissionRate(String(nextRate));
  }, [professional, selectedService, selectedProfObj?.defaultCommissionRate]);

  const handleSelectProfessional = (prof: SalonProfessional) => {
    setProfessional(prof.slug);
    setCommissionRate(
      String(getDefaultCommissionRate(prof.slug, selectedService, prof.defaultCommissionRate))
    );
  };

  const basePrice = Math.max(0, safeNumber(basePriceInput, 0));
  const totalValue = calculateServiceTotal(basePrice, hasBabyliss);
  const commissionInfo = useMemo(
    () =>
      calculateCommission(
        totalValue,
        professional,
        showCommissionBox
          ? safeNumber(
              commissionRate,
              getDefaultCommissionRate(
                professional,
                selectedService,
                selectedProfObj?.defaultCommissionRate
              )
            )
          : 0,
        selectedService
      ),
    [totalValue, professional, commissionRate, showCommissionBox, selectedService, selectedProfObj]
  );

  const todayServices = useMemo(
    () =>
      transactions.filter(
        (tx) => tx.date === todayISO && tx.type === 'entrada_servico'
      ),
    [transactions, todayISO]
  );

  const handleSelectQuickEscova = (label: string, price: number) => {
    setSelectedService(label);
    setBasePriceInput(String(price));
  };

  const handleSelectFreeService = (label: string) => {
    setSelectedService(label);
    setHasBabyliss(false);
    setBasePriceInput('');
  };

  const resetFormAfterSave = () => {
    setClientName('');
    setHasBabyliss(false);
  };

  const buildTransactionInput = (): NewTransactionInput | null => {
    const cleanDesc = selectedService.trim();
    if (!cleanDesc) {
      onNotify('error', 'Escolha ou digite o nome do serviço.');
      return null;
    }

    const descriptionWithAddon = hasBabyliss
      ? `${cleanDesc} + Babyliss/Prancha`
      : cleanDesc;

    return {
      date: date || todayISO,
      type: 'entrada_servico',
      description: descriptionWithAddon,
      amount: totalValue,
      professional,
      paymentMethod,
      clientName: clientName.trim() || undefined,
      hasBabyliss,
      commissionRate: commissionInfo.commissionRate,
      commissionAmount: commissionInfo.commissionAmount,
      salonShare: commissionInfo.salonShare,
      source: 'balcao',
    };
  };

  const handleSave = async (sendToWhatsApp: boolean) => {
    const input = buildTransactionInput();
    if (!input) return;

    setSaving(true);
    try {
      const saved = await onSaveTransaction(input);
      resetFormAfterSave();

      if (sendToWhatsApp) {
        const line = formatWhatsAppServiceLine(saved, activeProfessionals);
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(line).catch(() => undefined);
        }
        window.open(buildWhatsAppShareUrl(line), '_blank', 'noopener,noreferrer');
        onNotify('success', 'Registrado e pronto para mandar no grupo!');
      } else {
        onNotify(
          'success',
          saved.amount > 0
            ? `Atendimento registrado: ${formatBRL(saved.amount)}`
            : 'Atendimento registrado! (Gina define o valor depois)'
        );
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar serviço.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Profissional */}
      <section className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider text-[#1C191D]/60 block">
          1. Quem atendeu?
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {activeProfessionals.map((prof) => {
            const active = professional === prof.slug;
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => handleSelectProfessional(prof)}
                className={`min-h-[48px] px-2 py-2.5 rounded-xl text-sm font-semibold transition-all border ${
                  active
                    ? 'bg-[#1C191D] text-white border-[#1C191D] shadow-sm'
                    : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15 hover:border-[#D48394]'
                }`}
              >
                {prof.name}
              </button>
            );
          })}
        </div>

        {showCommissionBox && (
          <div className="bg-[#FAF6F4] rounded-xl p-3 border border-[#D48394]/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="team-commission-rate" className="text-sm font-semibold text-[#1C191D]">
                Repasse {selectedProfObj?.name || 'Equipe'} (%):
              </label>
              <input
                id="team-commission-rate"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                className="w-20 min-h-[44px] px-3 rounded-xl bg-white border border-[#1C191D]/20 text-center font-bold text-base"
              />
              {professional === 'mary' && (
                <span className="text-[11px] font-medium text-[#1C191D]/60">
                  (Escova 50% · Demais 30%)
                </span>
              )}
            </div>
            <div className="text-xs sm:text-sm text-[#1C191D]/80 font-medium">
              Salão: <strong>{formatBRL(commissionInfo.salonShare)}</strong> · Repasse:{' '}
              <strong className="text-[#D48394]">{formatBRL(commissionInfo.commissionAmount)}</strong>
            </div>
          </div>
        )}
      </section>

      {/* 2. Serviços Rápidos */}
      <section className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider text-[#1C191D]/60 block">
          2. Escolha o serviço
        </span>

        <div className="grid grid-cols-2 gap-2">
          {quickServices.map((item) => {
            const active = selectedService === item.name;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectQuickEscova(item.name, item.basePrice)}
                className={`min-h-[54px] px-3 py-2.5 rounded-xl text-left transition-all border flex flex-col justify-center ${
                  active
                    ? 'bg-[#D48394] text-white border-[#D48394] shadow-sm'
                    : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15 hover:border-[#D48394]'
                }`}
              >
                <span className="text-sm font-bold leading-tight">{item.name}</span>
                <span className={`text-xs font-semibold ${active ? 'text-white/90' : 'text-[#D48394]'}`}>
                  {formatBRL(item.basePrice)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Adicional Babyliss/Prancha */}
        <label className="flex items-center justify-between gap-3 min-h-[50px] px-3.5 py-2.5 rounded-xl border border-[#D8B27A]/60 bg-[#D8B27A]/15 cursor-pointer select-none">
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={hasBabyliss}
              onChange={(e) => setHasBabyliss(e.target.checked)}
              className="w-5 h-5 accent-[#1C191D] rounded"
            />
            <span className="text-sm font-semibold text-[#1C191D] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#1C191D]" />
              + Babyliss ou Prancha
            </span>
          </div>
          <span className="text-sm font-bold text-[#1C191D]">
            + {formatBRL(BABYLISS_ADDON_PRICE)}
          </span>
        </label>

        {/* Serviços de valor livre */}
        <div className="pt-1">
          <span className="text-xs font-semibold text-[#1C191D]/60 block mb-2">
            Outros serviços (valor livre):
          </span>
          <div className="flex flex-wrap gap-2">
            {otherServices.map((srv) => {
              const active = selectedService === srv.name;
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => handleSelectFreeService(srv.name)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
                    active
                      ? 'bg-[#1C191D] text-white border-[#1C191D]'
                      : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                  }`}
                >
                  {srv.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Descrição e Valor Editável */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label htmlFor="service-name" className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Serviço
            </label>
            <input
              id="service-name"
              type="text"
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
              placeholder="Ex.: Mega Hair"
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-semibold"
            />
          </div>
          <div>
            <label htmlFor="service-price" className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Valor R$ (opcional — Gina define depois)
              {hasBabyliss ? ` → ${formatBRL(totalValue)}` : ''}
            </label>
            <input
              id="service-price"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={basePriceInput}
              onChange={(e) => setBasePriceInput(e.target.value)}
              placeholder="Opcional"
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-lg font-extrabold text-[#1C191D]"
            />
          </div>
        </div>
      </section>

      {/* 3. Pagamento e Ações */}
      <section className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider text-[#1C191D]/60 block">
          3. Pagamento & Finalizar
        </span>

        <div className="grid grid-cols-3 gap-2">
          {(['pix', 'dinheiro', 'cartao'] as PaymentMethod[]).map((method) => {
            const active = paymentMethod === method;
            return (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                className={`min-h-[46px] px-2 rounded-xl text-sm font-bold border transition-all ${
                  active
                    ? 'bg-[#D8B27A] text-[#1C191D] border-[#D8B27A] shadow-sm'
                    : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                }`}
              >
                {PAYMENT_LABELS[method]}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="client-name" className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Nome da cliente (opcional)
            </label>
            <input
              id="client-name"
              type="text"
              list="ginnas-clients-list"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Ex.: Mirela, Natacha..."
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
            />
            {clients.length > 0 && (
              <datalist id="ginnas-clients-list">
                {clients.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            )}
          </div>
          <div>
            <label htmlFor="service-date" className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Data
            </label>
            <input
              id="service-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-medium"
            />
          </div>
        </div>

        {/* Banner contextual discreto quando a cliente tem pacote ativo */}
        {matchingPackages.length > 0 && (
          <div className="space-y-2">
            {matchingPackages.map((pkg) => {
              const remaining = pkg.totalSessions - pkg.usedSessions;
              return (
                <div
                  key={pkg.id}
                  className="p-3 rounded-xl bg-[#D8B27A]/20 border border-[#D8B27A] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 text-xs text-[#1C191D]">
                    <Gift className="w-4 h-4 text-[#1C191D] shrink-0" />
                    <span>
                      <strong>Pacote ativo:</strong> {pkg.name} (restam{' '}
                      <strong>{remaining}</strong> de {pkg.totalSessions})
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={usingPackageId === pkg.id}
                    onClick={() => void handleUsePackageSession(pkg)}
                    className="min-h-[38px] px-3 rounded-lg bg-[#1C191D] text-white text-xs font-bold disabled:opacity-60"
                  >
                    {usingPackageId === pkg.id ? 'Registrando...' : 'Usar 1 sessão (R$ 0)'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Totalizador + Botões */}
        <div className="pt-1 flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/10">
            <span className="text-sm font-semibold text-[#1C191D]/70">Valor do atendimento</span>
            <span className="text-base sm:text-xl font-extrabold text-[#1C191D]">
              {totalValue > 0 ? formatBRL(totalValue) : 'A definir pela Gina'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(false)}
              className="min-h-[52px] px-4 rounded-xl bg-[#1C191D] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-60"
            >
              <Check className="w-5 h-5 text-[#D8B27A]" />
              {saving ? 'Registrando...' : 'Registrar Serviço'}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(true)}
              className="min-h-[52px] px-4 rounded-xl bg-[#D48394] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-60"
            >
              <MessageCircle className="w-5 h-5" />
              Registrar + Mandar no Grupo
            </button>
          </div>
        </div>
      </section>

      {/* Lançamentos de Hoje */}
      <section className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#1C191D]">
            Atendimentos registrados hoje ({formatDateBR(todayISO)})
          </h3>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#FAF6F4] text-[#1C191D]">
            {todayServices.length} itens
          </span>
        </div>

        {todayServices.length === 0 ? (
          <p className="text-sm text-[#1C191D]/60 py-2">Nenhum atendimento registrado hoje ainda.</p>
        ) : (
          <div className="space-y-2">
            {todayServices.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/10"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1C191D] truncate">{tx.description}</p>
                  <p className="text-xs text-[#1C191D]/70">
                    {getProfessionalLabel(tx.professional, activeProfessionals)} ·{' '}
                    {PAYMENT_LABELS[tx.paymentMethod]}
                    {tx.clientName ? ` · ${tx.clientName}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {tx.amount > 0 ? (
                    <span className="text-sm font-extrabold text-[#1C191D]">
                      {formatBRL(tx.amount)}
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#D8B27A]/25 text-[#1C191D]">
                      Valor a definir
                    </span>
                  )}
                  {confirmDeleteId === tx.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteTransaction(tx.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[36px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[36px] px-2 rounded-lg bg-white border border-[#1C191D]/20 text-xs font-semibold"
                      >
                        Não
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(tx.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#1C191D]/50 hover:text-red-600"
                      aria-label="Excluir lançamento"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
