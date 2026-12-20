import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardList,
  Cloud,
  Gift,
  HardDrive,
  Lock,
  MessageSquarePlus,
  Package,
  RefreshCw,
  Scissors,
  Smartphone,
} from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { ExpensesChristmasTab } from './components/ExpensesChristmasTab';
import { InstallCaixaModal } from './components/InstallCaixaModal';
import { MaryServicesTab } from './components/MaryServicesTab';
import { OwnerDashboardTab } from './components/OwnerDashboardTab';
import { ProductsTab } from './components/ProductsTab';
import { ServiceTab } from './components/ServiceTab';
import { ToastContainer, type ToastKind, type ToastMessage } from './components/Toast';
import { WhatsAppImportTab } from './components/WhatsAppImportTab';
import {
  DEFAULT_PROFESSIONALS,
  DEFAULT_SALON_PROFILE,
  DEFAULT_SERVICES,
} from './domain/defaults';
import type {
  Client,
  ClientPackage,
  Product,
  RaffleCoupon,
  SalonProfessional,
  SalonProfile,
  SalonServiceItem,
  Transaction,
} from './domain/types';
import {
  storageService,
  type NewCouponInput,
  type NewProductInput,
  type NewTransactionInput,
} from './services/storageService';

type ActiveTab = 'servico' | 'produtos' | 'saidas' | 'grupo' | 'mary' | 'gina';

