import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  MessageCircle,
  Pencil,
  Receipt,
  Scissors,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { ToastKind } from '../../caixa/components/Toast';
import {
  computeDetailedDreReport,
  filterTransactionsByDateRange,
  listAvailableMonths,
  listAvailableWeeks,
} from '../../caixa/domain/dashboard';
import { DEFAULT_PROFESSIONALS } from '../../caixa/domain/defaults';
import {
  buildWhatsAppShareUrl,
  formatRepasseReport,
} from '../../caixa/domain/formatters';
import { formatBRL, formatDateBR, getLocalDateISO, safeNumber } from '../../caixa/domain/pricing';
import {
  PAYMENT_LABELS,
  type PaymentMethod,
  type SalonProfessional,
  type SalonProfile,
  type Transaction,
} from '../../caixa/domain/types';
import type { NewTransactionInput, storageService } from '../../caixa/services/storageService';

interface DreRepasseTabProps {
  transactions: Transaction[];
  professionals: SalonProfessional[];
  salon: SalonProfile;
  onSaveTransaction: (input: NewTransactionInput) => Promise<Transaction>;
  onUpdateTransaction: (
    id: string,
    patch: Parameters<typeof storageService.updateTransaction>[1]
  ) => Promise<Transaction>;
  onDeleteTransaction?: (id: string) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

type DrePeriodMode = 'semana' | 'mes' | 'tudo';

export function DreRepasseTab({
  transactions,
  professionals,
  salon,
  onSaveTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onNotify,
}: DreRepasseTabProps) {
  const todayISO = getLocalDateISO();
  const activeProfessionals = useMemo(
    () => (professionals.length > 0 ? professionals : DEFAULT_PROFESSIONALS),
    [professionals]
  );

  const availableWeeks = useMemo(
    () => listAvailableWeeks(transactions, todayISO),
    [transactions, todayISO]
  );
  const availableMonths = useMemo(
    () => listAvailableMonths(transactions, todayISO),
    [transactions, todayISO]
  );

  const [periodMode, setPeriodMode] = useState<DrePeriodMode>('semana');
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(
    () => availableWeeks[0]?.key ?? todayISO
  );
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(
    () => availableMonths[0]?.key ?? todayISO.slice(0, 7)
  );
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    produto_material: true,
    compra_cabelo: true,
    conta_salao: true,
    retirada_pessoal: true,
  });
  const [selectedProfSlug, setSelectedProfSlug] = useState<string>('');
  const [serviceFilter, setServiceFilter] = useState<'todos' | 'sem_valor'>('todos');
  const [recordingTransfer, setRecordingTransfer] = useState<boolean>(false);
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const [draftPayments, setDraftPayments] = useState<Record<string, PaymentMethod>>({});
  const [editingRowIds, setEditingRowIds] = useState<Record<string, boolean>>({});
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingRowId, setDeletingRowId] = useState<string | null>(null);

  const currentWeekIndex = useMemo(() => {
    const idx = availableWeeks.findIndex((w) => w.key === selectedWeekKey);
    return idx >= 0 ? idx : 0;
  }, [availableWeeks, selectedWeekKey]);

  const activeWeek = availableWeeks[currentWeekIndex] ?? availableWeeks[0];

  const scopedTransactions = useMemo(() => {
    if (periodMode === 'tudo') return transactions;
    if (periodMode === 'mes') {
      return transactions.filter((tx) => tx.date.startsWith(selectedMonthKey));
    }
    if (!activeWeek) return transactions;
    return filterTransactionsByDateRange(transactions, activeWeek.mondayISO, activeWeek.sundayISO);
  }, [transactions, periodMode, selectedMonthKey, activeWeek]);

  const periodLabel = useMemo(() => {
    if (periodMode === 'tudo') return 'Todo o histórico';
    if (periodMode === 'mes') {
      return availableMonths.find((m) => m.key === selectedMonthKey)?.label ?? selectedMonthKey;
    }
    return activeWeek?.label ?? 'Semana atual';
  }, [periodMode, availableMonths, selectedMonthKey, activeWeek]);

  const report = useMemo(
    () => computeDetailedDreReport(scopedTransactions, activeProfessionals, salon),
    [scopedTransactions, activeProfessionals, salon]
  );

  const effectiveProfSlug = useMemo(() => {
    if (
      selectedProfSlug &&
      report.repassesByProfessional.some((p) => p.professional === selectedProfSlug)
    ) {
      return selectedProfSlug;
    }
    const firstCommissioned = report.repassesByProfessional.find(
      (p) => p.commissionTotal > 0 || p.defaultCommissionRate > 0
    );
    return firstCommissioned?.professional ?? report.repassesByProfessional[0]?.professional ?? 'mary';
  }, [selectedProfSlug, report.repassesByProfessional]);

  const selectedProfReport = useMemo(
    () => report.repassesByProfessional.find((p) => p.professional === effectiveProfSlug) ?? null,
    [report.repassesByProfessional, effectiveProfSlug]
  );

  const visibleProfServices = useMemo(() => {
    const list = selectedProfReport?.services ?? [];
    if (serviceFilter === 'sem_valor') {
      return list.filter((tx) => safeNumber(tx.amount, 0) <= 0);
    }
    return list;
  }, [selectedProfReport, serviceFilter]);

  const toggleCategory = (key: string) => {
    setExpandedCategories((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleRecordWeeklyTransfer = async () => {
    if (!selectedProfReport || selectedProfReport.pendingTransfer <= 0 || recordingTransfer) {
      return;
    }
    setRecordingTransfer(true);
    try {
      const transferDate =
        periodMode === 'semana' && activeWeek
          ? activeWeek.sundayISO < todayISO
            ? activeWeek.sundayISO
            : todayISO
          : todayISO;
      const descSuffix =
        periodMode === 'semana' && activeWeek ? activeWeek.shortLabel : periodLabel;

      await onSaveTransaction({
        date: transferDate,
        type: 'saida',
        description: `Repasse ${selectedProfReport.label} (${descSuffix})`,
        amount: selectedProfReport.pendingTransfer,
        professional: selectedProfReport.professional,
        paymentMethod: 'pix',
        expenseCategory: 'repasse_equipe',
        source: 'balcao',
      });
      onNotify(
        'success',
        `Repasse de ${formatBRL(selectedProfReport.pendingTransfer)} para ${selectedProfReport.label} lançado!`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao lançar repasse.');
    } finally {
      setRecordingTransfer(false);
    }
  };

  const handleSendRepasseWhatsApp = () => {
    if (!selectedProfReport) return;
    const text = formatRepasseReport(selectedProfReport, periodLabel, salon);
    window.open(buildWhatsAppShareUrl(text), '_blank', 'noopener,noreferrer');
  };

  const handleCopyRepasseReport = async () => {
    if (!selectedProfReport) return;
    const text = formatRepasseReport(selectedProfReport, periodLabel, salon);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', 'Extrato de repasse copiado!');
    } catch {
      onNotify('error', 'Não foi possível copiar o extrato.');
    }
  };

  const startEditingRow = (tx: Transaction) => {
    setEditingRowIds((prev) => ({ ...prev, [tx.id]: true }));
    setDraftPrices((prev) =>
      tx.id in prev ? prev : { ...prev, [tx.id]: tx.amount > 0 ? String(tx.amount) : '' }
    );
    setDraftPayments((prev) => ({ ...prev, [tx.id]: tx.paymentMethod }));
  };

  const cancelEditingRow = (txId: string) => {
    setEditingRowIds((prev) => {
      if (!(txId in prev)) return prev;
      const next = { ...prev };
      delete next[txId];
      return next;
    });
    setDraftPrices((prev) => {
      if (!(txId in prev)) return prev;
      const next = { ...prev };
      delete next[txId];
      return next;
    });
    setDraftPayments((prev) => {
      if (!(txId in prev)) return prev;
      const next = { ...prev };
      delete next[txId];
      return next;
    });
  };

  const handleSaveServiceRow = async (tx: Transaction) => {
    const raw = draftPrices[tx.id];
    const nextAmount = raw !== undefined ? Math.max(0, safeNumber(raw, 0)) : tx.amount;
    const nextPayment = draftPayments[tx.id] ?? tx.paymentMethod;
    setSavingRowId(tx.id);
    try {
      await onUpdateTransaction(tx.id, {
        amount: nextAmount,
        paymentMethod: nextPayment,
      });
      cancelEditingRow(tx.id);
      onNotify(
        'success',
        `Atendimento atualizado: ${tx.description} → ${formatBRL(nextAmount)} (${PAYMENT_LABELS[nextPayment]})`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar valor.');
    } finally {
      setSavingRowId(null);
    }
  };

  const handleDeleteServiceRow = async (tx: Transaction) => {
    if (!onDeleteTransaction || deletingRowId) return;
    setDeletingRowId(tx.id);
    try {
      await onDeleteTransaction(tx.id);
      setConfirmDeleteId(null);
      cancelEditingRow(tx.id);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao excluir atendimento.');
    } finally {
      setDeletingRowId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filtro de Período com Separação Semanal para Repasse */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#D48394]" />
            <h2 className="text-sm font-extrabold text-[#1C191D]">
              DRE & Repasses por Período
            </h2>
          </div>
          <span className="text-[11px] font-bold text-[#1C191D]/65">{periodLabel}</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-[#FAF6F4] p-1 rounded-xl border border-[#1C191D]/10">
          {(
            [
              ['semana', 'Por Semana'],
              ['mes', 'Por Mês'],
              ['tudo', 'Tudo'],
            ] as Array<[DrePeriodMode, string]>
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setPeriodMode(mode)}
              className={`min-h-[38px] rounded-lg text-xs font-bold transition-all ${
                periodMode === mode
                  ? 'bg-[#1C191D] text-white'
                  : 'text-[#1C191D]/70 hover:bg-white/60'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {periodMode === 'semana' && availableWeeks.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentWeekIndex >= availableWeeks.length - 1}
              onClick={() => {
                const older = availableWeeks[currentWeekIndex + 1];
                if (older) setSelectedWeekKey(older.key);
              }}
              className="min-h-[42px] min-w-[42px] rounded-xl bg-[#FAF6F4] border border-[#1C191D]/15 flex items-center justify-center disabled:opacity-40"
              aria-label="Semana anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              value={activeWeek?.key ?? ''}
              onChange={(e) => setSelectedWeekKey(e.target.value)}
              className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold text-[#1C191D]"
            >
              {availableWeeks.map((w) => (
                <option key={w.key} value={w.key}>
                  {w.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={currentWeekIndex <= 0}
              onClick={() => {
                const newer = availableWeeks[currentWeekIndex - 1];
                if (newer) setSelectedWeekKey(newer.key);
              }}
              className="min-h-[42px] min-w-[42px] rounded-xl bg-[#FAF6F4] border border-[#1C191D]/15 flex items-center justify-center disabled:opacity-40"
              aria-label="Próxima semana"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {periodMode === 'mes' && (
          <select
            value={selectedMonthKey}
            onChange={(e) => setSelectedMonthKey(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold text-[#1C191D]"
          >
            {availableMonths.map((m) => (
              <option key={m.key} value={m.key}>
                Mês {m.label}
              </option>
            ))}
          </select>
        )}
      </section>

      {/* DRE Completa com Todos os Custos e Gastos */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#1C191D] flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#D48394]" />
              DRE Gerencial Detalhada
            </h3>
            <p className="text-[11px] text-[#1C191D]/65">
              Todas as receitas, taxas, comissões e cada custo/gasto lançado no período.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[#1C191D]/60">
            Taxa média cartão: {report.cardFeeRateUsed.toFixed(2)}%
          </span>
        </div>

        <div className="space-y-1.5 text-xs">
          {/* Receita Bruta */}
          <div className="p-2.5 rounded-xl bg-[#FAF6F4] space-y-1">
            <div className="flex justify-between font-extrabold text-[#1C191D]">
              <span>(+) Receita Bruta Total</span>
              <span>{formatBRL(report.totalRevenue)}</span>
            </div>
            <div className="flex justify-between text-[11px] text-[#1C191D]/70 pl-3">
              <span>Serviços ({report.serviceCount} atendimentos)</span>
              <span>{formatBRL(report.serviceRevenue)}</span>
            </div>
            <div className="flex justify-between text-[11px] text-[#1C191D]/70 pl-3">
              <span>Produtos ({report.productCount} vendas)</span>
              <span>{formatBRL(report.productRevenue)}</span>
            </div>
          </div>

          {/* Deduções */}
          <div className="flex justify-between py-1.5 px-2.5 border-b border-[#1C191D]/5">
            <span className="text-[#1C191D]/80">
              (-) Taxa estimada de cartão (sobre {formatBRL(report.cardRevenue)})
            </span>
            <span className="font-bold text-red-700">
              -{formatBRL(report.estimatedCardFees)}
            </span>
          </div>

          <div className="flex justify-between py-1.5 px-2.5 border-b border-[#1C191D]/5">
            <span className="text-[#1C191D]/80">(-) Custo dos produtos vendidos (CMV)</span>
            <span className="font-bold text-red-700">
              -{formatBRL(report.productCostTotal)}
            </span>
          </div>

          <div className="flex justify-between py-1.5 px-2.5 bg-[#FAF6F4] rounded-lg font-bold">
            <span className="text-[#1C191D]">(=) Margem Bruta</span>
            <span className="text-[#1C191D]">{formatBRL(report.grossMargin)}</span>
          </div>

          {/* Comissões */}
          <div className="flex justify-between py-1.5 px-2.5 border-b border-[#1C191D]/5">
            <span className="text-[#1C191D]/80">(-) Comissões / Repasses da Equipe</span>
            <span className="font-bold text-red-700">
              -{formatBRL(report.commissionTotal)}
            </span>
          </div>

          {/* Custos e Despesas Operacionais por Categoria */}
          <div className="rounded-xl border border-[#1C191D]/10 overflow-hidden">
            <div className="flex justify-between py-2 px-2.5 bg-red-50/60 font-bold text-[#1C191D]">
              <span>(-) Custos & Despesas Operacionais</span>
              <span className="text-red-700">
                -{formatBRL(report.operationalExpensesNonTransfer)}
              </span>
            </div>
            <div className="divide-y divide-[#1C191D]/10">
              {report.operationalExpenseGroups.map((group) => {
                const expanded = !!expandedCategories[group.category];
                return (
                  <div key={group.category} className="bg-white">
                    <button
                      type="button"
                      onClick={() => toggleCategory(group.category)}
                      className="w-full flex items-center justify-between py-2 px-3 text-left hover:bg-[#FAF6F4]/70"
                    >
                      <span className="flex items-center gap-1.5 font-semibold text-[#1C191D]/85">
                        {expanded ? (
                          <ChevronUp className="w-3.5 h-3.5 text-[#1C191D]/50" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-[#1C191D]/50" />
                        )}
                        {group.label} ({group.items.length})
                      </span>
                      <span className="font-bold text-red-700">-{formatBRL(group.total)}</span>
                    </button>

                    {expanded && group.items.length > 0 && (
                      <div className="px-3 pb-2 space-y-1">
                        {group.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 text-[11px] bg-[#FAF6F4] px-2.5 py-1.5 rounded-lg"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-[#1C191D] block truncate">
                                {item.description}
                              </span>
                              <span className="text-[#1C191D]/60">
                                {formatDateBR(item.date)} ·{' '}
                                {PAYMENT_LABELS[item.paymentMethod as PaymentMethod] ?? item.paymentMethod}
                              </span>
                            </div>
                            <span className="font-bold text-red-700 shrink-0">
                              -{formatBRL(item.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Lucro Operacional */}
          <div className="flex justify-between py-2 px-3 bg-[#FAF6F4] rounded-xl font-extrabold text-[#1C191D]">
            <span>(=) Lucro Operacional do Salão</span>
            <span
              className={
                report.dreOperatingProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
              }
            >
              {formatBRL(report.dreOperatingProfit)}
            </span>
          </div>

          {/* Retiradas Pessoais */}
          <div className="rounded-xl border border-[#D48394]/30 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleCategory('retirada_pessoal')}
              className="w-full flex items-center justify-between py-2 px-3 text-left hover:bg-[#FAF6F4]/70"
            >
              <span className="flex items-center gap-1.5 font-semibold text-[#D48394]">
                {expandedCategories.retirada_pessoal ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                (-) Retiradas Pessoais da Gina ({report.withdrawalItems.length})
              </span>
              <span className="font-bold text-[#D48394]">
                -{formatBRL(report.personalWithdrawals)}
              </span>
            </button>
            {expandedCategories.retirada_pessoal && report.withdrawalItems.length > 0 && (
              <div className="px-3 pb-2 space-y-1">
                {report.withdrawalItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 text-[11px] bg-[#FAF6F4] px-2.5 py-1.5 rounded-lg"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[#1C191D] block truncate">
                        {item.description}
                      </span>
                      <span className="text-[#1C191D]/60">
                        {formatDateBR(item.date)} ·{' '}
                        {PAYMENT_LABELS[item.paymentMethod as PaymentMethod] ?? item.paymentMethod}
                      </span>
                    </div>
                    <span className="font-bold text-[#D48394] shrink-0">
                      -{formatBRL(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Resultado Líquido Retido */}
          <div className="flex justify-between py-2.5 px-3 bg-[#1C191D] text-white rounded-xl">
            <strong className="text-[#D8B27A]">(=) Resultado Retido no Caixa</strong>
            <strong className="text-sm">{formatBRL(report.dreRetainedCash)}</strong>
          </div>
        </div>

        {/* Repasses efetivados no período */}
        {report.transferItems.length > 0 && (
          <div className="pt-2 border-t border-[#1C191D]/10 space-y-1.5">
            <div className="flex justify-between text-xs font-bold text-[#1C191D]/80">
              <span>Repasses já pagos no caixa neste período</span>
              <span>{formatBRL(report.transferPaidTotal)}</span>
            </div>
            <div className="space-y-1">
              {report.transferItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between text-[11px] bg-[#FAF6F4] px-2.5 py-1.5 rounded-lg"
                >
                  <span className="text-[#1C191D]/80">
                    {formatDateBR(item.date)} · {item.description}
                  </span>
                  <span className="font-bold text-[#1C191D]">{formatBRL(item.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Repasse Semanal Serviço a Serviço */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#1C191D] flex items-center gap-2">
              <Scissors className="w-4 h-4 text-[#D48394]" />
              Serviços para Repasse ({periodLabel})
            </h3>
            <p className="text-[11px] text-[#1C191D]/65">
              Confira cada atendimento realizado na semana e lance o repasse da profissional.
            </p>
          </div>
        </div>

        {report.repassesByProfessional.length === 0 ? (
          <p className="text-xs text-[#1C191D]/60 py-2">
            Nenhum atendimento registrado neste período.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {report.repassesByProfessional.map((p) => {
                const active = p.professional === effectiveProfSlug;
                return (
                  <button
                    key={p.professional}
                    type="button"
                    onClick={() => setSelectedProfSlug(p.professional)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                      active
                        ? 'bg-[#1C191D] text-white border-[#1C191D]'
                        : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                    }`}
                  >
                    <span>{p.label}</span>
                    {p.pendingTransfer > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#D8B27A] text-[#1C191D] font-extrabold">
                        {formatBRL(p.pendingTransfer)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {selectedProfReport && (
              <div className="space-y-3">
                {/* Card resumo do repasse da profissional */}
                <div className="rounded-2xl p-4 bg-[#1C191D] text-white space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider font-bold text-[#D8B27A] block">
                        Repasse · {selectedProfReport.label}
                      </span>
                      <span className="text-xs text-white/70">
                        {selectedProfReport.serviceCount} serviço(s) · Produção bruta:{' '}
                        <strong>{formatBRL(selectedProfReport.grossTotal)}</strong>
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-white/70 block">Total Comissão</span>
                      <strong className="text-lg font-extrabold text-[#D8B27A]">
                        {formatBRL(selectedProfReport.commissionTotal)}
                      </strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="bg-white/10 rounded-xl p-2">
                      <span className="text-white/70 block text-[11px]">Parte do Salão</span>
                      <strong className="font-bold">
                        {formatBRL(selectedProfReport.salonShareTotal)}
                      </strong>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2">
                      <span className="text-white/70 block text-[11px]">Já Repassado</span>
                      <strong className="font-bold text-emerald-300">
                        {formatBRL(selectedProfReport.transferPaid)}
                      </strong>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2">
                      <span className="text-white/70 block text-[11px]">Pendente</span>
                      <strong className="font-bold text-[#D8B27A]">
                        {formatBRL(selectedProfReport.pendingTransfer)}
                      </strong>
                    </div>
                  </div>

                  {selectedProfReport.pendingTransfer > 0 && (
                    <button
                      type="button"
                      disabled={recordingTransfer}
                      onClick={() => void handleRecordWeeklyTransfer()}
                      className="w-full min-h-[42px] px-4 rounded-xl bg-[#D8B27A] text-[#1C191D] font-extrabold text-xs flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <Wallet className="w-4 h-4" />
                      {recordingTransfer
                        ? 'Lançando repasse...'
                        : `Lançar Repasse de ${formatBRL(selectedProfReport.pendingTransfer)}`}
                    </button>
                  )}

                  {selectedProfReport.serviceCount > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleSendRepasseWhatsApp}
                        className="min-h-[38px] px-3 rounded-xl bg-[#D48394] text-white font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Enviar no WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyRepasseReport()}
                        className="min-h-[38px] px-3 rounded-xl bg-white/15 text-white hover:bg-white/20 font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copiar extrato
                      </button>
                    </div>
                  )}
                </div>

                {selectedProfReport.pendingPriceCount > 0 && (
                  <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>
                        <strong>{selectedProfReport.pendingPriceCount}</strong> atendimento(s) sem
                        valor definido. Preencha o preço abaixo para atualizar o repasse.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setServiceFilter((prev) => (prev === 'sem_valor' ? 'todos' : 'sem_valor'))
                      }
                      className="min-h-[32px] px-2.5 rounded-lg bg-amber-200/80 hover:bg-amber-200 text-amber-950 font-extrabold text-[11px] shrink-0"
                    >
                      {serviceFilter === 'sem_valor' ? 'Ver todos' : 'Ver só sem valor'}
                    </button>
                  </div>
                )}

                {selectedProfReport.services.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setServiceFilter('todos')}
                      className={`min-h-[34px] px-3 rounded-xl text-xs font-bold border ${
                        serviceFilter === 'todos'
                          ? 'bg-[#1C191D] text-white border-[#1C191D]'
                          : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                      }`}
                    >
                      Todos ({selectedProfReport.serviceCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setServiceFilter('sem_valor')}
                      className={`min-h-[34px] px-3 rounded-xl text-xs font-bold border ${
                        serviceFilter === 'sem_valor'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-amber-50 text-amber-900 border-amber-300'
                      }`}
                    >
                      Sem valor ({selectedProfReport.pendingPriceCount})
                    </button>
                  </div>
                )}

                {selectedProfReport.services.length === 0 ? (
                  <p className="text-xs text-[#1C191D]/60 py-2">
                    Nenhum serviço de {selectedProfReport.label} neste período.
                  </p>
                ) : visibleProfServices.length === 0 ? (
                  <p className="text-xs text-[#1C191D]/60 py-2">
                    Todos os atendimentos deste período já estão com valor definido.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[460px] overflow-y-auto pr-0.5">
                    {visibleProfServices.map((tx) => {
                      const amount = Math.max(0, safeNumber(tx.amount, 0));
                      const commission = safeNumber(tx.commissionAmount, 0);
                      const salonShare =
                        tx.salonShare !== undefined
                          ? safeNumber(tx.salonShare, amount - commission)
                          : amount - commission;
                      const rate = tx.commissionRate ?? selectedProfReport.defaultCommissionRate;
                      const isMissingPrice = amount <= 0;
                      const isEditing = Boolean(editingRowIds[tx.id]);
                      const isSaving = savingRowId === tx.id;
                      const currentPay = draftPayments[tx.id] ?? tx.paymentMethod;

                      return (
                        <div
                          key={tx.id}
                          className={`p-3 rounded-xl border space-y-2 ${
                            isMissingPrice
                              ? 'bg-amber-50/70 border-amber-300'
                              : 'bg-[#FAF6F4] border-[#1C191D]/10'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-extrabold text-[#1C191D] truncate">
                                {tx.clientName ? `${tx.clientName} — ` : ''}
                                {tx.description}
                              </p>
                              <p className="text-[11px] text-[#1C191D]/65">
                                {formatDateBR(tx.date)} ·{' '}
                                {PAYMENT_LABELS[tx.paymentMethod as PaymentMethod] ??
                                  tx.paymentMethod}
                                {rate > 0 ? ` · Comissão ${rate}%` : ''}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-xs font-extrabold text-[#1C191D] block">
                                {isMissingPrice ? 'Sem valor' : formatBRL(amount)}
                              </span>
                              {commission > 0 && (
                                <span className="text-[11px] font-bold text-emerald-700 block">
                                  Repasse: {formatBRL(commission)}
                                </span>
                              )}
                              {!isMissingPrice && commission > 0 && (
                                <span className="text-[10px] text-[#1C191D]/60 block">
                                  Salão: {formatBRL(salonShare)}
                                </span>
                              )}
                            </div>
                          </div>

                          {!isMissingPrice && !isEditing && (
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => startEditingRow(tx)}
                                className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#1C191D]/15 text-[11px] font-bold text-[#1C191D] inline-flex items-center gap-1"
                              >
                                <Pencil className="w-3 h-3" />
                                Editar
                              </button>
                              {onDeleteTransaction &&
                                (confirmDeleteId === tx.id ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={deletingRowId === tx.id}
                                      onClick={() => void handleDeleteServiceRow(tx)}
                                      className="min-h-[32px] px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-bold disabled:opacity-60"
                                    >
                                      {deletingRowId === tx.id ? 'Excluindo...' : 'Confirmar'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingRowId === tx.id}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#1C191D]/20 text-[11px] font-semibold disabled:opacity-60"
                                    >
                                      Não
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(tx.id)}
                                    className="min-h-[32px] px-2.5 rounded-lg text-red-700 bg-white border border-red-200 hover:bg-red-50 text-[11px] font-bold inline-flex items-center gap-1"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Excluir
                                  </button>
                                ))}
                            </div>
                          )}

                          {(isMissingPrice || isEditing) && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.01"
                                min="0"
                                value={draftPrices[tx.id] ?? (amount > 0 ? String(amount) : '')}
                                onChange={(e) =>
                                  setDraftPrices((prev) => ({
                                    ...prev,
                                    [tx.id]: e.target.value,
                                  }))
                                }
                                placeholder="Valor R$"
                                className="w-28 min-h-[38px] px-2.5 rounded-lg bg-white border border-[#1C191D]/20 text-xs font-bold"
                              />
                              <select
                                value={currentPay}
                                onChange={(e) =>
                                  setDraftPayments((prev) => ({
                                    ...prev,
                                    [tx.id]: e.target.value as PaymentMethod,
                                  }))
                                }
                                className="min-h-[38px] px-2.5 rounded-lg bg-white border border-[#1C191D]/20 text-xs font-bold"
                              >
                                {(['pix', 'dinheiro', 'cartao'] as PaymentMethod[]).map((m) => (
                                  <option key={m} value={m}>
                                    {PAYMENT_LABELS[m]}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => void handleSaveServiceRow(tx)}
                                className="min-h-[38px] px-3 rounded-lg bg-[#1C191D] text-white text-xs font-bold flex items-center gap-1 disabled:opacity-60"
                              >
                                <Check className="w-3.5 h-3.5 text-[#D8B27A]" />
                                {isSaving ? 'Salvando...' : 'Salvar'}
                              </button>
                              {!isMissingPrice && (
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => cancelEditingRow(tx.id)}
                                  className="min-h-[38px] px-2.5 rounded-lg bg-white border border-[#1C191D]/20 text-xs font-bold text-[#1C191D]/80 flex items-center gap-1 disabled:opacity-60"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  Cancelar
                                </button>
                              )}
                              {onDeleteTransaction &&
                                (confirmDeleteId === tx.id ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={deletingRowId === tx.id}
                                      onClick={() => void handleDeleteServiceRow(tx)}
                                      className="min-h-[38px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-bold disabled:opacity-60"
                                    >
                                      {deletingRowId === tx.id ? 'Excluindo...' : 'Confirmar'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingRowId === tx.id}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="min-h-[38px] px-2.5 rounded-lg bg-white border border-[#1C191D]/20 text-xs font-semibold disabled:opacity-60"
                                    >
                                      Não
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(tx.id)}
                                    className="min-h-[38px] px-2.5 rounded-lg text-red-700 bg-white border border-red-200 hover:bg-red-50 text-xs font-bold inline-flex items-center gap-1"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Excluir
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
