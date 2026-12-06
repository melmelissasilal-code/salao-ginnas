import { useMemo, useState } from 'react';
import { Pencil, Plus, Scissors, Trash2 } from 'lucide-react';
import { formatBRL, safeNumber } from '../../caixa/domain/pricing';
import {
  SERVICE_CATEGORY_LABELS,
  type SalonServiceItem,
  type ServiceCategory,
} from '../../caixa/domain/types';
import type { SaveServiceInput } from '../../caixa/services/storageService';
import type { ToastKind } from '../../caixa/components/Toast';

interface ServicesCatalogTabProps {
  services: SalonServiceItem[];
  onSaveService: (input: SaveServiceInput, existingId?: string) => Promise<SalonServiceItem>;
  onDeleteService: (id: string) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

export function ServicesCatalogTab({
  services,
  onSaveService,
  onDeleteService,
  onNotify,
}: ServicesCatalogTabProps) {
  const [catFilter, setCatFilter] = useState<'todas' | ServiceCategory>('todas');
  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const [name, setName] = useState<string>('');
  const [category, setCategory] = useState<ServiceCategory>('cabelo');
  const [basePrice, setBasePrice] = useState<string>('0');
  const [durationMinutes, setDurationMinutes] = useState<string>('45');
  const [isQuick, setIsQuick] = useState<boolean>(false);
  const [allowBabylissAddon, setAllowBabylissAddon] = useState<boolean>(false);
  const [popular, setPopular] = useState<boolean>(false);
  const [showOnSite, setShowOnSite] = useState<boolean>(true);
  const [active, setActive] = useState<boolean>(true);

  const filtered = useMemo(() => {
    if (catFilter === 'todas') return services;
    return services.filter((s) => s.category === catFilter);
  }, [services, catFilter]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory('cabelo');
    setBasePrice('0');
    setDurationMinutes('45');
    setIsQuick(false);
    setAllowBabylissAddon(false);
    setPopular(false);
    setShowOnSite(true);
    setActive(true);
    setShowForm(false);
  };

  const startEdit = (s: SalonServiceItem) => {
    setEditingId(s.id);
    setName(s.name);
    setCategory(s.category);
    setBasePrice(String(s.basePrice));
    setDurationMinutes(String(s.durationMinutes));
    setIsQuick(s.isQuick);
    setAllowBabylissAddon(s.allowBabylissAddon);
    setPopular(s.popular);
    setShowOnSite(s.showOnSite);
    setActive(s.active);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('error', 'Informe o nome do serviço.');
      return;
    }
    setSaving(true);
    try {
      const existing = editingId ? services.find((s) => s.id === editingId) : undefined;
      await onSaveService(
        {
          name: name.trim(),
          category,
          basePrice: Math.max(0, safeNumber(basePrice, 0)),
          durationMinutes: Math.max(5, Math.floor(safeNumber(durationMinutes, 45))),
          isQuick,
          allowBabylissAddon,
          popular,
          showOnSite,
          active,
          sortOrder: existing ? existing.sortOrder : services.length + 1,
        },
        editingId ?? undefined
      );
      onNotify('success', editingId ? 'Serviço atualizado!' : 'Serviço adicionado ao catálogo!');
      resetForm();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar serviço.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (s: SalonServiceItem) => {
    try {
      await onSaveService({ ...s, active: !s.active }, s.id);
      onNotify('info', !s.active ? `${s.name} ativado.` : `${s.name} ocultado do /caixa.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao atualizar serviço.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#1C191D] flex items-center gap-2">
              <Scissors className="w-4 h-4 text-[#D48394]" />
              Catálogo de Serviços ({services.length})
            </h2>
            <p className="text-xs text-[#1C191D]/65">
              Serviços marcados como <strong>Atalho rápido</strong> aparecem em botões grandes no /caixa.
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
            Novo Serviço
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCatFilter('todas')}
            className={`min-h-[36px] px-3 rounded-xl text-xs font-bold border ${
              catFilter === 'todas'
                ? 'bg-[#1C191D] text-white border-[#1C191D]'
                : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
            }`}
          >
            Todas
          </button>
          {(Object.entries(SERVICE_CATEGORY_LABELS) as Array<[ServiceCategory, string]>).map(
            ([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCatFilter(key)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-bold border ${
                  catFilter === key
                    ? 'bg-[#1C191D] text-white border-[#1C191D]'
                    : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                }`}
              >
                {label}
              </button>
            )
          )}
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="bg-white rounded-2xl p-4 border-2 border-[#D48394] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#1C191D]">
              {editingId ? 'Editar Serviço' : 'Novo Serviço'}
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
                placeholder="Ex.: Escova Progressiva"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ServiceCategory)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-semibold"
              >
                {Object.entries(SERVICE_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Preço base R$ (0 = valor livre)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                Duração média (min)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="5"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-semibold">
            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF6F4] cursor-pointer">
              <input
                type="checkbox"
                checked={isQuick}
                onChange={(e) => setIsQuick(e.target.checked)}
                className="w-4 h-4 accent-[#1C191D]"
              />
              Atalho rápido em destaque no /caixa
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF6F4] cursor-pointer">
              <input
                type="checkbox"
                checked={allowBabylissAddon}
                onChange={(e) => setAllowBabylissAddon(e.target.checked)}
                className="w-4 h-4 accent-[#1C191D]"
              />
              Permite adicional Babyliss/Prancha
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF6F4] cursor-pointer">
              <input
                type="checkbox"
                checked={popular}
                onChange={(e) => setPopular(e.target.checked)}
                className="w-4 h-4 accent-[#1C191D]"
              />
              Marcar como Mais Popular
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF6F4] cursor-pointer">
              <input
                type="checkbox"
                checked={showOnSite}
                onChange={(e) => setShowOnSite(e.target.checked)}
                className="w-4 h-4 accent-[#1C191D]"
              />
              Visível no catálogo público
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm disabled:opacity-60"
          >
            {saving ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Cadastrar Serviço'}
          </button>
        </form>
      )}

      <div className="space-y-2">
        {filtered.map((s) => (
          <div
            key={s.id}
            className={`bg-white rounded-2xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              s.active ? 'border-[#1C191D]/10' : 'border-[#1C191D]/10 opacity-60'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <strong className="text-sm text-[#1C191D]">{s.name}</strong>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FAF6F4] text-[#1C191D]/75">
                  {SERVICE_CATEGORY_LABELS[s.category]}
                </span>
                {s.isQuick && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#D8B27A]/25 text-[#1C191D]">
                    Atalho /caixa
                  </span>
                )}
              </div>
              <p className="text-xs text-[#1C191D]/70 mt-0.5">
                {s.basePrice > 0 ? formatBRL(s.basePrice) : 'Valor livre'} · {s.durationMinutes} min
                {!s.active ? ' · Inativo' : ''}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void toggleActive(s)}
                className="min-h-[36px] px-3 rounded-lg bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold"
              >
                {s.active ? 'Desativar' : 'Ativar'}
              </button>
              <button
                type="button"
                onClick={() => startEdit(s)}
                className="min-h-[36px] px-3 rounded-lg bg-[#FAF6F4] border border-[#1C191D]/15 text-xs font-bold inline-flex items-center gap-1"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar
              </button>
              {confirmDeleteId === s.id ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      void onDeleteService(s.id);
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
                  onClick={() => setConfirmDeleteId(s.id)}
                  className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#1C191D]/50 hover:text-red-600"
                  aria-label="Excluir serviço"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
