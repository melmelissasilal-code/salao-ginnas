import { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { formatBRL, formatDateBR, getLocalDateISO, safeNumber } from '../../caixa/domain/pricing';
import {
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_LABELS,
  type Bill,
  type BillRecurrence,
  type ExpenseCategory,
  type PaymentMethod,
} from '../../caixa/domain/types';
import type { SaveBillInput } from '../../caixa/services/storageService';
import type { ToastKind } from '../../caixa/components/Toast';

interface BillsTabProps {
  bills: Bill[];
  onSaveBill: (input: SaveBillInput, existingId?: string) => Promise<Bill>;
  onMarkBillPaid: (bill: Bill, paymentMethod: PaymentMethod) => Promise<void>;
  onDeleteBill: (id: string) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

const BILL_CATEGORIES: ExpenseCategory[] = [
  'conta_salao',
  'produto_material',
  'compra_cabelo',
  'repasse_equipe',
];

export function BillsTab({
  bills,
  onSaveBill,
  onMarkBillPaid,
  onDeleteBill,
  onNotify,
}: BillsTabProps) {
  const [filter, setFilter] = useState<'pendente' | 'pago' | 'todas'>('pendente');
  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payMethods, setPayMethods] = useState<Record<string, PaymentMethod>>({});
  const [saving, setSaving] = useState<boolean>(false);

  // Form
  const [title, setTitle] = useState<string>('');
  const [category, setCategory] = useState<ExpenseCategory>('conta_salao');
  const [amount, setAmount] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>(getLocalDateISO());
  const [recurring, setRecurring] = useState<BillRecurrence>('unica');
  const [notes, setNotes] = useState<string>('');

  const todayISO = getLocalDateISO();
  const currentMonthPrefix = todayISO.slice(0, 7);

  const summary = useMemo(() => {
    const next7Date = new Date();
    next7Date.setDate(next7Date.getDate() + 7);
    const next7ISO = getLocalDateISO(next7Date);

    let overdueCount = 0;
    let dueSoonCount = 0;
    let pendingTotal = 0;
    let paidMonthTotal = 0;

    for (const b of bills) {
      if (b.status === 'pendente') {
        pendingTotal += b.amount;
        if (b.dueDate < todayISO) {
          overdueCount += 1;
        } else if (b.dueDate <= next7ISO) {
          dueSoonCount += 1;
        }
      } else if (b.paidAt?.startsWith(currentMonthPrefix) || b.dueDate.startsWith(currentMonthPrefix)) {
        paidMonthTotal += b.amount;
      }
    }

    return { overdueCount, dueSoonCount, pendingTotal, paidMonthTotal };
  }, [bills, todayISO, currentMonthPrefix]);

  const filteredBills = useMemo(() => {
    if (filter === 'todas') return bills;
    return bills.filter((b) => b.status === filter);
  }, [bills, filter]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('conta_salao');
    setAmount('');
    setDueDate(getLocalDateISO());
    setRecurring('unica');
    setNotes('');
    setShowForm(false);
  };

  const startEdit = (b: Bill) => {
    setEditingId(b.id);
    setTitle(b.title);
    setCategory(b.category);
    setAmount(String(b.amount));
    setDueDate(b.dueDate);
    setRecurring(b.recurring);
    setNotes(b.notes || '');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Math.max(0, safeNumber(amount, 0));
    if (!title.trim() || numAmount <= 0) {
      onNotify('error', 'Informe descrição e valor da conta.');
      return;
    }

    setSaving(true);
    try {
      const existing = editingId ? bills.find((b) => b.id === editingId) : undefined;
      await onSaveBill(
        {
          title: title.trim(),
          category,
          amount: numAmount,
          dueDate: dueDate || todayISO,
          recurring,
          status: existing ? existing.status : 'pendente',
          paidAt: existing?.paidAt,
          paymentMethod: existing?.paymentMethod,
          notes: notes.trim() || undefined,
        },
        editingId ?? undefined
      );
      onNotify('success', editingId ? 'Conta atualizada!' : 'Conta a pagar cadastrada!');
      resetForm();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar conta.');
    } finally {
      setSaving(false);
    }
  };

  const handlePay = async (b: Bill) => {
    setPayingId(b.id);
    try {
      const method = payMethods[b.id] ?? 'pix';
      await onMarkBillPaid(b, method);
    } finally {
      setPayingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white rounded-2xl p-3.5 border border-[#1C191D]/10">
          <span className="text-[11px] font-semibold text-red-700 block">Vencidas</span>
          <strong className="text-xl font-extrabold text-red-700">{summary.overdueCount}</strong>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-[#1C191D]/10">
          <span className="text-[11px] font-semibold text-amber-700 block">Próx. 7 dias</span>
          <strong className="text-xl font-extrabold text-amber-800">{summary.dueSoonCount}</strong>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-[#1C191D]/10">
          <span className="text-[11px] font-semibold text-[#1C191D]/60 block">Total Pendente</span>
          <strong className="text-base sm:text-lg font-extrabold text-[#1C191D]">
            {formatBRL(summary.pendingTotal)}
          </strong>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-[#1C191D]/10">
          <span className="text-[11px] font-semibold text-emerald-700 block">Pago no Mês</span>
          <strong className="text-base sm:text-lg font-extrabold text-emerald-700">
            {formatBRL(summary.paidMonthTotal)}
          </strong>
        </div>
      </div>

      {/* Cabeçalho e Filtros */}
      <div className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#1C191D] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#D48394]" />
              Contas a Pagar &amp; Despesas Fixas
            </h2>
            <p className="text-xs text-[#1C191D]/65">
              Ao marcar como paga, o valor já entra como saída no caixa e contas mensais geram o próximo mês.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#1C191D] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-[#D8B27A]" />
            Nova Conta
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['pendente', 'Pendentes'],
              ['pago', 'Pagas'],
              ['todas', 'Todas'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-bold border ${
                filter === key
                  ? 'bg-[#1C191D] text-white border-[#1C191D]'
                  : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Formulário */}
      {showForm && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="bg-white rounded-2xl p-4 border-2 border-[#D48394] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#1C191D]">
              {editingId ? 'Editar Conta' : 'Cadastrar Conta / Despesa'}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-[#D48394] min-h-[32px] px-2"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Descrição *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Aluguel, Energia Enel, Parcela Cabelo..."
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-semibold"
              >
                {BILL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {EXPENSE_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">Valor (R$) *</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0,00"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-extrabold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Vencimento
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['unica', 'Conta única'],
                ['mensal', 'Mensal recorrente'],
              ] as Array<[BillRecurrence, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setRecurring(val)}
                className={`min-h-[42px] rounded-xl text-xs font-bold border ${
                  recurring === val
                    ? 'bg-[#1C191D] text-white border-[#1C191D]'
                    : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Observação opcional (ex.: parcela 2/4)"
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm disabled:opacity-60"
          >
            {saving ? 'Salvando...' : editingId ? 'Salvar Conta' : 'Cadastrar Conta'}
          </button>
        </form>
      )}

      {/* Lista */}
      <div className="space-y-2.5">
        {filteredBills.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#1C191D]/60 border border-[#1C191D]/10">
            Nenhuma conta encontrada neste filtro.
          </div>
        ) : (
          filteredBills.map((b) => {
            const isOverdue = b.status === 'pendente' && b.dueDate < todayISO;
            const currentPayMethod = payMethods[b.id] ?? 'pix';
            const isPaying = payingId === b.id;

            return (
              <div
                key={b.id}
                className={`bg-white rounded-2xl p-4 border space-y-2.5 ${
                  isOverdue ? 'border-red-300 bg-red-50/30' : 'border-[#1C191D]/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <strong className="text-sm text-[#1C191D]">{b.title}</strong>
                      {b.recurring === 'mensal' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FAF6F4] text-[#1C191D]/75">
                          <Repeat className="w-3 h-3" /> Mensal
                        </span>
                      )}
                      {isOverdue && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                          Vencida
                        </span>
                      )}
                      {b.status === 'pago' && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          Paga{b.paidAt ? ` em ${formatDateBR(b.paidAt)}` : ''}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#1C191D]/70 mt-0.5">
                      {EXPENSE_CATEGORY_LABELS[b.category]} · Vence em {formatDateBR(b.dueDate)}
                      {b.notes ? ` · ${b.notes}` : ''}
                    </p>
                  </div>

                  <strong className="text-base font-extrabold text-[#1C191D] shrink-0">
                    {formatBRL(b.amount)}
                  </strong>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {b.status === 'pendente' && (
                    <>
                      <select
                        value={currentPayMethod}
                        onChange={(e) =>
                          setPayMethods((prev) => ({
                            ...prev,
                            [b.id]: e.target.value as PaymentMethod,
                          }))
                        }
                        className="min-h-[38px] px-2.5 rounded-lg bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold"
                      >
                        {(['pix', 'dinheiro', 'cartao'] as PaymentMethod[]).map((m) => (
                          <option key={m} value={m}>
                            {PAYMENT_LABELS[m]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isPaying}
                        onClick={() => void handlePay(b)}
                        className="min-h-[38px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isPaying ? 'Pagando...' : 'Pagar e lançar'}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => startEdit(b)}
                    className="min-h-[38px] px-2.5 rounded-lg bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Editar
                  </button>

                  {confirmDeleteId === b.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteBill(b.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[38px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] px-2 rounded-lg bg-white border border-[#1C191D]/15 text-xs font-semibold"
                      >
                        Não
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(b.id)}
                      className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#1C191D]/50 hover:text-red-600"
                      aria-label="Excluir conta"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
