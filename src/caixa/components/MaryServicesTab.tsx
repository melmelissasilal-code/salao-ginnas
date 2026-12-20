import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Sparkles,
} from 'lucide-react';
import {
  filterTransactionsByDateRange,
  listAvailableMonths,
  listAvailableWeeks,
} from '../domain/dashboard';
import { DEFAULT_PROFESSIONALS, getProfessionalLabel } from '../domain/defaults';
import { formatBRL, formatDateBR, getLocalDateISO, round2, safeNumber } from '../domain/pricing';
import {
  PAYMENT_LABELS,
  type PaymentMethod,
  type SalonProfessional,
  type Transaction,
} from '../domain/types';

interface MaryServicesTabProps {
  transactions: Transaction[];
  professionals?: SalonProfessional[];
}

type MaryPeriodMode = 'semana' | 'mes' | 'tudo';

export function MaryServicesTab({
  transactions,
  professionals = DEFAULT_PROFESSIONALS,
}: MaryServicesTabProps) {
  const todayISO = getLocalDateISO();
  const activeProfessionals = useMemo(
    () => (professionals.length > 0 ? professionals : DEFAULT_PROFESSIONALS),
    [professionals]
  );

  // Profissionais não-proprietários (ex.: Mary)
  const staffProfessionals = useMemo(() => {
    const nonOwners = activeProfessionals.filter((p) => !p.isOwner && p.slug !== 'outro');
    if (nonOwners.length > 0) return nonOwners;
    return activeProfessionals.filter((p) => p.slug === 'mary');
  }, [activeProfessionals]);

  const [selectedProfSlug, setSelectedProfSlug] = useState<string>(() => {
    const mary = staffProfessionals.find((p) => p.slug === 'mary');
    return mary?.slug ?? staffProfessionals[0]?.slug ?? 'mary';
  });

  const [periodMode, setPeriodMode] = useState<MaryPeriodMode>('semana');
  const [serviceFilter, setServiceFilter] = useState<'todos' | 'sem_valor'>('todos');

  const availableWeeks = useMemo(
    () => listAvailableWeeks(transactions, todayISO),
    [transactions, todayISO]
  );
  const availableMonths = useMemo(
    () => listAvailableMonths(transactions, todayISO),
    [transactions, todayISO]
  );

  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(
    () => availableWeeks[0]?.key ?? todayISO
  );
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(
    () => availableMonths[0]?.key ?? todayISO.slice(0, 7)
  );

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

  const profLabel = useMemo(
    () => getProfessionalLabel(selectedProfSlug, activeProfessionals),
    [selectedProfSlug, activeProfessionals]
  );

  const profConfig = useMemo(
    () => activeProfessionals.find((p) => p.slug === selectedProfSlug),
    [activeProfessionals, selectedProfSlug]
  );

  const myServices = useMemo(() => {
    return scopedTransactions
      .filter(
        (tx) => tx.type === 'entrada_servico' && (tx.professional?.trim() || '') === selectedProfSlug
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [scopedTransactions, selectedProfSlug]);

  const transferPaid = useMemo(() => {
    const total = scopedTransactions
      .filter(
        (tx) =>
          tx.type === 'saida' &&
          tx.expenseCategory === 'repasse_equipe' &&
          (tx.professional?.trim() || '') === selectedProfSlug
      )
      .reduce((acc, tx) => acc + Math.max(0, safeNumber(tx.amount, 0)), 0);
    return round2(total);
  }, [scopedTransactions, selectedProfSlug]);

  const stats = useMemo(() => {
    let grossTotal = 0;
    let commissionTotal = 0;
    let pendingPriceCount = 0;

    for (const tx of myServices) {
      const amount = Math.max(0, safeNumber(tx.amount, 0));
      const comm = tx.commissionAmount !== undefined ? safeNumber(tx.commissionAmount, 0) : 0;
      grossTotal += amount;
      commissionTotal += comm;
      if (amount <= 0) pendingPriceCount += 1;
    }

    grossTotal = round2(grossTotal);
    commissionTotal = round2(commissionTotal);
    const pendingTransfer = round2(Math.max(0, commissionTotal - transferPaid));

    return {
      count: myServices.length,
      grossTotal,
      commissionTotal,
      pendingPriceCount,
      pendingTransfer,
    };
  }, [myServices, transferPaid]);

  const periodLabel = useMemo(() => {
    if (periodMode === 'tudo') return 'Todo o histórico';
    if (periodMode === 'mes') {
      return availableMonths.find((m) => m.key === selectedMonthKey)?.label ?? selectedMonthKey;
    }
    return activeWeek?.label ?? 'Semana atual';
  }, [periodMode, availableMonths, selectedMonthKey, activeWeek]);

  const visibleServices = useMemo(() => {
    if (serviceFilter === 'sem_valor') {
      return myServices.filter((tx) => safeNumber(tx.amount, 0) <= 0);
    }
    return myServices;
  }, [myServices, serviceFilter]);

  return (
    <div className="space-y-4">
      {/* Cabeçalho & Seletor de Período */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#D48394]" />
            <h2 className="text-base font-extrabold text-[#1C191D]">
              Meus Serviços · {profLabel}
            </h2>
          </div>
          <span className="text-[11px] font-bold text-[#1C191D]/65 flex items-center gap-1">
            <CalendarDays className="w-3.5 h-3.5 text-[#D48394]" />
            {periodLabel}
          </span>
        </div>

        {staffProfessionals.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {staffProfessionals.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => setSelectedProfSlug(p.slug)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-bold border ${
                  selectedProfSlug === p.slug
                    ? 'bg-[#1C191D] text-white border-[#1C191D]'
                    : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5 bg-[#FAF6F4] p-1 rounded-xl border border-[#1C191D]/10">
          {(
            [
              ['semana', 'Por Semana'],
              ['mes', 'Por Mês'],
              ['tudo', 'Tudo'],
            ] as Array<[MaryPeriodMode, string]>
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

      {/* Card Resumo da Mary */}
      <div className="rounded-2xl p-5 bg-[#1C191D] text-white shadow-md space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#D8B27A] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Seu Repasse ({periodLabel})
          </span>
          <span className="text-xs text-white/75">{stats.count} atendimento(s)</span>
        </div>

        <div className="text-3xl font-extrabold tracking-tight text-white">
          {formatBRL(stats.commissionTotal)}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
          <div className="bg-white/10 rounded-xl p-2.5">
            <span className="text-white/70 block text-[11px]">Produção</span>
            <strong className="text-sm font-bold text-white">
              {formatBRL(stats.grossTotal)}
            </strong>
          </div>
          <div className="bg-white/10 rounded-xl p-2.5">
            <span className="text-white/70 block text-[11px]">Já Repassado</span>
            <strong className="text-sm font-bold text-emerald-300">
              {formatBRL(transferPaid)}
            </strong>
          </div>
          <div className="bg-white/10 rounded-xl p-2.5">
            <span className="text-white/70 block text-[11px]">A Receber</span>
            <strong className="text-sm font-bold text-[#D8B27A]">
              {formatBRL(stats.pendingTransfer)}
            </strong>
          </div>
        </div>
      </div>

      {stats.pendingPriceCount > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Clock className="w-4 h-4 shrink-0 text-amber-700" />
            <span>
              <strong>{stats.pendingPriceCount}</strong> serviço(s) ainda aguardando definição de
              valor pela Gina.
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

      {/* Lista Completa de Serviços */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-[#1C191D]">
            Todos os Serviços Realizados
          </h3>
          <span className="text-xs font-bold text-[#1C191D]/60">{visibleServices.length}</span>
        </div>

        {myServices.length > 0 && (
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
              Todos ({myServices.length})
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
              Sem valor ({stats.pendingPriceCount})
            </button>
          </div>
        )}

        {myServices.length === 0 ? (
          <p className="text-xs text-[#1C191D]/60 py-3 text-center">
            Nenhum serviço registrado para {profLabel} neste período.
          </p>
        ) : visibleServices.length === 0 ? (
          <p className="text-xs text-[#1C191D]/60 py-3 text-center">
            Todos os serviços deste período já estão com valor definido.
          </p>
        ) : (
          <div className="space-y-2">
            {visibleServices.map((tx) => {
              const amount = Math.max(0, safeNumber(tx.amount, 0));
              const commission =
                tx.commissionAmount !== undefined ? safeNumber(tx.commissionAmount, 0) : 0;
              const rate = tx.commissionRate ?? profConfig?.defaultCommissionRate ?? 0;
              const isMissingPrice = amount <= 0;

              return (
                <div
                  key={tx.id}
                  className={`p-3 rounded-xl border flex items-start justify-between gap-2 ${
                    isMissingPrice
                      ? 'bg-amber-50/70 border-amber-300'
                      : 'bg-[#FAF6F4] border-[#1C191D]/10'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1C191D] truncate">
                      {tx.clientName ? `${tx.clientName} — ` : ''}
                      {tx.description}
                    </p>
                    <p className="text-[11px] text-[#1C191D]/65">
                      {formatDateBR(tx.date)} ·{' '}
                      {PAYMENT_LABELS[tx.paymentMethod as PaymentMethod] ?? tx.paymentMethod}
                      {rate > 0 ? ` · ${rate}%` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-[#1C191D]/75 block">
                      {isMissingPrice ? 'Aguardando valor' : formatBRL(amount)}
                    </span>
                    {!isMissingPrice && (
                      <span className="text-xs font-extrabold text-emerald-700 block">
                        Seu: {formatBRL(commission)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
