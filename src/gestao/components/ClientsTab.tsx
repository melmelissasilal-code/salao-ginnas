import { useMemo, useState } from 'react';
import {
  Cake,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatBRL, formatDateBR, getLocalDateISO } from '../../caixa/domain/pricing';
import {
  CLIENT_ORIGIN_LABELS,
  type Client,
  type ClientOrigin,
  type RaffleCoupon,
  type Transaction,
} from '../../caixa/domain/types';
import type { SaveClientInput } from '../../caixa/services/storageService';
import type { ToastKind } from '../../caixa/components/Toast';

interface ClientsTabProps {
  clients: Client[];
  transactions: Transaction[];
  coupons: RaffleCoupon[];
  onSaveClient: (input: SaveClientInput, existingId?: string) => Promise<Client>;
  onDeleteClient: (id: string) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

type ClientFilter = 'todos' | 'aniversariantes' | 'reativar' | 'ficha';

function daysSinceISO(isoDate?: string): number | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const visit = new Date(y, m - 1, d);
  const todayStr = getLocalDateISO();
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const today = new Date(ty, tm - 1, td);
  const diffMs = today.getTime() - visit.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

function isCurrentMonthBirthday(birthDate?: string): boolean {
  if (!birthDate) return false;
  const currentMonth = new Date().getMonth() + 1;
  const matchBR = birthDate.match(/^(\d{1,2})\/(\d{1,2})/);
  if (matchBR) {
    return Number(matchBR[2]) === currentMonth;
  }
  const matchISO = birthDate.match(/^\d{4}-(\d{2})-\d{2}/);
  if (matchISO) {
    return Number(matchISO[1]) === currentMonth;
  }
  return false;
}

function formatWhatsAppLink(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  const full = digits.startsWith('55') ? digits : `55${digits}`;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

export function ClientsTab({
  clients,
  transactions,
  coupons,
  onSaveClient,
  onDeleteClient,
  onNotify,
}: ClientsTabProps) {
  const [search, setSearch] = useState<string>('');
  const [filter, setFilter] = useState<ClientFilter>('todos');
  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [importing, setImporting] = useState<boolean>(false);

  // Form fields
  const [name, setName] = useState<string>('');
  const [whatsapp, setWhatsapp] = useState<string>('');
  const [birthDate, setBirthDate] = useState<string>('');
  const [origin, setOrigin] = useState<ClientOrigin>('instagram');
  const [hairFormula, setHairFormula] = useState<string>('');
  const [megaHairNotes, setMegaHairNotes] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Histórico calculado por nome da cliente nas transações
  const statsByName = useMemo(() => {
    const map = new Map<string, { count: number; total: number; lastDate: string }>();
    for (const tx of transactions) {
      if (tx.type !== 'entrada_servico' && tx.type !== 'entrada_produto') continue;
      const key = tx.clientName?.trim().toLowerCase();
      if (!key) continue;
      const prev = map.get(key) ?? { count: 0, total: 0, lastDate: tx.date };
      map.set(key, {
        count: prev.count + 1,
        total: prev.total + tx.amount,
        lastDate: tx.date > prev.lastDate ? tx.date : prev.lastDate,
      });
    }
    return map;
  }, [transactions]);

  // Nomes encontrados em transações ou cupons que ainda não têm ficha em clients
  const missingFromClients = useMemo(() => {
    const existingKeys = new Set(clients.map((c) => c.name.trim().toLowerCase()));
    const candidates = new Map<
      string,
      { name: string; whatsapp?: string; birthDate?: string; lastVisitDate?: string }
    >();

    for (const c of coupons) {
      const clean = c.name.trim();
      const key = clean.toLowerCase();
      if (clean.length >= 2 && !existingKeys.has(key) && !candidates.has(key)) {
        candidates.set(key, {
          name: clean,
          whatsapp: c.whatsapp,
          birthDate: c.birthDate === 'Não informado' ? undefined : c.birthDate,
        });
      }
    }

    for (const tx of transactions) {
      const clean = tx.clientName?.trim();
      if (!clean || clean.length < 2) continue;
      const key = clean.toLowerCase();
      if (existingKeys.has(key)) continue;
      const prev = candidates.get(key);
      if (!prev) {
        candidates.set(key, { name: clean, lastVisitDate: tx.date });
      } else if (!prev.lastVisitDate || tx.date > prev.lastVisitDate) {
        candidates.set(key, { ...prev, lastVisitDate: tx.date });
      }
    }

    return Array.from(candidates.values());
  }, [clients, coupons, transactions]);

  const enrichedClients = useMemo(() => {
    return clients.map((client) => {
      const key = client.name.trim().toLowerCase();
      const txStats = statsByName.get(key);
      const effectiveLastVisit =
        txStats && (!client.lastVisitDate || txStats.lastDate > client.lastVisitDate)
          ? txStats.lastDate
          : client.lastVisitDate;
      const inactiveDays = daysSinceISO(effectiveLastVisit);
      const isBirthday = isCurrentMonthBirthday(client.birthDate);
      const hasTechSheet = Boolean(client.hairFormula?.trim() || client.megaHairNotes?.trim());

      return {
        client,
        visitsCount: txStats?.count ?? 0,
        totalSpent: txStats?.total ?? 0,
        effectiveLastVisit,
        inactiveDays,
        isBirthday,
        hasTechSheet,
      };
    });
  }, [clients, statsByName]);

  const summary = useMemo(() => {
    return {
      total: enrichedClients.length,
      birthdays: enrichedClients.filter((e) => e.isBirthday).length,
      inactive: enrichedClients.filter((e) => e.inactiveDays !== null && e.inactiveDays >= 30)
        .length,
      withTechSheet: enrichedClients.filter((e) => e.hasTechSheet).length,
    };
  }, [enrichedClients]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedClients.filter((entry) => {
      if (filter === 'aniversariantes' && !entry.isBirthday) return false;
      if (filter === 'reativar' && (entry.inactiveDays === null || entry.inactiveDays < 30)) {
        return false;
      }
      if (filter === 'ficha' && !entry.hasTechSheet) return false;

      if (!q) return true;
      return (
        entry.client.name.toLowerCase().includes(q) ||
        (entry.client.whatsapp || '').toLowerCase().includes(q) ||
        (entry.client.hairFormula || '').toLowerCase().includes(q) ||
        (entry.client.megaHairNotes || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedClients, filter, search]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setWhatsapp('');
    setBirthDate('');
    setOrigin('instagram');
    setHairFormula('');
    setMegaHairNotes('');
    setNotes('');
    setShowForm(false);
  };

  const startEdit = (c: Client) => {
    setEditingId(c.id);
    setName(c.name);
    setWhatsapp(c.whatsapp || '');
    setBirthDate(c.birthDate || '');
    setOrigin(c.origin || 'instagram');
    setHairFormula(c.hairFormula || '');
    setMegaHairNotes(c.megaHairNotes || '');
    setNotes(c.notes || '');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('error', 'Informe o nome da cliente.');
      return;
    }

    setSaving(true);
    try {
      await onSaveClient(
        {
          name: name.trim(),
          whatsapp: whatsapp.trim() || undefined,
          birthDate: birthDate.trim() || undefined,
          origin,
          hairFormula: hairFormula.trim() || undefined,
          megaHairNotes: megaHairNotes.trim() || undefined,
          notes: notes.trim() || undefined,
        },
        editingId ?? undefined
      );
      onNotify('success', editingId ? 'Ficha atualizada!' : 'Cliente cadastrada no CRM!');
      resetForm();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar cliente.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportMissing = async () => {
    if (missingFromClients.length === 0 || importing) return;
    setImporting(true);
    try {
      let importedCount = 0;
      for (const item of missingFromClients) {
        await onSaveClient({
          name: item.name,
          whatsapp: item.whatsapp,
          birthDate: item.birthDate,
          lastVisitDate: item.lastVisitDate,
          origin: 'whatsapp',
        });
        importedCount += 1;
      }
      onNotify('success', `${importedCount} cliente(s) importada(s) para o CRM!`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao importar clientes.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Resumo CRM */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white rounded-2xl p-3.5 border border-[#1C191D]/10">
          <span className="text-[11px] font-semibold text-[#1C191D]/60 block">Total Clientes</span>
          <strong className="text-xl font-extrabold text-[#1C191D]">{summary.total}</strong>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-[#1C191D]/10">
          <span className="text-[11px] font-semibold text-[#D48394] block">Aniversariantes</span>
          <strong className="text-xl font-extrabold text-[#1C191D]">{summary.birthdays}</strong>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-[#1C191D]/10">
          <span className="text-[11px] font-semibold text-amber-700 block">+30 dias sem vir</span>
          <strong className="text-xl font-extrabold text-amber-800">{summary.inactive}</strong>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-[#1C191D]/10">
          <span className="text-[11px] font-semibold text-[#1C191D]/60 block">Com Ficha Técnica</span>
          <strong className="text-xl font-extrabold text-[#1C191D]">{summary.withTechSheet}</strong>
        </div>
      </div>

      {/* Sugestão de importação automática */}
      {missingFromClients.length > 0 && (
        <div className="rounded-2xl p-4 bg-[#D8B27A]/15 border border-[#D8B27A] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#1C191D]">
            <strong className="block text-sm">
              {missingFromClients.length} cliente(s) encontrada(s) nos lançamentos/cupons
            </strong>
            Importe para o CRM com 1 clique para acompanhar retornos e fichas técnicas.
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={() => void handleImportMissing()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#1C191D] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
          >
            <UserPlus className="w-4 h-4 text-[#D8B27A]" />
            {importing ? 'Importando...' : 'Importar automaticamente'}
          </button>
        </div>
      )}

      {/* Barra de ações + Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#D48394]" />
            <h2 className="text-sm font-extrabold text-[#1C191D]">Base de Clientes &amp; Fichas</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (showForm && !editingId) {
                resetForm();
              } else {
                resetForm();
                setShowForm(true);
              }
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#1C191D] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-[#D8B27A]" />
            Nova Cliente
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#1C191D]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, WhatsApp, fórmula ou Mega Hair..."
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/15 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['todos', `Todas (${summary.total})`],
              ['aniversariantes', `Aniversariantes (${summary.birthdays})`],
              ['reativar', `Reativar +30d (${summary.inactive})`],
              ['ficha', `Com ficha (${summary.withTechSheet})`],
            ] as Array<[ClientFilter, string]>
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

      {/* Formulário Cadastro / Edição */}
      {showForm && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="bg-white rounded-2xl p-4 border-2 border-[#D48394] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#1C191D]">
              {editingId ? 'Editar Ficha da Cliente' : 'Cadastrar Nova Cliente'}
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
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">Nome *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome completo"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">WhatsApp</label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="(85) 99999-0000"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Aniversário (DD/MM)
              </label>
              <input
                type="text"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                placeholder="Ex.: 15/08"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Como conheceu o salão?
              </label>
              <select
                value={origin}
                onChange={(e) => setOrigin(e.target.value as ClientOrigin)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-semibold"
              >
                {Object.entries(CLIENT_ORIGIN_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Ficha Técnica de Química / Coloração (OX, numeração, tempo)
            </label>
            <input
              type="text"
              value={hairFormula}
              onChange={(e) => setHairFormula(e.target.value)}
              placeholder="Ex.: Raiz 7.1 + OX 20vol (35min) + tonalizante 9.89"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Ficha de Mega Hair (cor, tamanho, gramas, técnica)
            </label>
            <input
              type="text"
              value={megaHairNotes}
              onChange={(e) => setMegaHairNotes(e.target.value)}
              placeholder="Ex.: 200g 60cm loiro pérola · Fita adesiva"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
              Observações gerais
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Preferências de horário, alergias, histórico..."
              className="w-full p-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm disabled:opacity-60"
          >
            {saving ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Cadastrar Cliente'}
          </button>
        </form>
      )}

      {/* Lista de Clientes */}
      <div className="space-y-2.5">
        {filteredClients.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#1C191D]/60 border border-[#1C191D]/10">
            Nenhuma cliente encontrada neste filtro.
          </div>
        ) : (
          filteredClients.map(
            ({
              client,
              visitsCount,
              totalSpent,
              effectiveLastVisit,
              inactiveDays,
              isBirthday,
            }) => (
              <div
                key={client.id}
                className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-extrabold text-[#1C191D]">{client.name}</h3>
                      {isBirthday && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#D48394]/15 text-[#D48394]">
                          <Cake className="w-3 h-3" /> Aniversariante
                        </span>
                      )}
                      {inactiveDays !== null && inactiveDays >= 30 && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          {inactiveDays}d sem voltar
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#1C191D]/70 mt-0.5">
                      {client.whatsapp || 'Sem WhatsApp'}
                      {client.birthDate ? ` · Nasc.: ${client.birthDate}` : ''}
                      {client.origin ? ` · Origem: ${CLIENT_ORIGIN_LABELS[client.origin]}` : ''}
                    </p>
                  </div>

                  <div className="text-right text-xs shrink-0">
                    <strong className="block text-sm font-extrabold text-[#1C191D]">
                      {formatBRL(totalSpent)}
                    </strong>
                    <span className="text-[#1C191D]/60">
                      {visitsCount} atend.
                      {effectiveLastVisit ? ` · Últ.: ${formatDateBR(effectiveLastVisit)}` : ''}
                    </span>
                  </div>
                </div>

                {(client.hairFormula || client.megaHairNotes || client.notes) && (
                  <div className="bg-[#FAF6F4] rounded-xl p-2.5 text-xs space-y-1 border border-[#1C191D]/10">
                    {client.hairFormula && (
                      <p>
                        <strong className="text-[#1C191D]">Química:</strong> {client.hairFormula}
                      </p>
                    )}
                    {client.megaHairNotes && (
                      <p className="flex items-start gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-[#D8B27A] shrink-0 mt-0.5" />
                        <span>
                          <strong>Mega Hair:</strong> {client.megaHairNotes}
                        </span>
                      </p>
                    )}
                    {client.notes && <p className="text-[#1C191D]/75">{client.notes}</p>}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                  {client.whatsapp && (
                    <a
                      href={formatWhatsAppLink(
                        client.whatsapp,
                        inactiveDays !== null && inactiveDays >= 30
                          ? `Oi, ${client.name}! Aqui é do Salão Ginnas 💖 Faz um tempinho que não te vemos por aqui. Quer agendar um horário essa semana?`
                          : isBirthday
                            ? `Parabéns, ${client.name}! 🎉 Aqui é do Salão Ginnas. Preparamos um carinho especial para o seu mês de aniversário!`
                            : `Oi, ${client.name}! Aqui é do Salão Ginnas 💖`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => startEdit(client)}
                    className="min-h-[36px] px-3 rounded-lg bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Editar
                  </button>
                  {confirmDeleteId === client.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteClient(client.id);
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
                      onClick={() => setConfirmDeleteId(client.id)}
                      className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#1C191D]/50 hover:text-red-600"
                      aria-label="Excluir cliente"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )
          )
        )}
      </div>
    </div>
  );
}
