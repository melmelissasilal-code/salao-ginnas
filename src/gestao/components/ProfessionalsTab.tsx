import { useState } from 'react';
import { Crown, Pencil, Plus, Trash2, UsersRound } from 'lucide-react';
import { slugify } from '../../caixa/domain/defaults';
import { safeNumber } from '../../caixa/domain/pricing';
import type { SalonProfessional } from '../../caixa/domain/types';
import type { SaveProfessionalInput } from '../../caixa/services/storageService';
import type { ToastKind } from '../../caixa/components/Toast';

interface ProfessionalsTabProps {
  professionals: SalonProfessional[];
  onSaveProfessional: (
    input: SaveProfessionalInput,
    existingId?: string
  ) => Promise<SalonProfessional>;
  onDeleteProfessional: (id: string) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

export function ProfessionalsTab({
  professionals,
  onSaveProfessional,
  onDeleteProfessional,
  onNotify,
}: ProfessionalsTabProps) {
  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const [name, setName] = useState<string>('');
  const [commissionRate, setCommissionRate] = useState<string>('0');
  const [isOwner, setIsOwner] = useState<boolean>(false);
  const [active, setActive] = useState<boolean>(true);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCommissionRate('0');
    setIsOwner(false);
    setActive(true);
    setShowForm(false);
  };

  const startEdit = (p: SalonProfessional) => {
    setEditingId(p.id);
    setName(p.name);
    setCommissionRate(String(p.defaultCommissionRate));
    setIsOwner(p.isOwner);
    setActive(p.active);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('error', 'Informe o nome do profissional.');
      return;
    }
    setSaving(true);
    try {
      const existing = editingId ? professionals.find((p) => p.id === editingId) : undefined;
      await onSaveProfessional(
        {
          slug: existing ? existing.slug : slugify(name),
          name: name.trim(),
          defaultCommissionRate: Math.min(100, Math.max(0, safeNumber(commissionRate, 0))),
          isOwner,
          active,
          sortOrder: existing ? existing.sortOrder : professionals.length + 1,
        },
        editingId ?? undefined
      );
      onNotify('success', editingId ? 'Profissional atualizado!' : 'Profissional cadastrado!');
      resetForm();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar profissional.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (p: SalonProfessional) => {
    try {
      await onSaveProfessional({ ...p, active: !p.active }, p.id);
      onNotify('info', !p.active ? `${p.name} reativado(a).` : `${p.name} ocultado(a) do /caixa.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao atualizar profissional.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-[#1C191D] flex items-center gap-2">
            <UsersRound className="w-4 h-4 text-[#D48394]" />
            Equipe &amp; Regras de Comissão ({professionals.length})
          </h2>
          <p className="text-xs text-[#1C191D]/65">
            Quem estiver ativo aqui aparece automaticamente na tela de atendimento do /caixa.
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
          Novo Membro
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="bg-white rounded-2xl p-4 border-2 border-[#D48394] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#1C191D]">
              {editingId ? 'Editar Profissional' : 'Adicionar Profissional'}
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
                placeholder="Ex.: Carla (Cílios)"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Comissão padrão (%) — 0 para caixa integral do salão
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                max="100"
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-bold"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF6F4] text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={isOwner}
              onChange={(e) => setIsOwner(e.target.checked)}
              className="w-4 h-4 accent-[#1C191D]"
            />
            Proprietária / Sócia do salão
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm disabled:opacity-60"
          >
            {saving ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Cadastrar Profissional'}
          </button>
        </form>
      )}

      <div className="space-y-2">
        {professionals.map((p) => (
          <div
            key={p.id}
            className={`bg-white rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              p.active ? 'border-[#1C191D]/10' : 'border-[#1C191D]/10 opacity-60'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <strong className="text-sm text-[#1C191D]">{p.name}</strong>
                {p.isOwner && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#1C191D] text-[#D8B27A]">
                    <Crown className="w-3 h-3" /> Proprietária
                  </span>
                )}
                {!p.active && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                    Inativo
                  </span>
                )}
              </div>
              <p className="text-xs text-[#1C191D]/70 mt-0.5">
                Comissão padrão:{' '}
                <strong>
                  {p.defaultCommissionRate > 0 ? `${p.defaultCommissionRate}%` : 'Sem repasse (100% salão)'}
                </strong>{' '}
                · Identificador: <code>{p.slug}</code>
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void toggleActive(p)}
                className="min-h-[36px] px-3 rounded-lg bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold"
              >
                {p.active ? 'Desativar' : 'Ativar'}
              </button>
              <button
                type="button"
                onClick={() => startEdit(p)}
                className="min-h-[36px] px-3 rounded-lg bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold inline-flex items-center gap-1"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar
              </button>
              {!p.isOwner && (
                confirmDeleteId === p.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        void onDeleteProfessional(p.id);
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
                    onClick={() => setConfirmDeleteId(p.id)}
                    className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#1C191D]/50 hover:text-red-600"
                    aria-label="Excluir profissional"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
