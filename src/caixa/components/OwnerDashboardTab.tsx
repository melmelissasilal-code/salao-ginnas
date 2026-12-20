import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Gift,
  KeyRound,
  Lock,
  MessageCircle,
  Trash2,
  Unlock,
} from 'lucide-react';
import { computeDashboardMetrics, filterTransactionsByPeriod } from '../domain/dashboard';
import {
  DEFAULT_PROFESSIONALS,
  DEFAULT_SALON_PROFILE,
  getProfessionalLabel,
} from '../domain/defaults';
import {
  buildWhatsAppShareUrl,
  formatClosingReport,
  generateBackupCSV,
} from '../domain/formatters';
import { formatBRL, formatDateBR, getLocalDateISO, safeNumber } from '../domain/pricing';
import {
  PAYMENT_LABELS,
  PERIOD_LABELS,
  type PaymentMethod,
  type PeriodFilter,
  type Product,
  type RaffleCoupon,
  type SalonProfessional,
  type SalonProfile,
  type Transaction,
} from '../domain/types';
import { updateOwnerPin, verifyOwnerPin } from '../services/pinService';
import type { NewTransactionInput, storageService } from '../services/storageService';
import type { ToastKind } from './Toast';

interface OwnerDashboardTabProps {
  transactions: Transaction[];
  products: Product[];
  coupons: RaffleCoupon[];
  professionals?: SalonProfessional[];
  salon?: SalonProfile;
  skipPinGate?: boolean;
  showGestaoLink?: boolean;
  onSaveTransaction: (input: NewTransactionInput) => Promise<Transaction>;
  onUpdateTransaction: (
    id: string,
    patch: Parameters<typeof storageService.updateTransaction>[1]
  ) => Promise<Transaction>;
  onDeleteTransaction?: (id: string) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

const PERIODS: PeriodFilter[] = ['hoje', 'semana', 'mes', 'tudo'];

type AccountsFilter = string;

export function OwnerDashboardTab({
  transactions,
  products,
  coupons,
  professionals = DEFAULT_PROFESSIONALS,
  salon = DEFAULT_SALON_PROFILE,
  skipPinGate = false,
  showGestaoLink = false,
  onSaveTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onNotify,
}: OwnerDashboardTabProps) {
  const [unlocked, setUnlocked] = useState<boolean>(skipPinGate);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');

  const [period, setPeriod] = useState<PeriodFilter>('hoje');
  const [accountsFilter, setAccountsFilter] = useState<AccountsFilter>('todos');
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const [draftPayments, setDraftPayments] = useState<Record<string, PaymentMethod>>({});
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingRowId, setDeletingRowId] = useState<string | null>(null);
  const [recordingTransfer, setRecordingTransfer] = useState<boolean>(false);
  const [showChangePin, setShowChangePin] = useState<boolean>(false);
  const [newPin, setNewPin] = useState<string>('');

  const activeProfessionals = useMemo(
    () => (professionals.length > 0 ? professionals : DEFAULT_PROFESSIONALS),
    [professionals]
  );

  const metrics = useMemo(
    () =>
      computeDashboardMetrics(
        transactions,
        products,
        coupons,
        period,
        getLocalDateISO(),
        activeProfessionals,
        salon
      ),
    [transactions, products, coupons, period, activeProfessionals, salon]
  );

  const periodServices = useMemo(() => {
    const inPeriod = filterTransactionsByPeriod(transactions, period, getLocalDateISO());
    return inPeriod.filter(
      (tx) => tx.type === 'entrada_servico' || tx.type === 'entrada_produto'
    );
  }, [transactions, period]);

  const pendingPricingCount = useMemo(
    () => periodServices.filter((tx) => tx.amount <= 0).length,
    [periodServices]
  );

  const filteredAccountRows = useMemo(() => {
    if (accountsFilter === 'todos') return periodServices;
    if (accountsFilter === 'sem_valor') return periodServices.filter((tx) => tx.amount <= 0);
    return periodServices.filter((tx) => tx.professional === accountsFilter);
  }, [periodServices, accountsFilter]);

