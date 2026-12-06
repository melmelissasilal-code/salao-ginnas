import { useEffect, useMemo, useState } from 'react';
import { Calculator, CheckCheck, MessageCircle, Trash2 } from 'lucide-react';
import { computeExpectedCashForDate } from '../../caixa/domain/dashboard';
import { buildWhatsAppShareUrl } from '../../caixa/domain/formatters';
import { formatBRL, formatDateBR, getLocalDateISO, round2, safeNumber } from '../../caixa/domain/pricing';
import type { CashClosing, SalonProfile, Transaction } from '../../caixa/domain/types';
import type { NewCashClosingInput } from '../../caixa/services/storageService';
import type { ToastKind } from '../../caixa/components/Toast';

interface CashClosingTabProps {
  transactions: Transaction[];
  cashClosings: CashClosing[];
  salon: SalonProfile;
  closedBy?: string;
  onSaveClosing: (input: NewCashClosingInput) => Promise<CashClosing>;
  onDeleteClosing: (id: string) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

export function CashClosingTab({
  transactions,
  cashClosings,
  salon,
  closedBy,
  onSaveClosing,
  onDeleteClosing,
  onNotify,
}: CashClosingTabProps) {
  const [date, setDate] = useState<string>(getLocalDateISO());
  const [actualPix, setActualPix] = useState<string>('');
  const [actualDinheiro, setActualDinheiro] = useState<string>('');
  const [actualCartao, setActualCartao] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const expected = useMemo(
    () => computeExpectedCashForDate(transactions, date),
    [transactions, date]
  );

  useEffect(() => {
    setActualPix(expected.pix > 0 ? String(expected.pix) : '0');
    setActualDinheiro(expected.dinheiro > 0 ? String(expected.dinheiro) : '0');
    setActualCartao(expected.cartao > 0 ? String(expected.cartao) : '0');
  }, [expected]);

  const numPix = round2(safeNumber(actualPix, 0));
  const numDinheiro = round2(safeNumber(actualDinheiro, 0));
  const numCartao = round2(safeNumber(actualCartao, 0));
  const actualTotal = round2(numPix + numDinheiro + numCartao);
  const totalDifference = round2(actualTotal - expected.total);

  const fillWithExpected = () => {
    setActualPix(String(expected.pix));
    setActualDinheiro(String(expected.dinheiro));
    setActualCartao(String(expected.cartao));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveClosing({
        date,
        expectedPix: expected.pix,
        expectedDinheiro: expected.dinheiro,
        expectedCartao: expected.cartao,
        actualPix: numPix,
        actualDinheiro: numDinheiro,
        actualCartao: numCartao,
        difference: totalDifference,
        notes: notes.trim() || undefined,
        closedBy,
      });
      setNotes('');
      onNotify('success', `Fechamento de ${formatDateBR(date)} salvo!`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar fechamento.');
    } finally {
      setSaving(false);
    }
  };

  const handleShareWhatsApp = () => {
    const diffText =
      totalDifference === 0
        ? '✅ Caixa bateu exato (R$ 0,00)'
        : totalDifference > 0
          ? `🟢 Sobra: +${formatBRL(totalDifference)}`
          : `🔴 Falta: ${formatBRL(totalDifference)}`;

    const text = [
      `🧾 *CONFERÊNCIA DE CAIXA — ${salon.name.toUpperCase()}*`,
      `📅 Data: ${formatDateBR(date)}`,
      ``,
      `• Pix: esperado ${formatBRL(expected.pix)} | real *${formatBRL(numPix)}*`,
      `• Dinheiro: esperado ${formatBRL(expected.dinheiro)} | real *${formatBRL(numDinheiro)}*`,
      `• Cartão: esperado ${formatBRL(expected.cartao)} | real *${formatBRL(numCartao)}*`,
      ``,
      `Total esperado: ${formatBRL(expected.total)}`,
      `Total conferido: *${formatBRL(actualTotal)}*`,
      diffText,
      notes.trim() ? `Obs.: ${notes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    window.open(buildWhatsAppShareUrl(text), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-white rounded-2xl p-4 sm:p-5 border border-[#1C191D]/10 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#1C191D] flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#D48394]" />
              Conferência de Gaveta, Pix e Cartão
            </h2>
            <p className="text-xs text-[#1C191D]/65">
              Compare o saldo líquido do dia (entradas − saídas) com o dinheiro real da gaveta e banco.
            </p>
          </div>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-xs font-bold"
          />
        </div>

        <div className="flex items-center justify-between bg-[#FAF6F4] rounded-xl p-3 text-xs">
          <span>
            Esperado pelo sistema em <strong>{formatDateBR(date)}</strong>:{' '}
            <strong className="text-sm text-[#1C191D]">{formatBRL(expected.total)}</strong>
          </span>
          <button
            type="button"
            onClick={fillWithExpected}
            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#1C191D]/15 font-bold text-[#1C191D]"
          >
            Igualar tudo
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Pix', expectedVal: expected.pix, value: actualPix, onChange: setActualPix },
            {
              label: 'Dinheiro (Gaveta)',
              expectedVal: expected.dinheiro,
              value: actualDinheiro,
              onChange: setActualDinheiro,
            },
            {
              label: 'Cartão (Maquininha)',
              expectedVal: expected.cartao,
              value: actualCartao,
              onChange: setActualCartao,
            },
          ].map((row) => {
            const diff = round2(safeNumber(row.value, 0) - row.expectedVal);
            return (
              <div
                key={row.label}
                className="rounded-xl p-3 bg-[#FAF6F4] border border-[#1C191D]/10 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#1C191D]">{row.label}</span>
                  <span className="text-[#1C191D]/60">Esp.: {formatBRL(row.expectedVal)}</span>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={row.value}
                  onChange={(e) => row.onChange(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#1C191D]/20 text-base font-extrabold"
                />
                <span
                  className={`block text-[11px] font-bold ${
                    diff === 0
                      ? 'text-emerald-700'
                      : diff > 0
                        ? 'text-sky-700'
                        : 'text-red-700'
                  }`}
                >
                  {diff === 0
                    ? '✓ Bateu exato'
                    : diff > 0
                      ? `+ ${formatBRL(diff)} sobra`
                      : `${formatBRL(diff)} diferença`}
                </span>
              </div>
            );
          })}
        </div>

        <div
          className={`rounded-xl p-3.5 border flex flex-wrap items-center justify-between gap-2 ${
            totalDifference === 0
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : totalDifference > 0
                ? 'bg-sky-50 border-sky-200 text-sky-900'
                : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="text-xs">
            <span className="block font-semibold">Conferido Total: {formatBRL(actualTotal)}</span>
            <strong className="text-sm">
              {totalDifference === 0
                ? 'Caixa 100% fechado sem diferença'
                : totalDifference > 0
                  ? `Sobra de ${formatBRL(totalDifference)}`
                  : `Falta de ${formatBRL(Math.abs(totalDifference))}`}
            </strong>
          </div>
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Observação do fechamento (ex.: troco deixado na gaveta)"
          className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <CheckCheck className="w-4 h-4 text-[#D8B27A]" />
            {saving ? 'Salvando...' : 'Salvar Fechamento'}
          </button>
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="min-h-[48px] rounded-xl bg-[#D48394] text-white font-bold text-sm flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            Enviar Conferência no WhatsApp
          </button>
        </div>
      </form>

      {/* Histórico */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-2.5">
        <h3 className="text-sm font-extrabold text-[#1C191D]">Últimos Fechamentos Salvos</h3>
        {cashClosings.length === 0 ? (
          <p className="text-xs text-[#1C191D]/60">Nenhum fechamento registrado ainda.</p>
        ) : (
          cashClosings.slice(0, 10).map((c) => {
            const totalReal = round2(c.actualPix + c.actualDinheiro + c.actualCartao);
            return (
              <div
                key={c.id}
                className="p-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/10 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <strong className="text-sm text-[#1C191D]">{formatDateBR(c.date)}</strong>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        c.difference === 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : c.difference > 0
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {c.difference === 0
                        ? 'Exato'
                        : c.difference > 0
                          ? `+${formatBRL(c.difference)}`
                          : formatBRL(c.difference)}
                    </span>
                  </div>
                  <p className="text-xs text-[#1C191D]/70">
                    Conferido: <strong>{formatBRL(totalReal)}</strong> (Pix {formatBRL(c.actualPix)} · Din.{' '}
                    {formatBRL(c.actualDinheiro)} · Cart. {formatBRL(c.actualCartao)})
                  </p>
                  {c.notes && <p className="text-[11px] text-[#1C191D]/60 mt-0.5">{c.notes}</p>}
                </div>

                {confirmDeleteId === c.id ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        void onDeleteClosing(c.id);
                        setConfirmDeleteId(null);
                      }}
                      className="min-h-[34px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[34px] px-2 rounded-lg bg-white border border-[#1C191D]/15 text-xs font-semibold"
                    >
                      Não
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(c.id)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#1C191D]/50 hover:text-red-600 shrink-0"
                    aria-label="Excluir fechamento"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
