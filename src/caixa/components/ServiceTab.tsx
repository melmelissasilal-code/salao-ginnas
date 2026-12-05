import { useMemo, useState } from 'react';
import { Check, MessageCircle, Sparkles, Trash2 } from 'lucide-react';
import {
  BABYLISS_ADDON_PRICE,
  FREE_VALUE_SERVICES,
  QUICK_ESCOVA_SERVICES,
  calculateCommission,
  calculateServiceTotal,
  formatBRL,
  formatDateBR,
  getLocalDateISO,
  safeNumber,
} from '../domain/pricing';
import { buildWhatsAppShareUrl, formatWhatsAppServiceLine } from '../domain/formatters';
import {
  PAYMENT_LABELS,
  PROFESSIONAL_LABELS,
  type PaymentMethod,
  type Professional,
  type Transaction,
} from '../domain/types';
import type { NewTransactionInput } from '../services/storageService';
import type { ToastKind } from './Toast';

interface ServiceTabProps {
  transactions: Transaction[];
  onSaveTransaction: (input: NewTransactionInput) => Promise<Transaction>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

export function ServiceTab({
  transactions,
  onSaveTransaction,
  onDeleteTransaction,
  onNotify,
}: ServiceTabProps) {
  const [professional, setProfessional] = useState<Professional>('mae');
  const [commissionRate, setCommissionRate] = useState<string>('50');
  const [selectedService, setSelectedService] = useState<string>('Escova Médio');
  const [basePriceInput, setBasePriceInput] = useState<string>('60');
  const [hasBabyliss, setHasBabyliss] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [clientName, setClientName] = useState<string>('');
  const [date, setDate] = useState<string>(getLocalDateISO());
  const [saving, setSaving] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const basePrice = Math.max(0, safeNumber(basePriceInput, 0));
  const totalValue = calculateServiceTotal(basePrice, hasBabyliss);
  const commissionInfo = useMemo(
    () => calculateCommission(totalValue, professional, safeNumber(commissionRate, 50)),
    [totalValue, professional, commissionRate]
  );

  const todayISO = getLocalDateISO();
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
        const line = formatWhatsAppServiceLine(saved);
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
            : 'Atendimento registrado! (Mãe define o valor depois)'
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
        <div className="grid grid-cols-3 gap-2">
          {(['mae', 'mary', 'manicure'] as Professional[]).map((prof) => {
            const active = professional === prof;
            return (
              <button
                key={prof}
                type="button"
                onClick={() => setProfessional(prof)}
                className={`min-h-[48px] px-2 py-2.5 rounded-xl text-sm font-semibold transition-all border ${
                  active
                    ? 'bg-[#1C191D] text-white border-[#1C191D] shadow-sm'
                    : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15 hover:border-[#D48394]'
                }`}
              >
                {prof === 'mae' ? 'Mãe (Ginna)' : prof === 'mary' ? 'Mary' : 'Manicure'}
              </button>
            );
          })}
        </div>

        {professional === 'manicure' && (
          <div className="bg-[#FAF6F4] rounded-xl p-3 border border-[#D48394]/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="manicure-rate" className="text-sm font-semibold text-[#1C191D]">
                Repasse Manicure (%):
              </label>
              <input
                id="manicure-rate"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                className="w-20 min-h-[44px] px-3 rounded-xl bg-white border border-[#1C191D]/20 text-center font-bold text-base"
              />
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
          {QUICK_ESCOVA_SERVICES.map((item) => {
            const active = selectedService === item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectQuickEscova(item.label, item.price)}
                className={`min-h-[54px] px-3 py-2.5 rounded-xl text-left transition-all border flex flex-col justify-center ${
                  active
                    ? 'bg-[#D48394] text-white border-[#D48394] shadow-sm'
                    : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15 hover:border-[#D48394]'
                }`}
              >
                <span className="text-sm font-bold leading-tight">{item.label}</span>
                <span className={`text-xs font-semibold ${active ? 'text-white/90' : 'text-[#D48394]'}`}>
                  {formatBRL(item.price)}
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
            {FREE_VALUE_SERVICES.map((srv) => {
              const active = selectedService === srv;
              return (
                <button
                  key={srv}
                  type="button"
                  onClick={() => handleSelectFreeService(srv)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
                    active
                      ? 'bg-[#1C191D] text-white border-[#1C191D]'
                      : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                  }`}
                >
                  {srv}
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
              Valor R$ (opcional — Mãe define depois)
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
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Ex.: Mirela, Natacha..."
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
            />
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

        {/* Totalizador + Botões */}
        <div className="pt-1 flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/10">
            <span className="text-sm font-semibold text-[#1C191D]/70">Valor do atendimento</span>
            <span className="text-base sm:text-xl font-extrabold text-[#1C191D]">
              {totalValue > 0 ? formatBRL(totalValue) : 'A definir pela Mãe'}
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
                    {PROFESSIONAL_LABELS[tx.professional]} · {PAYMENT_LABELS[tx.paymentMethod]}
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
