import { useMemo, useState } from 'react';
import { Gift, Receipt, Sparkles, Ticket, Trash2, Trophy } from 'lucide-react';
import { formatBRL, formatDateBR, getLocalDateISO, safeNumber } from '../domain/pricing';
import {
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_LABELS,
  type ExpenseCategory,
  type PaymentMethod,
  type RaffleCoupon,
  type Transaction,
} from '../domain/types';
import type { NewCouponInput, NewTransactionInput } from '../services/storageService';
import type { ToastKind } from './Toast';

interface ExpensesChristmasTabProps {
  transactions: Transaction[];
  coupons: RaffleCoupon[];
  onSaveTransaction: (input: NewTransactionInput) => Promise<Transaction>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onAddCoupon: (input: NewCouponInput) => Promise<RaffleCoupon>;
  onDeleteCoupon: (id: string) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'produto_material',
  'compra_cabelo',
  'conta_salao',
  'repasse_equipe',
  'retirada_pessoal',
];

export function ExpensesChristmasTab({
  transactions,
  coupons,
  onSaveTransaction,
  onDeleteTransaction,
  onAddCoupon,
  onDeleteCoupon,
  onNotify,
}: ExpensesChristmasTabProps) {
  const [subTab, setSubTab] = useState<'saidas' | 'bau'>('saidas');

  // Saídas
  const [expenseCategory, setExpenseCategory] =
    useState<ExpenseCategory>('produto_material');
  const [expenseDesc, setExpenseDesc] = useState<string>('');
  const [expenseAmount, setExpenseAmount] = useState<string>('');
  const [expensePayment, setExpensePayment] = useState<PaymentMethod>('pix');
  const [expenseDate, setExpenseDate] = useState<string>(getLocalDateISO());
  const [savingExpense, setSavingExpense] = useState<boolean>(false);

  // Baú de Natal (Caixinha + Sorteio)
  const [bauDesc, setBauDesc] = useState<string>('Caixinha da Equipe');
  const [bauAmount, setBauAmount] = useState<string>('');
  const [bauPayment, setBauPayment] = useState<PaymentMethod>('dinheiro');
  const [savingBau, setSavingBau] = useState<boolean>(false);

  const [couponName, setCouponName] = useState<string>('');
  const [couponWhatsapp, setCouponWhatsapp] = useState<string>('');
  const [couponBirth, setCouponBirth] = useState<string>('');
  const [savingCoupon, setSavingCoupon] = useState<boolean>(false);
  const [winner, setWinner] = useState<RaffleCoupon | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const recentExpenses = useMemo(
    () => transactions.filter((tx) => tx.type === 'saida').slice(0, 15),
    [transactions]
  );

  const bauTransactions = useMemo(
    () => transactions.filter((tx) => tx.type === 'bau_natal'),
    [transactions]
  );

  const bauTotal = useMemo(
    () => bauTransactions.reduce((acc, tx) => acc + safeNumber(tx.amount, 0), 0),
    [bauTransactions]
  );

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = safeNumber(expenseAmount, 0);
    if (val <= 0) {
      onNotify('error', 'Informe o valor da saída.');
      return;
    }

    setSavingExpense(true);
    try {
      await onSaveTransaction({
        date: expenseDate || getLocalDateISO(),
        type: 'saida',
        description: expenseDesc.trim() || EXPENSE_CATEGORY_LABELS[expenseCategory],
        amount: val,
        professional: 'gina',
        paymentMethod: expensePayment,
        expenseCategory,
        source: 'balcao',
      });
      setExpenseDesc('');
      setExpenseAmount('');
      onNotify('success', `Saída registrada: ${formatBRL(val)}`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao registrar saída.');
    } finally {
      setSavingExpense(false);
    }
  };

  const handleSaveBau = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = safeNumber(bauAmount, 0);
    if (val <= 0) {
      onNotify('error', 'Informe o valor para o Baú de Natal.');
      return;
    }

    setSavingBau(true);
    try {
      await onSaveTransaction({
        date: getLocalDateISO(),
        type: 'bau_natal',
        description: bauDesc.trim() || 'Caixinha da Equipe',
        amount: val,
        professional: 'gina',
        paymentMethod: bauPayment,
        source: 'balcao',
      });
      setBauAmount('');
      onNotify('success', `Guardado no Baú de Natal: ${formatBRL(val)}`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar no Baú.');
    } finally {
      setSavingBau(false);
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponName.trim() || !couponWhatsapp.trim()) {
      onNotify('error', 'Preencha Nome e WhatsApp da cliente para gerar o cupom.');
      return;
    }

    setSavingCoupon(true);
    try {
      await onAddCoupon({
        name: couponName.trim(),
        whatsapp: couponWhatsapp.trim(),
        birthDate: couponBirth.trim() || 'Não informado',
      });
      setCouponName('');
      setCouponWhatsapp('');
      setCouponBirth('');
      onNotify('success', 'Cupom do Sorteio de Dezembro cadastrado!');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao cadastrar cupom.');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleDrawWinner = () => {
    if (coupons.length === 0) {
      onNotify('error', 'Cadastre pelo menos 1 cupom antes de sortear.');
      return;
    }
    const randomIndex = Math.floor(Math.random() * coupons.length);
    setWinner(coupons[randomIndex]);
    onNotify('success', 'Sorteio realizado!');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 bg-white p-1.5 rounded-2xl border border-[#1C191D]/10">
        <button
          type="button"
          onClick={() => setSubTab('saidas')}
          className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
            subTab === 'saidas' ? 'bg-[#1C191D] text-white' : 'text-[#1C191D]/70'
          }`}
        >
          <Receipt className="w-4 h-4" />
          Saídas do Caixa
        </button>
        <button
          type="button"
          onClick={() => setSubTab('bau')}
          className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
            subTab === 'bau' ? 'bg-[#1C191D] text-white' : 'text-[#1C191D]/70'
          }`}
        >
          <Gift className="w-4 h-4 text-[#D8B27A]" />
          Baú de Natal
        </button>
      </div>

      {subTab === 'saidas' ? (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleSaveExpense(e)}
            className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-3"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-[#1C191D]/60 block">
              Categoria da Saída
            </span>

            <div className="flex flex-wrap gap-2">
              {EXPENSE_CATEGORIES.map((cat) => {
                const active = expenseCategory === cat;
                const isPersonal = cat === 'retirada_pessoal';
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setExpenseCategory(cat)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                      active
                        ? isPersonal
                          ? 'bg-[#D48394] text-white border-[#D48394]'
                          : 'bg-[#1C191D] text-white border-[#1C191D]'
                        : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                    }`}
                  >
                    {EXPENSE_CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>

            {expenseCategory === 'retirada_pessoal' && (
              <p className="text-xs text-[#D48394] font-semibold bg-[#D48394]/10 p-2.5 rounded-xl">
                Separado das despesas operacionais do salão para não misturar com o caixa.
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                  Descrição
                </label>
                <input
                  type="text"
                  value={expenseDesc}
                  onChange={(e) => setExpenseDesc(e.target.value)}
                  placeholder="Ex.: Conta de energia, Cabelo 55cm..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                  Valor (R$)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  placeholder="0,00"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-base font-extrabold"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['pix', 'dinheiro', 'cartao'] as PaymentMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setExpensePayment(m)}
                  className={`min-h-[44px] rounded-xl text-xs font-bold border ${
                    expensePayment === m
                      ? 'bg-[#D8B27A] text-[#1C191D] border-[#D8B27A]'
                      : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                  }`}
                >
                  {PAYMENT_LABELS[m]}
                </button>
              ))}
            </div>

            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Data
              </label>
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingExpense}
              className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm disabled:opacity-60"
            >
              {savingExpense ? 'Salvando...' : 'Registrar Saída'}
            </button>
          </form>

          <section className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-2.5">
            <h3 className="text-sm font-bold text-[#1C191D]">Últimas Saídas</h3>
            {recentExpenses.length === 0 ? (
              <p className="text-sm text-[#1C191D]/60">Nenhuma saída registrada.</p>
            ) : (
              recentExpenses.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/10"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1C191D] truncate">{tx.description}</p>
                    <p className="text-xs text-[#1C191D]/70">
                      {tx.expenseCategory
                        ? EXPENSE_CATEGORY_LABELS[tx.expenseCategory]
                        : 'Saída'}{' '}
                      · {formatDateBR(tx.date)} · {PAYMENT_LABELS[tx.paymentMethod]}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-extrabold text-red-700">
                      -{formatBRL(tx.amount)}
                    </span>
                    {confirmDeleteId === tx.id ? (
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
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(tx.id)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#1C191D]/50 hover:text-red-600"
                        aria-label="Excluir saída"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Resumo Isolado do Baú de Natal */}
          <div className="rounded-2xl p-4 bg-[#1C191D] text-white border border-[#D8B27A] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#D8B27A]">
                Baú de Natal · 100% Isolado do Caixa
              </span>
              <Sparkles className="w-4 h-4 text-[#D8B27A]" />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="bg-white/10 rounded-xl p-3">
                <span className="text-xs text-white/70 block">Caixinha da Equipe</span>
                <strong className="text-xl font-extrabold text-[#D8B27A]">
                  {formatBRL(bauTotal)}
                </strong>
              </div>
              <div className="bg-white/10 rounded-xl p-3">
                <span className="text-xs text-white/70 block">Cupons Sorteio</span>
                <strong className="text-xl font-extrabold text-white">
                  {coupons.length}
                </strong>
              </div>
            </div>
          </div>

          {/* Lançar na Caixinha da Equipe */}
          <form
            onSubmit={(e) => void handleSaveBau(e)}
            className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-3"
          >
            <h3 className="text-sm font-bold text-[#1C191D]">Guardar na Caixinha da Equipe</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={bauDesc}
                onChange={(e) => setBauDesc(e.target.value)}
                placeholder="Descrição (ex.: Caixinha da Equipe)"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={bauAmount}
                onChange={(e) => setBauAmount(e.target.value)}
                placeholder="Valor R$ (ex.: 20)"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-base font-extrabold"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['dinheiro', 'pix', 'cartao'] as PaymentMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setBauPayment(m)}
                  className={`min-h-[44px] rounded-xl text-xs font-bold border ${
                    bauPayment === m
                      ? 'bg-[#D8B27A] text-[#1C191D] border-[#D8B27A]'
                      : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                  }`}
                >
                  {PAYMENT_LABELS[m]}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={savingBau}
              className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm disabled:opacity-60"
            >
              {savingBau ? 'Salvando...' : 'Guardar no Baú de Natal'}
            </button>
          </form>

          {/* Cadastro de Cupons e Sorteio de Dezembro */}
          <section className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1C191D] flex items-center gap-1.5">
                <Ticket className="w-4 h-4 text-[#D48394]" />
                Cupons — Sorteio de Dezembro
              </h3>
              <button
                type="button"
                onClick={handleDrawWinner}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#D8B27A] text-[#1C191D] text-xs font-extrabold flex items-center gap-1.5"
              >
                <Trophy className="w-4 h-4" />
                Sortear Vencedora
              </button>
            </div>

            {winner && (
              <div className="p-4 rounded-xl bg-[#D8B27A]/20 border-2 border-[#D8B27A] space-y-1">
                <span className="text-xs font-extrabold uppercase text-[#1C191D]">
                  🎉 Vencedora Sorteada!
                </span>
                <p className="text-lg font-extrabold text-[#1C191D]">{winner.name}</p>
                <p className="text-xs font-semibold text-[#1C191D]/80">
                  WhatsApp: {winner.whatsapp} · Aniversário: {winner.birthDate}
                </p>
              </div>
            )}

            <form onSubmit={(e) => void handleAddCoupon(e)} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={couponName}
                  onChange={(e) => setCouponName(e.target.value)}
                  placeholder="Nome da cliente"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
                />
                <input
                  type="tel"
                  value={couponWhatsapp}
                  onChange={(e) => setCouponWhatsapp(e.target.value)}
                  placeholder="WhatsApp (ex.: 85 99999-0000)"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
                />
                <input
                  type="text"
                  value={couponBirth}
                  onChange={(e) => setCouponBirth(e.target.value)}
                  placeholder="Aniversário (ex.: 15/08)"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={savingCoupon}
                className="w-full min-h-[46px] rounded-xl bg-[#D48394] text-white font-bold text-sm disabled:opacity-60"
              >
                {savingCoupon ? 'Cadastrando...' : 'Cadastrar Cupom no Sorteio'}
              </button>
            </form>

            {coupons.length > 0 && (
              <div className="space-y-1.5 pt-2">
                {coupons.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF6F4] text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#1C191D]">{c.name}</span>
                      <span className="text-[#1C191D]/70 block">
                        {c.whatsapp} · Nasc.: {c.birthDate}
                      </span>
                    </div>
                    {confirmDeleteId === `coupon-${c.id}` ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteCoupon(c.id);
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
                        onClick={() => setConfirmDeleteId(`coupon-${c.id}`)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#1C191D]/50 hover:text-red-600"
                        aria-label="Remover cupom"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
