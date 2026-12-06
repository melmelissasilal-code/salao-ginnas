import { useMemo, useState } from 'react';
import { CheckCheck, ClipboardPaste, Trash2, Wand2 } from 'lucide-react';
import { DEFAULT_PROFESSIONALS } from '../domain/defaults';
import { formatBRL, getLocalDateISO, safeNumber } from '../domain/pricing';
import { parseWhatsAppMessages } from '../domain/whatsappParser';
import {
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_LABELS,
  type ParsedDraftItem,
  type PaymentMethod,
  type Professional,
  type SalonProfessional,
  type TransactionType,
} from '../domain/types';
import type { NewTransactionInput } from '../services/storageService';
import type { ToastKind } from './Toast';

interface WhatsAppImportTabProps {
  professionals?: SalonProfessional[];
  onImportBatch: (inputs: NewTransactionInput[]) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

export function WhatsAppImportTab({
  professionals = DEFAULT_PROFESSIONALS,
  onImportBatch,
  onNotify,
}: WhatsAppImportTabProps) {
  const activeProfessionals = useMemo(() => {
    const active = professionals.filter((p) => p.active);
    return active.length > 0 ? active : DEFAULT_PROFESSIONALS;
  }, [professionals]);
  const [rawText, setRawText] = useState<string>('');
  const [drafts, setDrafts] = useState<ParsedDraftItem[]>([]);
  const [importing, setImporting] = useState<boolean>(false);

  const handleParse = () => {
    const parsed = parseWhatsAppMessages(rawText, getLocalDateISO());
    if (parsed.length === 0) {
      onNotify('error', 'Cole pelo menos uma mensagem do grupo para ler.');
      return;
    }
    setDrafts(parsed);
    onNotify('info', `${parsed.length} mensagem(ns) lida(s). Confira antes de confirmar.`);
  };

  const updateDraft = (id: string, patch: Partial<ParsedDraftItem>) => {
    setDrafts((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((item) => item.id !== id));
  };

  const handleConfirmImport = async () => {
    if (drafts.length === 0) {
      onNotify('error', 'Nenhum item na prévia para importar.');
      return;
    }

    setImporting(true);
    try {
      const inputs: NewTransactionInput[] = drafts.map((d) => ({
        date: d.date || getLocalDateISO(),
        type: d.type,
        description: d.description.trim() || 'Atendimento do grupo',
        amount: Math.max(0, safeNumber(d.amount, 0)),
        professional: d.professional,
        paymentMethod: d.paymentMethod,
        hasBabyliss: d.hasBabyliss,
        expenseCategory: d.type === 'saida' ? d.expenseCategory ?? 'produto_material' : undefined,
        source: 'whatsapp',
      }));

      await onImportBatch(inputs);
      setRawText('');
      setDrafts([]);
      onNotify(
        'success',
        `${inputs.length} registro(s) importado(s)! Se algum estiver sem preço, a Gina define no painel dela.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao importar mensagens.');
    } finally {
      setImporting(false);
    }
  };

  const totalPreview = drafts.reduce(
    (acc, d) => (d.type === 'saida' || d.type === 'bau_natal' ? acc : acc + safeNumber(d.amount, 0)),
    0
  );

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-3">
        <div className="flex items-center gap-2">
          <ClipboardPaste className="w-5 h-5 text-[#D48394]" />
          <h2 className="text-sm font-bold text-[#1C191D]">
            Colar Mensagens do Grupo do WhatsApp
          </h2>
        </div>

        <textarea
          rows={5}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={'Cole aqui as mensagens copiadas do grupo.\nExemplo:\n[05/12 14:20] Mary: escova medio + babyliss 60+20 pix\n[05/12 15:10] Gina: paguei 45 de água dinheiro'}
          className="w-full p-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm leading-relaxed"
        />

        <button
          type="button"
          onClick={handleParse}
          className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm flex items-center justify-center gap-2"
        >
          <Wand2 className="w-4 h-4 text-[#D8B27A]" />
          Ler Mensagens Automaticamente
        </button>
      </section>

      {drafts.length > 0 && (
        <section className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#1C191D]">
                Prévia Editável ({drafts.length} itens)
              </h3>
              <p className="text-xs text-[#1C191D]/60">
                Soma de entradas: <strong>{formatBRL(totalPreview)}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrafts([])}
              className="text-xs font-semibold text-[#1C191D]/60 min-h-[36px] px-2"
            >
              Limpar
            </button>
          </div>

          <div className="space-y-3">
            {drafts.map((item) => (
              <div
                key={item.id}
                className={`p-3 rounded-xl border space-y-2.5 ${
                  item.amount <= 0
                    ? 'bg-amber-50 border-amber-300'
                    : 'bg-[#FAF6F4] border-[#1C191D]/15'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] text-[#1C191D]/60 italic break-all">
                    “{item.rawLine}”
                  </span>
                  <button
                    type="button"
                    onClick={() => removeDraft(item.id)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#1C191D]/50 hover:text-red-600 shrink-0"
                    aria-label="Remover item da prévia"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => updateDraft(item.id, { description: e.target.value })}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#1C191D]/15 text-sm font-semibold"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={item.amount === 0 ? '' : item.amount}
                    placeholder="0,00"
                    onChange={(e) =>
                      updateDraft(item.id, { amount: safeNumber(e.target.value, 0) })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#1C191D]/15 text-sm font-extrabold"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <select
                    value={item.type}
                    onChange={(e) =>
                      updateDraft(item.id, { type: e.target.value as TransactionType })
                    }
                    className="min-h-[44px] px-2.5 rounded-xl bg-white border border-[#1C191D]/15 text-xs font-semibold"
                  >
                    <option value="entrada_servico">Serviço</option>
                    <option value="entrada_produto">Produto</option>
                    <option value="saida">Saída</option>
                    <option value="bau_natal">Baú de Natal</option>
                  </select>

                  <select
                    value={item.professional}
                    onChange={(e) =>
                      updateDraft(item.id, { professional: e.target.value as Professional })
                    }
                    className="min-h-[44px] px-2.5 rounded-xl bg-white border border-[#1C191D]/15 text-xs font-semibold"
                  >
                    {activeProfessionals.map((p) => (
                      <option key={p.id} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={item.paymentMethod}
                    onChange={(e) =>
                      updateDraft(item.id, { paymentMethod: e.target.value as PaymentMethod })
                    }
                    className="min-h-[44px] px-2.5 rounded-xl bg-white border border-[#1C191D]/15 text-xs font-semibold"
                  >
                    {(['pix', 'dinheiro', 'cartao'] as PaymentMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_LABELS[m]}
                      </option>
                    ))}
                  </select>

                  <input
                    type="date"
                    value={item.date}
                    onChange={(e) => updateDraft(item.id, { date: e.target.value })}
                    className="min-h-[44px] px-2.5 rounded-xl bg-white border border-[#1C191D]/15 text-xs font-semibold"
                  />
                </div>

                {item.type === 'saida' && (
                  <select
                    value={item.expenseCategory ?? 'produto_material'}
                    onChange={(e) =>
                      updateDraft(item.id, {
                        expenseCategory: e.target.value as ParsedDraftItem['expenseCategory'],
                      })
                    }
                    className="w-full min-h-[44px] px-2.5 rounded-xl bg-white border border-[#1C191D]/15 text-xs font-semibold"
                  >
                    {Object.entries(EXPENSE_CATEGORY_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        Categoria: {label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={importing}
            onClick={() => void handleConfirmImport()}
            className="w-full min-h-[52px] rounded-xl bg-[#D48394] text-white font-bold text-base flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <CheckCheck className="w-5 h-5" />
            {importing ? 'Importando...' : 'Confirmar e Importar para o Caixa'}
          </button>
        </section>
      )}
    </div>
  );
}