export function CaixaApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('servico');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [coupons, setCoupons] = useState<RaffleCoupon[]>([]);
  const [salon, setSalon] = useState<SalonProfile>(DEFAULT_SALON_PROFILE);
  const [professionals, setProfessionals] = useState<SalonProfessional[]>(DEFAULT_PROFESSIONALS);
  const [services, setServices] = useState<SalonServiceItem[]>(DEFAULT_SERVICES);
  const [clients, setClients] = useState<Client[]>([]);
  const [packages, setPackages] = useState<ClientPackage[]>([]);
  const [offlineFallback, setOfflineFallback] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(false);

  const {
    isStandalone,
    isIOS,
    isAndroid,
    isInAppBrowser,
    canPromptNatively,
    promptInstall,
  } = usePwaInstall('ginnas_caixa_pwa_dismissed');

  const notify = useCallback((kind: ToastKind, text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, kind, text }]);
  }, []);

  const handleInstallApp = async () => {
    if (canPromptNatively) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        notify('success', 'App Serviços Ginnas instalado na tela inicial!');
        return;
      }
      if (outcome === 'dismissed') {
        return;
      }
    }
    setShowInstallModal(true);
  };

  const handleModalNativeInstall = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      setShowInstallModal(false);
      notify('success', 'App Serviços Ginnas instalado na tela inicial!');
    }
  };

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const snapshot = await storageService.loadAll();
      setTransactions(snapshot.transactions);
      setProducts(snapshot.products);
      setCoupons(snapshot.cupons);
      setSalon(snapshot.salon);
      setProfessionals(snapshot.professionals);
      setServices(snapshot.services);
      setClients(snapshot.clients);
      setPackages(snapshot.packages);
      setOfflineFallback(snapshot.offlineFallback);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Falha ao carregar dados.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void refreshData();
    const unsubscribe = storageService.subscribeToChanges(() => {
      void refreshData();
    });
    return unsubscribe;
  }, [refreshData]);

  const syncClientSilently = useCallback(
    (clientName: string | undefined, visitDate: string) => {
      if (!clientName || clientName.trim().length < 2) return;
      void storageService
        .ensureClientFromService(clientName, visitDate, clients)
        .then((savedClient) => {
          if (!savedClient) return;
          setClients((prev) => {
            const exists = prev.some((c) => c.id === savedClient.id);
            const next = exists
              ? prev.map((c) => (c.id === savedClient.id ? savedClient : c))
              : [...prev, savedClient];
            return next.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
          });
        })
        .catch(() => undefined);
    },
    [clients]
  );

  const handleSaveTransaction = async (input: NewTransactionInput) => {
    const saved = await storageService.addTransaction(input);
    setTransactions((prev) => [saved, ...prev]);
    setOfflineFallback(storageService.offlineFallback);
    if (saved.type === 'entrada_servico' || saved.type === 'entrada_produto') {
      syncClientSilently(saved.clientName, saved.date);
    }
    return saved;
  };

  const handleConsumePackageSession = async (pkg: ClientPackage) => {
    const updated = await storageService.consumePackageSession(pkg.id);
    setPackages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleImportBatch = async (inputs: NewTransactionInput[]) => {
    const saved = await storageService.addTransactionsBatch(inputs);
    setTransactions((prev) => [...saved, ...prev]);
  };

  const handleDeleteTransaction = async (id: string) => {
    await storageService.deleteTransaction(id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    notify('info', 'Lançamento removido.');
  };

  const handleUpdateTransaction = async (
    id: string,
    patch: Parameters<typeof storageService.updateTransaction>[1]
  ) => {
    const updated = await storageService.updateTransaction(id, patch);
    setTransactions((prev) => prev.map((t) => (t.id === id ? updated : t)));
    return updated;
  };

  const handleSaveProduct = async (input: NewProductInput, existingId?: string) => {
    const saved = await storageService.saveProduct(input, existingId);
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return [...prev, saved].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    });
    return saved;
  };

  const handleDeleteProduct = async (id: string) => {
    await storageService.deleteProduct(id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
    notify('info', 'Produto removido.');
  };

  const handleAdjustStock = async (id: string, delta: number) => {
    const updated = await storageService.adjustProductStock(id, delta);
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    notify('success', `Estoque atualizado: ${updated.name} (${updated.stock} un.)`);
    return updated;
  };

  const handleRecordProductSale = async (
    params: Parameters<typeof storageService.recordProductSale>[0]
  ) => {
    const { transaction, updatedProduct } = await storageService.recordProductSale(params);
    setTransactions((prev) => [transaction, ...prev]);
    setProducts((prev) => prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p)));
    syncClientSilently(transaction.clientName, transaction.date);
  };

  const handleAddCoupon = async (input: NewCouponInput) => {
    const saved = await storageService.addCoupon(input);
    setCoupons((prev) => [saved, ...prev]);
    return saved;
  };

  const handleDeleteCoupon = async (id: string) => {
    await storageService.deleteCoupon(id);
    setCoupons((prev) => prev.filter((c) => c.id !== id));
    notify('info', 'Cupom removido.');
  };

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof Scissors;
  }> = [
    { id: 'servico', label: 'Serviço', icon: Scissors },
    { id: 'produtos', label: 'Produtos', icon: Package },
    { id: 'saidas', label: 'Saídas', icon: Gift },
    { id: 'grupo', label: 'Do Grupo', icon: MessageSquarePlus },
    { id: 'mary', label: 'Mary', icon: ClipboardList },
    { id: 'gina', label: 'Gina', icon: Lock },
  ];

  return (
    <div className="min-h-screen bg-[#FAF6F4] text-[#1C191D] pb-24">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Cabeçalho compacto */}
      <header className="sticky top-0 z-30 bg-[#1C191D] text-white border-b border-[#D8B27A]/30">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-base font-extrabold tracking-tight truncate">
              Serviços · <span className="text-[#D8B27A]">Salão Ginnas</span>
            </h1>
            <p className="text-[11px] text-white/65">Registro rápido de atendimentos</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isStandalone && (
              <button
                type="button"
                onClick={() => void handleInstallApp()}
                className="min-h-[36px] px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-[#D8B27A]/40 text-xs font-bold text-white inline-flex items-center gap-1.5"
                aria-label="Instalar aplicativo Serviços Ginnas"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#D8B27A]" />
                <span>Instalar</span>
              </button>
            )}

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                storageService.mode === 'supabase' && !offlineFallback
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                  : storageService.mode === 'supabase' && offlineFallback
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                    : 'bg-white/10 text-[#D8B27A] border-[#D8B27A]/30'
              }`}
            >
              {storageService.mode === 'supabase' && !offlineFallback ? (
                <>
                  <Cloud className="w-3.5 h-3.5" />
                  Nuvem
                </>
              ) : storageService.mode === 'supabase' && offlineFallback ? (
                <>
                  <HardDrive className="w-3.5 h-3.5" />
                  Cache Offline
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5" />
                  Modo Local
                </>
              )}
            </span>

            <button
              type="button"
              onClick={() => {
                void refreshData();
                if ('serviceWorker' in navigator) {
                  void navigator.serviceWorker
                    .getRegistration()
                    .then((reg) => reg?.update())
                    .catch(() => undefined);
                }
              }}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 flex items-center justify-center hover:bg-white/20"
              aria-label="Atualizar dados"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="max-w-2xl mx-auto px-3 sm:px-4 py-4">
        {offlineFallback && (
          <div className="mb-3 bg-amber-50 border border-amber-300 rounded-2xl p-3 text-xs text-amber-900 flex items-start gap-2">
            <HardDrive className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <strong>Supabase indisponível no momento:</strong> você está vendo o último cache
              local salvo neste aparelho e novos lançamentos ficam guardados aqui sem perder nada.
            </div>
          </div>
        )}
        {loading ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm font-semibold text-[#1C191D]/70 border border-[#1C191D]/10">
            Carregando registros...
          </div>
        ) : (
          <>
            {activeTab === 'servico' && (
              <ServiceTab
                transactions={transactions}
                professionals={professionals}
                services={services}
                clients={clients}
                packages={packages}
                onSaveTransaction={handleSaveTransaction}
                onConsumePackageSession={handleConsumePackageSession}
                onDeleteTransaction={handleDeleteTransaction}
                onNotify={notify}
              />
            )}
            {activeTab === 'produtos' && (
              <ProductsTab
                products={products}
                professionals={professionals}
                onSaveProduct={handleSaveProduct}
                onDeleteProduct={handleDeleteProduct}
                onAdjustStock={handleAdjustStock}
                onRecordSale={handleRecordProductSale}
                onNotify={notify}
              />
            )}
            {activeTab === 'saidas' && (
              <ExpensesChristmasTab
                transactions={transactions}
                coupons={coupons}
                onSaveTransaction={handleSaveTransaction}
                onDeleteTransaction={handleDeleteTransaction}
                onAddCoupon={handleAddCoupon}
                onDeleteCoupon={handleDeleteCoupon}
                onNotify={notify}
              />
            )}
            {activeTab === 'grupo' && (
              <WhatsAppImportTab
                professionals={professionals}
                onImportBatch={handleImportBatch}
                onNotify={notify}
              />
            )}
            {activeTab === 'mary' && (
              <MaryServicesTab
                transactions={transactions}
                professionals={professionals}
              />
            )}
            {activeTab === 'gina' && (
              <OwnerDashboardTab
                transactions={transactions}
                products={products}
                coupons={coupons}
                professionals={professionals}
                salon={salon}
                showGestaoLink={true}
                onSaveTransaction={handleSaveTransaction}
                onUpdateTransaction={handleUpdateTransaction}
                onDeleteTransaction={handleDeleteTransaction}
                onNotify={notify}
              />
            )}
          </>
        )}
      </main>

      {/* Navegação inferior mobile-first */}
      <nav
        aria-label="Navegação do caixa"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#1C191D]/15 shadow-[0_-4px_20px_rgba(28,25,29,0.08)] safe-pb"
      >
        <div className="max-w-2xl mx-auto px-1 pt-1.5 grid grid-cols-6 gap-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-0.5 px-0.5 transition-all ${
                  active
                    ? 'bg-[#1C191D] text-white'
                    : 'text-[#1C191D]/65 hover:bg-[#FAF6F4]'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${
                    active ? 'text-[#D8B27A]' : 'text-[#1C191D]/70'
                  }`}
                />
                <span className="text-[10px] sm:text-[11px] font-bold leading-none truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
      <InstallCaixaModal
        open={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        canPromptNatively={canPromptNatively}
        isIOS={isIOS}
        isAndroid={isAndroid}
        isInAppBrowser={isInAppBrowser}
        onNativeInstall={() => void handleModalNativeInstall()}
      />
    </div>
  );
}
