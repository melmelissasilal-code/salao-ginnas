import { useMemo, useState } from 'react';
import { Gift, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { formatBRL, formatDateBR, getLocalDateISO, safeNumber } from '../../caixa/domain/pricing';
import { PAYMENT_LABELS, type Client, type ClientPackage, type PaymentMethod } from '../../caixa/domain/types';
import type { SavePackageInput } from '../../caixa/services/storageService';
import type { ToastKind } from '../../caixa/components/Toast';

interface PackagesTabProps {
  packages: ClientPackage[];
  clients: Client[];
  onSavePackage: (
    input: SavePackageInput,
    options: { recordIncome: boolean; paymentMethod: PaymentMethod }
  ) => Promise<void>;
  onConsumeSession: (pkg: ClientPackage) => Promise<void>;
  onToggleActive: (pkg: ClientPackage) => Promise<void>;
  onDeletePackage: (id: string) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

export function PackagesTab({
  packages,
  clients,
  onSavePackage,
  onConsumeSession,
  onToggleActive,
  onDeletePackage,
  onNotify,
}: PackagesTabProps) {
  const [showForm, setShowForm] = useState<boolean>(false);
  const [clientName, setClientName] = useState<string>('');
  const [name, setName] = useState<string>('Pacote 4 Escovas');
  const [totalSessions, setTotalSessions] = useState<string>('4');
  const [totalPaid, setTotalPaid] = useState<string>('200');
  const [expiresAt, setExpiresAt] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [recordIncome, setRecordIncome] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const summary = useMemo(() => {
    const activePkgs = packages.filter((p) => p.active && p.usedSessions < p.totalSessions);
    const remainingSessions = activePkgs.reduce(
      (acc, p) => acc + Math.max(0, p.totalSessions - p.usedSessions),
      0
    );
    const totalRevenue = packages.reduce((acc, p) => acc + p.totalPaid, 0);
    return {
      activeCount: activePkgs.length,
      remainingSessions,
      totalRevenue,
    };
  }, [packages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !name.trim()) {
      onNotify('error', 'Informe o nome da cliente e do pacote.');
      return;
    }
    const sessions = Math.max(1, Math.floor(safeNumber(totalSessions, 1)));
    const paid = Math.max(0, safeNumber(totalPaid, 0));

    setSaving(true);
    try {
      const matchedClient = clients.find(
        (c) => c.name.trim().toLowerCase() === clientName.trim().toLowerCase()
      );
      await onSavePackage(
        {
          clientId: matchedClient?.id,
          clientName: clientName.trim(),
          name: name.trim(),
          totalSessions: sessions,
          usedSessions: 0,
          totalPaid: paid,
          expiresAt: expiresAt || undefined,
          active: true,
          notes: notes.trim() || undefined,
        },
        { recordIncome, paymentMethod }
      );
      setClientName('');
      setNotes('');
      setExpiresAt('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-white rounded-2xl p-3.5 border border-[#1C191D]/10">
          <span className="text-[11px] font-semibold text-[#1C191D]/60 block">Pacotes Ativos</span>
          <strong className="text-xl font-extrabold text-[#1C191D]">{summary.activeCount}</strong>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-[#1C191D]/10">
          <span className="text-[11px] font-semibold text-[#D48394] block">Sessões Restantes</span>
          <strong className="text-xl font-extrabold text-[#1C191D]">
            {summary.remainingSessions}
          </strong>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-[#1C191D]/10">
          <span className="text-[11px] font-semibold text-emerald-700 block">Vendido Total</span>
          <strong className="text-base sm:text-lg font-extrabold text-emerald-700">
            {formatBRL(summary.totalRevenue)}
          </strong>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-[#1C191D] flex items-center gap-2">
            <Gift className="w-4 h-4 text-[#D48394]" />
            Pacotes &amp; Combos Pré-Pagos
          </h2>
          <p className="text-xs text-[#1C191D]/65">
            Ao digitar o nome da cliente no /caixa, o pacote ativo aparece automaticamente para dar baixa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="min-h-[40px] px-3.5 rounded-xl bg-[#1C191D] text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4 text-[#D8B27A]" />
          Novo Pacote
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-white rounded-2xl p-4 border-2 border-[#D48394] space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Nome da Cliente *
              </label>
              <input
                type="text"
                list="packages-clients-list"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Ex.: Ana Clara"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
              {clients.length > 0 && (
                <datalist id="packages-clients-list">
                  {clients.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              )}
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Nome do Pacote *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Pacote 4 Escovas"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Quantidade de Sessões
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                value={totalSessions}
                onChange={(e) => setTotalSessions(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Valor Pago (R$)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={totalPaid}
                onChange={(e) => setTotalPaid(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-extrabold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Validade (opcional)
              </label>
              <input
                type="date"
                min={getLocalDateISO()}
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Forma de Pagamento
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-semibold"
              >
                {(['pix', 'dinheiro', 'cartao'] as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF6F4] text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={recordIncome}
              onChange={(e) => setRecordIncome(e.target.checked)}
              className="w-4 h-4 accent-[#1C191D]"
            />
            Registrar entrada do valor no caixa de hoje automaticamente
          </label>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Observação opcional"
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm disabled:opacity-60"
          >
            {saving ? 'Salvando...' : 'Criar Pacote Pré-Pago'}
          </button>
        </form>
      )}

      <div className="space-y-2.5">
        {packages.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#1C191D]/60 border border-[#1C191D]/10">
            Nenhum pacote cadastrado ainda.
          </div>
        ) : (
          packages.map((pkg) => {
            const remaining = Math.max(0, pkg.totalSessions - pkg.usedSessions);
            const pct = Math.min(100, Math.round((pkg.usedSessions / pkg.totalSessions) * 100));
            const matchedClient = clients.find(
              (c) => c.name.trim().toLowerCase() === pkg.clientName.trim().toLowerCase()
            );

            return (
              <div
                key={pkg.id}
                className={`bg-white rounded-2xl p-4 border space-y-2.5 ${
                  pkg.active && remaining > 0
                    ? 'border-[#1C191D]/10'
                    : 'border-[#1C191D]/10 opacity-65'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <strong className="text-sm text-[#1C191D]">{pkg.clientName}</strong>
                      <span className="text-xs font-bold text-[#D48394]">{pkg.name}</span>
                      {remaining === 0 && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          Concluído
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#1C191D]/70 mt-0.5">
                      Pago: <strong>{formatBRL(pkg.totalPaid)}</strong> · Usadas{' '}
                      <strong>{pkg.usedSessions}</strong> de <strong>{pkg.totalSessions}</strong> (restam{' '}
                      <strong>{remaining}</strong>)
                      {pkg.expiresAt ? ` · Validade: ${formatDateBR(pkg.expiresAt)}` : ''}
                    </p>
                  </div>
                </div>

                <div className="h-2 rounded-full bg-[#FAF6F4] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#D48394] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {pkg.active && remaining > 0 && (
                    <button
                      type="button"
                      onClick={() => void onConsumeSession(pkg)}
                      className="min-h-[36px] px-3 rounded-lg bg-[#1C191D] text-white text-xs font-bold"
                    >
                      +1 sessão usada
                    </button>
                  )}

                  {matchedClient?.whatsapp && (
                    <a
                      href={`https://wa.me/${
                        matchedClient.whatsapp.replace(/\D/g, '').startsWith('55')
                          ? matchedClient.whatsapp.replace(/\D/g, '')
                          : `55${matchedClient.whatsapp.replace(/\D/g, '')}`
                      }?text=${encodeURIComponent(
                        `Oi, ${pkg.clientName}! 💖 Passando para lembrar que no seu ${pkg.name} ainda restam ${remaining} sessão(ões) disponível(is). Vamos agendar?`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Avisar saldo
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => void onToggleActive(pkg)}
                    className="min-h-[36px] px-2.5 rounded-lg bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold"
                  >
                    {pkg.active ? 'Pausar' : 'Reativar'}
                  </button>

                  {confirmDeleteId === pkg.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          void onDeletePackage(pkg.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[36px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[36px] px-2 rounded-lg bg-white border border-[#1C191D]/15 text-xs font-semibold"
                      >
                        Não
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(pkg.id)}
                      className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#1C191D]/50 hover:text-red-600"
                      aria-label="Excluir pacote"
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