  const handleSaveRowPricing = async (tx: Transaction) => {
    const rawPrice = draftPrices[tx.id];
    const nextAmount =
      rawPrice !== undefined ? Math.max(0, safeNumber(rawPrice, 0)) : tx.amount;
    const nextPayment = draftPayments[tx.id] ?? tx.paymentMethod;

    setSavingRowId(tx.id);
    try {
      await onUpdateTransaction(tx.id, {
        amount: nextAmount,
        paymentMethod: nextPayment,
      });
      setDraftPrices((prev) => {
        if (!(tx.id in prev)) return prev;
        const next = { ...prev };
        delete next[tx.id];
        return next;
      });
      setDraftPayments((prev) => {
        if (!(tx.id in prev)) return prev;
        const next = { ...prev };
        delete next[tx.id];
        return next;
      });
      onNotify('success', `Valor salvo: ${tx.description} → ${formatBRL(nextAmount)}`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao atualizar valor.');
    } finally {
      setSavingRowId(null);
    }
  };

  const handleDeleteRow = async (tx: Transaction) => {
    if (!onDeleteTransaction || deletingRowId) return;
    setDeletingRowId(tx.id);
    try {
      await onDeleteTransaction(tx.id);
      setConfirmDeleteId(null);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao excluir atendimento.');
    } finally {
      setDeletingRowId(null);
    }
  };

  const commissionProfs = useMemo(
    () => metrics.byProfessional.filter((p) => p.commissionTotal > 0),
    [metrics.byProfessional]
  );

  const handleRecordManicureTransfer = async () => {
    if (metrics.pendingManicureTransfer <= 0 || recordingTransfer) return;
    setRecordingTransfer(true);
    const singleProf = commissionProfs.length === 1 ? commissionProfs[0] : null;
    try {
      await onSaveTransaction({
        date: getLocalDateISO(),
        type: 'saida',
        description: singleProf
          ? `Repasse ${singleProf.label} (${PERIOD_LABELS[period]})`
          : `Repasse Equipe (${PERIOD_LABELS[period]})`,
        amount: metrics.pendingManicureTransfer,
        professional: singleProf ? singleProf.professional : 'outro',
        paymentMethod: 'pix',
        expenseCategory: 'repasse_equipe',
        source: 'balcao',
      });
      onNotify('success', `Repasse de ${formatBRL(metrics.pendingManicureTransfer)} lançado!`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao lançar repasse.');
    } finally {
      setRecordingTransfer(false);
    }
  };

  const handleUnlock = async (candidate?: string) => {
    const code = (candidate ?? pinInput).trim();
    const ok = await verifyOwnerPin(code);
    if (ok) {
      setUnlocked(true);
      setPinInput('');
      setPinError('');
    } else {
      setPinError('PIN incorreto. Tente novamente.');
      setPinInput('');
    }
  };

  const handleKeypadDigit = (digit: string) => {
    if (pinInput.length >= 8) return;
    const next = `${pinInput}${digit}`;
    setPinInput(next);
    setPinError('');
  };

  const handleCopyReport = async () => {
    const report = formatClosingReport(metrics, period, salon);
    try {
      await navigator.clipboard.writeText(report);
      onNotify('success', 'Resumo copiado! Agora é só colar onde quiser.');
    } catch {
      onNotify('error', 'Não foi possível copiar automaticamente neste navegador.');
    }
  };

  const handleSendWhatsApp = () => {
    const report = formatClosingReport(metrics, period, salon);
    window.open(buildWhatsAppShareUrl(report), '_blank', 'noopener,noreferrer');
  };

  const handleExportCSV = () => {
    const csv = generateBackupCSV(transactions, products, coupons, activeProfessionals);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `caixa-salao-ginnas-${getLocalDateISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('success', 'Backup CSV exportado (pronto para Excel brasileiro).');
  };

  const handleSaveNewPin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateOwnerPin(newPin);
      setNewPin('');
      setShowChangePin(false);
      onNotify('success', 'PIN da proprietária atualizado neste aparelho!');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'PIN inválido.');
    }
  };

  if (!unlocked && !skipPinGate) {
    return (
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#1C191D]/10 max-w-sm mx-auto space-y-5 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#1C191D] text-[#D8B27A] flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-extrabold text-[#1C191D]">Dashboard da Gina</h2>
          <p className="text-xs text-[#1C191D]/70">
            Área exclusiva da proprietária. Digite o PIN para ver faturamento, lucros e retiradas.
          </p>
        </div>

        <input
          type="password"
          inputMode="numeric"
          value={pinInput}
          onChange={(e) => {
            setPinInput(e.target.value);
            setPinError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleUnlock();
          }}
          placeholder="••••"
          aria-label="PIN da proprietária"
          className="w-full min-h-[50px] text-center text-2xl tracking-[0.4em] font-extrabold rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20"
        />

        {pinError && <p className="text-xs font-bold text-red-600">{pinError}</p>}

        {/* Teclado numérico grande para celular */}
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleKeypadDigit(d)}
              className="min-h-[50px] rounded-xl bg-[#FAF6F4] border border-[#1C191D]/15 text-lg font-bold text-[#1C191D] active:bg-[#D8B27A]/30"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPinInput((prev) => prev.slice(0, -1))}
            className="min-h-[50px] rounded-xl bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold text-[#1C191D]/70"
          >
            Apagar
          </button>
          <button
            type="button"
            onClick={() => handleKeypadDigit('0')}
            className="min-h-[50px] rounded-xl bg-[#FAF6F4] border border-[#1C191D]/15 text-lg font-bold text-[#1C191D]"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => void handleUnlock()}
            className="min-h-[50px] rounded-xl bg-[#1C191D] text-[#D8B27A] text-sm font-extrabold"
          >
            Entrar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Barra superior do Dashboard + Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Unlock className="w-4 h-4 text-[#D48394]" />
          <h2 className="text-base font-extrabold text-[#1C191D]">Painel da Proprietária</h2>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {showGestaoLink && (
            <a
              href="/gestao"
              className="min-h-[40px] px-3 rounded-xl bg-[#D8B27A] text-[#1C191D] text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              Central /gestao
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={() => setShowChangePin((v) => !v)}
            className="min-h-[40px] px-3 rounded-xl bg-white border border-[#1C191D]/15 text-xs font-bold flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Trocar PIN
          </button>
          {!skipPinGate && (
            <button
              type="button"
              onClick={() => setUnlocked(false)}
              className="min-h-[40px] px-3 rounded-xl bg-[#1C191D] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5 text-[#D8B27A]" />
              Bloquear
            </button>
          )}
        </div>
      </div>

      {showChangePin && (
        <form
          onSubmit={(e) => void handleSaveNewPin(e)}
          className="bg-white rounded-2xl p-3.5 border border-[#D48394] flex flex-wrap items-center gap-2"
        >
          <input
            type="password"
            inputMode="numeric"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            placeholder="Novo PIN (4 a 8 números)"
            className="flex-1 min-w-[160px] min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-bold"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-[#1C191D] text-white text-xs font-bold"
          >
            Salvar PIN
          </button>
        </form>
      )}

      {/* Filtro de Período */}
      <div className="grid grid-cols-4 gap-1.5 bg-white p-1.5 rounded-2xl border border-[#1C191D]/10">
        {PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPeriod(p)}
            className={`min-h-[44px] rounded-xl text-xs font-bold transition-all ${
              period === p ? 'bg-[#1C191D] text-white' : 'text-[#1C191D]/70'
            }`}
          >
            {PERIOD_LABELS[p]}
          </button>
        ))}
      </div>

      {/* Card Principal: Saldo Líquido Real */}
      <div className="rounded-2xl p-5 bg-[#1C191D] text-white shadow-md space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[#D8B27A]">
            Saldo Líquido Real do Salão ({PERIOD_LABELS[period]})
          </span>
          <span className="text-xs text-white/70">{metrics.totalEntriesCount} entradas</span>
        </div>
        <div className="text-3xl font-extrabold tracking-tight text-white">
          {formatBRL(metrics.netSalonBalance)}
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
          <div className="bg-white/10 rounded-xl p-2.5">
            <span className="text-white/70 block">Faturamento Bruto</span>
            <strong className="text-sm font-bold text-[#D8B27A]">
              {formatBRL(metrics.totalRevenue)}
            </strong>
          </div>
          <div className="bg-white/10 rounded-xl p-2.5">
            <span className="text-white/70 block">Líquido Operacional</span>
            <strong className="text-sm font-bold text-white">
              {formatBRL(metrics.operationalNet)}
            </strong>
          </div>
        </div>
        {metrics.pendingManicureTransfer > 0 && (
          <div className="bg-[#D8B27A]/15 border border-[#D8B27A]/40 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-[#D8B27A] font-bold block">
                Repasse pendente Equipe: {formatBRL(metrics.pendingManicureTransfer)}
              </span>
              {commissionProfs.length > 0 && (
                <span className="text-white/75 text-[11px] block">
                  {commissionProfs.map((p) => `${p.label}: ${formatBRL(p.commissionTotal)}`).join(' · ')}
                </span>
              )}
              <span className="text-white/85">
                Livre do salão após repasse: <strong>{formatBRL(metrics.availableSalonBalance)}</strong>
              </span>
            </div>
            <button
              type="button"
              disabled={recordingTransfer}
              onClick={() => void handleRecordManicureTransfer()}
              className="min-h-[36px] px-3 rounded-lg bg-[#D8B27A] text-[#1C191D] font-extrabold text-xs disabled:opacity-60"
            >
              {recordingTransfer ? 'Lançando...' : 'Lançar repasse'}
            </button>
          </div>
        )}
      </div>

      {/* Serviços vs Produtos + Saídas vs Retiradas */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-1">
          <span className="text-xs font-semibold text-[#1C191D]/60">Serviços</span>
          <p className="text-lg font-extrabold text-[#1C191D]">
            {formatBRL(metrics.serviceRevenue)}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-1">
          <span className="text-xs font-semibold text-[#1C191D]/60">Produtos</span>
          <p className="text-lg font-extrabold text-[#1C191D]">
            {formatBRL(metrics.productRevenue)}
          </p>
          <span className="text-[11px] font-bold text-emerald-700 block">
            Lucro bruto: {formatBRL(metrics.productGrossProfit)}
          </span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-1">
          <span className="text-xs font-semibold text-[#1C191D]/60">Saídas do Salão</span>
          <p className="text-lg font-extrabold text-red-700">
            -{formatBRL(metrics.operationalExpenses)}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#D48394]/40 space-y-1">
          <span className="text-xs font-semibold text-[#D48394]">Retiradas da Gina</span>
          <p className="text-lg font-extrabold text-[#D48394]">
            -{formatBRL(metrics.personalWithdrawals)}
          </p>
        </div>
      </div>

      {/* DRE Gerencial Estimada (apenas na Central /gestao) */}
      {skipPinGate && (
        <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#1C191D]">
              DRE Gerencial Estimada ({PERIOD_LABELS[period]})
            </h3>
            <span className="text-[11px] font-semibold text-[#1C191D]/60">
              Taxa média cartão: {metrics.cardFeeRateUsed.toFixed(2)}%
            </span>
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between py-1 border-b border-[#1C191D]/5">
              <span className="text-[#1C191D]/80">(+) Faturamento Bruto</span>
              <strong className="text-[#1C191D]">{formatBRL(metrics.totalRevenue)}</strong>
            </div>
            <div className="flex justify-between py-1 border-b border-[#1C191D]/5">
              <span className="text-[#1C191D]/80">(-) Taxa estimada de cartão</span>
              <span className="font-bold text-red-700">
                -{formatBRL(metrics.estimatedCardFees)}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#1C191D]/5">
              <span className="text-[#1C191D]/80">(-) Comissões da equipe</span>
              <span className="font-bold text-red-700">
                -{formatBRL(metrics.manicureCommissionTotal)}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#1C191D]/5">
              <span className="text-[#1C191D]/80">(-) Custo dos produtos vendidos (CMV)</span>
              <span className="font-bold text-red-700">
                -{formatBRL(metrics.productCostTotal)}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#1C191D]/5">
              <span className="text-[#1C191D]/80">(-) Despesas operacionais</span>
              <span className="font-bold text-red-700">
                -
                {formatBRL(
                  Math.max(0, metrics.operationalExpenses - metrics.manicureTransferPaid)
                )}
              </span>
            </div>
            <div className="flex justify-between py-1.5 bg-[#FAF6F4] px-2.5 rounded-lg">
              <strong className="text-[#1C191D]">(=) Lucro Operacional Real</strong>
              <strong className="text-[#1C191D]">
                {formatBRL(metrics.dreOperatingProfit)}
              </strong>
            </div>
            <div className="flex justify-between py-1 px-2.5">
              <span className="text-[#D48394] font-semibold">(-) Retiradas da Gina</span>
              <span className="font-bold text-[#D48394]">
                -{formatBRL(metrics.personalWithdrawals)}
              </span>
            </div>
            <div className="flex justify-between py-2 bg-[#1C191D] text-white px-3 rounded-xl">
              <strong className="text-[#D8B27A]">(=) Resultado Retido no Caixa</strong>
              <strong className="text-sm">{formatBRL(metrics.dreRetainedCash)}</strong>
            </div>
          </div>
        </section>
      )}

      {/* Alertas de Reposição de Estoque */}
      {metrics.lowStockProducts.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <AlertTriangle className="w-4 h-4" />
            Alerta de Reposição de Estoque
          </div>
          <p className="text-xs text-amber-900/90">
            {metrics.lowStockProducts
              .map((p) => `${p.name} (restam ${p.stock})`)
              .join(' · ')}
          </p>
        </div>
      )}

      {/* Contas & Preços dos Atendimentos (inclui fechar contas da Mary) */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#1C191D]">
              Contas & Preços dos Atendimentos
            </h3>
            <p className="text-[11px] text-[#1C191D]/65">
              Coloque ou ajuste valores (ex.: atendimentos da Mary) e veja o resultado atualizado na hora.
            </p>
          </div>
          {pendingPricingCount > 0 && (
            <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
              {pendingPricingCount} sem preço
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['todos', 'Todos'],
              ['sem_valor', `Sem valor (${pendingPricingCount})`],
              ...activeProfessionals.map((p): [string, string] => [p.slug, p.name]),
            ] as Array<[AccountsFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setAccountsFilter(key)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border ${
                accountsFilter === key
                  ? 'bg-[#1C191D] text-white border-[#1C191D]'
                  : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filteredAccountRows.length === 0 ? (
          <p className="text-xs text-[#1C191D]/60 py-2">
            Nenhum atendimento encontrado neste filtro.
          </p>
        ) : (
          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
            {filteredAccountRows.map((tx) => {
              const currentPriceStr =
                draftPrices[tx.id] ?? (tx.amount > 0 ? String(tx.amount) : '');
              const currentPay = draftPayments[tx.id] ?? tx.paymentMethod;
              const isSaving = savingRowId === tx.id;

              return (
                <div
                  key={tx.id}
                  className={`p-3 rounded-xl border space-y-2 ${
                    tx.amount <= 0
                      ? 'bg-amber-50/70 border-amber-300'
                      : 'bg-[#FAF6F4] border-[#1C191D]/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1C191D] truncate">
                        {tx.clientName ? `${tx.clientName} — ` : ''}
                        {tx.description}
                      </p>
                      <p className="text-[11px] text-[#1C191D]/70">
                        {getProfessionalLabel(tx.professional, activeProfessionals)} ·{' '}
                        {formatDateBR(tx.date)}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-[#1C191D] shrink-0">
                      {tx.amount > 0 ? formatBRL(tx.amount) : 'Sem preço'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={currentPriceStr}
                      onChange={(e) =>
                        setDraftPrices((prev) => ({ ...prev, [tx.id]: e.target.value }))
                      }
                      placeholder="R$ 0,00"
                      className="w-28 min-h-[42px] px-3 rounded-xl bg-white border border-[#1C191D]/20 text-sm font-extrabold"
                    />
                    <select
                      value={currentPay}
                      onChange={(e) =>
                        setDraftPayments((prev) => ({
                          ...prev,
                          [tx.id]: e.target.value as PaymentMethod,
                        }))
                      }
                      className="min-h-[42px] px-2.5 rounded-xl bg-white border border-[#1C191D]/20 text-xs font-bold"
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
                      onClick={() => void handleSaveRowPricing(tx)}
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#1C191D] text-white text-xs font-bold flex items-center gap-1.5 ml-auto disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5 text-[#D8B27A]" />
                      {isSaving ? 'Salvando...' : 'Salvar'}
                    </button>
                    {onDeleteTransaction &&
                      (confirmDeleteId === tx.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingRowId === tx.id}
                            onClick={() => void handleDeleteRow(tx)}
                            className="min-h-[42px] px-2.5 rounded-xl bg-red-600 text-white text-xs font-bold disabled:opacity-60"
                          >
                            {deletingRowId === tx.id ? 'Excluindo...' : 'Confirmar'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingRowId === tx.id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[42px] px-2.5 rounded-xl bg-white border border-[#1C191D]/20 text-xs font-semibold disabled:opacity-60"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tx.id)}
                          className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-[#1C191D]/55 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200"
                          aria-label="Excluir atendimento"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Produção por Profissional */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-2.5">
        <h3 className="text-sm font-bold text-[#1C191D]">Produção por Profissional</h3>
        <div className="space-y-2">
          {metrics.byProfessional.map((p) => (
            <div
              key={p.professional}
              className="p-3 rounded-xl bg-[#FAF6F4] flex items-center justify-between gap-2"
            >
              <div>
                <p className="text-sm font-bold text-[#1C191D]">{p.label}</p>
                <p className="text-xs text-[#1C191D]/65">
                  {p.count} atendimento(s)
                  {p.commissionTotal > 0
                    ? ` · Salão: ${formatBRL(p.salonShare)} · Repasse: ${formatBRL(p.commissionTotal)}`
                    : ''}
                </p>
              </div>
              <span className="text-sm font-extrabold text-[#1C191D]">
                {formatBRL(p.grossTotal)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Formas de Pagamento */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-2.5">
        <h3 className="text-sm font-bold text-[#1C191D]">Divisão por Pagamento</h3>
        <div className="space-y-2.5">
          {metrics.byPaymentMethod.map((pm) => (
            <div key={pm.method} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>
                  {pm.label} ({pm.count})
                </span>
                <span>
                  {formatBRL(pm.total)} ({pm.percent.toFixed(0)}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#FAF6F4] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#D48394]"
                  style={{ width: `${Math.min(100, Math.max(0, pm.percent))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Baú de Natal Isolado */}
      <section className="bg-[#FAF6F4] rounded-2xl p-4 border border-[#D8B27A] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1C191D] text-[#D8B27A] flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-bold text-[#1C191D]/70 block">
              Baú de Natal (fora do caixa)
            </span>
            <strong className="text-base font-extrabold text-[#1C191D]">
              {formatBRL(metrics.christmasBoxTotal)}
            </strong>
          </div>
        </div>
        <div className="text-right">
          <span className="text-xs text-[#1C191D]/70 block">Cupons</span>
          <strong className="text-base font-extrabold text-[#1C191D]">
            {metrics.couponsCount}
          </strong>
        </div>
      </section>

      {/* Ações Gerenciais */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={handleSendWhatsApp}
          className="min-h-[48px] px-3 rounded-xl bg-[#D48394] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
        >
          <MessageCircle className="w-4 h-4" />
          Enviar Fechamento no WhatsApp
        </button>

        <button
          type="button"
          onClick={() => void handleCopyReport()}
          className="min-h-[48px] px-3 rounded-xl bg-white border border-[#1C191D]/20 text-[#1C191D] font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
        >
          <Copy className="w-4 h-4" />
          Copiar Resumo
        </button>

        <button
          type="button"
          onClick={handleExportCSV}
          className="min-h-[48px] px-3 rounded-xl bg-[#1C191D] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4 text-[#D8B27A]" />
          Exportar Backup CSV
        </button>
      </div>

      <footer className="text-center text-[11px] text-[#1C191D]/55 pt-2">
        {salon.name} · {salon.whatsapp} · {salon.instagram} · {salon.address}
      </footer>
    </div>
  );
}
