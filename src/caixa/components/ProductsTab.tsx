import { useMemo, useState } from 'react';
import { AlertTriangle, Minus, Package, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { DEFAULT_PROFESSIONALS } from '../domain/defaults';
import {
  calculateProductSale,
  formatBRL,
  getLocalDateISO,
  safeNumber,
} from '../domain/pricing';
import {
  PAYMENT_LABELS,
  type PaymentMethod,
  type Product,
  type Professional,
  type SalonProfessional,
} from '../domain/types';
import type { NewProductInput } from '../services/storageService';
import type { ToastKind } from './Toast';

interface ProductsTabProps {
  products: Product[];
  professionals?: SalonProfessional[];
  onSaveProduct: (input: NewProductInput, existingId?: string) => Promise<Product>;
  onDeleteProduct: (id: string) => Promise<void>;
  onAdjustStock: (id: string, delta: number) => Promise<Product>;
  onRecordSale: (params: {
    product: Product;
    quantity: number;
    paymentMethod: PaymentMethod;
    professional: Professional;
    clientName?: string;
    date?: string;
  }) => Promise<void>;
  onNotify: (kind: ToastKind, text: string) => void;
}

export function ProductsTab({
  products,
  professionals = DEFAULT_PROFESSIONALS,
  onSaveProduct,
  onDeleteProduct,
  onAdjustStock,
  onRecordSale,
  onNotify,
}: ProductsTabProps) {
  const activeProfessionals = useMemo(() => {
    const active = professionals.filter((p) => p.active);
    return active.length > 0 ? active : DEFAULT_PROFESSIONALS;
  }, [professionals]);
  const [subTab, setSubTab] = useState<'venda' | 'cadastro'>('venda');

  // Estado da venda rápida
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [saleQty, setSaleQty] = useState<number>(1);
  const [salePayment, setSalePayment] = useState<PaymentMethod>('pix');
  const [saleSeller, setSaleSeller] = useState<Professional>('gina');
  const [saleClient, setSaleClient] = useState<string>('');
  const [selling, setSelling] = useState<boolean>(false);

  // Estado do cadastro/edição
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState<string>('');
  const [category, setCategory] = useState<string>('Cabelos Mega Hair');
  const [costPrice, setCostPrice] = useState<string>('');
  const [salePrice, setSalePrice] = useState<string>('');
  const [stock, setStock] = useState<string>('1');
  const [minStock, setMinStock] = useState<string>('2');
  const [savingProduct, setSavingProduct] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeProducts = products.filter((p) => p.active);
  const selectedProduct = activeProducts.find((p) => p.id === selectedProductId) ?? null;

  const salePreview = selectedProduct
    ? calculateProductSale(selectedProduct, saleQty)
    : null;

  const handleSelectProductForSale = (product: Product) => {
    if (product.stock <= 0) {
      onNotify('error', `${product.name} está sem estoque.`);
      return;
    }
    setSelectedProductId(product.id);
    setSaleQty(1);
  };

  const handleConfirmSale = async () => {
    if (!selectedProduct) {
      onNotify('error', 'Toque em um produto para vender.');
      return;
    }
    setSelling(true);
    try {
      await onRecordSale({
        product: selectedProduct,
        quantity: saleQty,
        paymentMethod: salePayment,
        professional: saleSeller,
        clientName: saleClient.trim() || undefined,
        date: getLocalDateISO(),
      });
      onNotify(
        'success',
        `Venda registrada! ${saleQty}x ${selectedProduct.name} (${formatBRL(salePreview?.total ?? 0)})`
      );
      setSelectedProductId('');
      setSaleQty(1);
      setSaleClient('');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao registrar venda.');
    } finally {
      setSelling(false);
    }
  };

  const clearProductForm = () => {
    setEditingId(null);
    setName('');
    setCategory('Cabelos Mega Hair');
    setCostPrice('');
    setSalePrice('');
    setStock('1');
    setMinStock('2');
  };

  const handleEditProduct = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setCategory(p.category);
    setCostPrice(String(p.costPrice));
    setSalePrice(String(p.salePrice));
    setStock(String(p.stock));
    setMinStock(String(p.minStock));
    setSubTab('cadastro');
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('error', 'Informe o nome do produto.');
      return;
    }
    const cost = Math.max(0, safeNumber(costPrice, 0));
    const sale = Math.max(0, safeNumber(salePrice, 0));
    if (sale <= 0) {
      onNotify('error', 'Informe o preço de venda.');
      return;
    }

    setSavingProduct(true);
    try {
      await onSaveProduct(
        {
          name: name.trim(),
          category: category.trim() || 'Geral',
          costPrice: cost,
          salePrice: sale,
          stock: Math.max(0, Math.floor(safeNumber(stock, 0))),
          minStock: Math.max(0, Math.floor(safeNumber(minStock, 2))),
        },
        editingId ?? undefined
      );
      onNotify('success', editingId ? 'Produto atualizado!' : 'Produto cadastrado!');
      clearProductForm();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar produto.');
    } finally {
      setSavingProduct(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navegação */}
      <div className="grid grid-cols-2 gap-2 bg-white p-1.5 rounded-2xl border border-[#1C191D]/10">
        <button
          type="button"
          onClick={() => setSubTab('venda')}
          className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
            subTab === 'venda' ? 'bg-[#1C191D] text-white' : 'text-[#1C191D]/70'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          Venda Rápida
        </button>
        <button
          type="button"
          onClick={() => setSubTab('cadastro')}
          className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
            subTab === 'cadastro' ? 'bg-[#1C191D] text-white' : 'text-[#1C191D]/70'
          }`}
        >
          <Package className="w-4 h-4" />
          Estoque ({activeProducts.length})
        </button>
      </div>

      {subTab === 'venda' ? (
        <div className="space-y-4">
          {/* Painel de Venda quando um produto foi tocado */}
          {selectedProduct && salePreview && (
            <section className="bg-white rounded-2xl p-4 shadow-sm border-2 border-[#D48394] space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase text-[#D48394]">
                    Finalizar Venda (2º toque)
                  </span>
                  <h3 className="text-base font-extrabold text-[#1C191D]">
                    {selectedProduct.name}
                  </h3>
                  <p className="text-xs text-[#1C191D]/70">
                    Unitário: {formatBRL(selectedProduct.salePrice)} · Disponível: {selectedProduct.stock} un.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProductId('')}
                  className="min-h-[36px] px-3 rounded-lg bg-[#FAF6F4] text-xs font-bold"
                >
                  Trocar
                </button>
              </div>

              {/* Quantidade */}
              <div className="flex items-center justify-between bg-[#FAF6F4] rounded-xl p-2.5">
                <span className="text-sm font-semibold">Quantidade</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSaleQty((q) => Math.max(1, q - 1))}
                    className="w-11 h-11 rounded-xl bg-white border border-[#1C191D]/15 flex items-center justify-center"
                    aria-label="Diminuir quantidade"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center text-base font-extrabold">{saleQty}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSaleQty((q) => Math.min(selectedProduct.stock, q + 1))
                    }
                    className="w-11 h-11 rounded-xl bg-white border border-[#1C191D]/15 flex items-center justify-center"
                    aria-label="Aumentar quantidade"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quem vendeu */}
              <div>
                <span className="text-xs font-semibold text-[#1C191D]/70 block mb-1.5">
                  Quem vendeu?
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {activeProfessionals.map((prof) => (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => setSaleSeller(prof.slug)}
                      className={`min-h-[44px] rounded-xl text-xs font-bold border ${
                        saleSeller === prof.slug
                          ? 'bg-[#1C191D] text-white border-[#1C191D]'
                          : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                      }`}
                    >
                      {prof.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Forma de pagamento */}
              <div className="grid grid-cols-3 gap-2">
                {(['pix', 'dinheiro', 'cartao'] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSalePayment(m)}
                    className={`min-h-[44px] rounded-xl text-xs font-bold border ${
                      salePayment === m
                        ? 'bg-[#D8B27A] text-[#1C191D] border-[#D8B27A]'
                        : 'bg-[#FAF6F4] text-[#1C191D] border-[#1C191D]/15'
                    }`}
                  >
                    {PAYMENT_LABELS[m]}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={saleClient}
                onChange={(e) => setSaleClient(e.target.value)}
                placeholder="Nome da cliente (opcional)"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
              />

              <div className="flex items-center justify-between text-xs px-1">
                <span className="text-[#1C191D]/70">
                  Lucro real nesta venda:{' '}
                  <strong className="text-emerald-700">{formatBRL(salePreview.profit)}</strong>
                </span>
                <span className="text-base font-extrabold text-[#1C191D]">
                  Total: {formatBRL(salePreview.total)}
                </span>
              </div>

              <button
                type="button"
                disabled={selling}
                onClick={() => void handleConfirmSale()}
                className="w-full min-h-[50px] rounded-xl bg-[#1C191D] text-white font-bold text-base disabled:opacity-60"
              >
                {selling ? 'Registrando...' : 'Confirmar Venda e Baixar Estoque'}
              </button>
            </section>
          )}

          {/* Lista para tocar e vender */}
          <section className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1C191D]">
                Toque no produto para vender
              </h3>
              <button
                type="button"
                onClick={() => setSubTab('cadastro')}
                className="text-xs font-bold text-[#D48394] min-h-[36px] px-2"
              >
                + Novo produto
              </button>
            </div>

            {activeProducts.length === 0 ? (
              <div className="text-center py-6 space-y-2">
                <p className="text-sm text-[#1C191D]/60">
                  Nenhum produto cadastrado ainda (ex.: Cabelo Mega Hair, Shampoo, Óleo).
                </p>
                <button
                  type="button"
                  onClick={() => setSubTab('cadastro')}
                  className="min-h-[44px] px-4 rounded-xl bg-[#D48394] text-white text-sm font-bold"
                >
                  Cadastrar Primeiro Produto
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeProducts.map((p) => {
                  const isLow = p.stock <= p.minStock;
                  const isOut = p.stock <= 0;
                  const isSelected = p.id === selectedProductId;

                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectProductForSale(p)}
                      className={`text-left p-3.5 rounded-xl border transition-all min-h-[68px] flex flex-col justify-between gap-1 ${
                        isSelected
                          ? 'bg-[#D48394]/15 border-[#D48394]'
                          : isOut
                            ? 'bg-gray-100 border-gray-200 opacity-60'
                            : 'bg-[#FAF6F4] border-[#1C191D]/15 hover:border-[#D48394]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 w-full">
                        <span className="font-bold text-sm text-[#1C191D] leading-snug">
                          {p.name}
                        </span>
                        <span className="font-extrabold text-sm text-[#1C191D] shrink-0">
                          {formatBRL(p.salePrice)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 w-full text-xs">
                        <span className="text-[#1C191D]/60">{p.category}</span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full ${
                            isOut
                              ? 'bg-red-100 text-red-700'
                              : isLow
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-white text-[#1C191D]/70'
                          }`}
                        >
                          {isLow && <AlertTriangle className="w-3 h-3" />}
                          {isOut ? 'Sem estoque' : `Estoque: ${p.stock}`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Formulário de Cadastro / Edição */}
          <form
            onSubmit={(e) => void handleSaveProductForm(e)}
            className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1C191D]">
                {editingId ? 'Editar Produto' : 'Cadastrar Produto no Salão'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={clearProductForm}
                  className="text-xs font-semibold text-[#D48394] min-h-[36px] px-2"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                  Nome do produto
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Cabelo Humano 60cm"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                  Categoria
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Ex.: Cabelos Mega Hair, Shampoos..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                  Preço de Custo (R$)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="0,00"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                  Preço de Venda (R$)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  placeholder="0,00"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                  Qtd. em Estoque
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#1C191D]/70 block mb-1">
                  Estoque Mínimo (alerta)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/20 text-sm font-semibold"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProduct}
              className="w-full min-h-[48px] rounded-xl bg-[#1C191D] text-white font-bold text-sm disabled:opacity-60"
            >
              {savingProduct
                ? 'Salvando...'
                : editingId
                  ? 'Atualizar Produto'
                  : 'Salvar Produto'}
            </button>
          </form>

          {/* Lista de Estoque */}
          <section className="bg-white rounded-2xl p-4 shadow-sm border border-[#1C191D]/10 space-y-2.5">
            <h3 className="text-sm font-bold text-[#1C191D]">Produtos Cadastrados</h3>
            {activeProducts.length === 0 ? (
              <p className="text-sm text-[#1C191D]/60">Nenhum produto cadastrado.</p>
            ) : (
              activeProducts.map((p) => {
                const isLow = p.stock <= p.minStock;
                return (
                  <div
                    key={p.id}
                    className="p-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[#1C191D]">{p.name}</span>
                        {isLow && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            Estoque baixo
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#1C191D]/70">
                        {p.category} · Custo {formatBRL(p.costPrice)} · Venda{' '}
                        <strong>{formatBRL(p.salePrice)}</strong> · Estoque: <strong>{p.stock}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onAdjustStock(p.id, 1)}
                        className="min-h-[40px] px-3 rounded-lg bg-white border border-[#1C191D]/15 text-xs font-bold"
                      >
                        +1 un.
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditProduct(p)}
                        className="min-h-[40px] px-3 rounded-lg bg-white border border-[#1C191D]/15 text-xs font-bold"
                      >
                        Editar
                      </button>
                      {confirmDeleteId === p.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteProduct(p.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[40px] px-3 rounded-lg bg-red-600 text-white text-xs font-bold"
                        >
                          Confirmar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#1C191D]/50 hover:text-red-600"
                          aria-label="Excluir produto"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}
    </div>
  );
}
