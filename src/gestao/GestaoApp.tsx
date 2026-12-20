import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Cloud,
  HardDrive,
  LogOut,
  RefreshCw,
  Scissors,
  Settings,
  Smartphone,
  Users,
  UsersRound,
} from 'lucide-react';
import { InstallCaixaModal } from '../caixa/components/InstallCaixaModal';
import { OwnerDashboardTab } from '../caixa/components/OwnerDashboardTab';
import { ToastContainer, type ToastKind, type ToastMessage } from '../caixa/components/Toast';
import {
  DEFAULT_PROFESSIONALS,
  DEFAULT_SALON_PROFILE,
  DEFAULT_SERVICES,
} from '../caixa/domain/defaults';
import { formatBRL, getLocalDateISO } from '../caixa/domain/pricing';
import type {
  AuthUserProfile,
  Bill,
  CashClosing,
  Client,
  ClientPackage,
  PaymentMethod,
  Product,
  RaffleCoupon,
  SalonProfessional,
  SalonProfile,
  SalonServiceItem,
  Transaction,
} from '../caixa/domain/types';
import {
  storageService,
  type NewCashClosingInput,
  type NewTransactionInput,
  type SaveBillInput,
  type SaveClientInput,
  type SavePackageInput,
  type SaveProfessionalInput,
  type SaveServiceInput,
} from '../caixa/services/storageService';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { AuthGate } from './components/AuthGate';
import { BillsTab } from './components/BillsTab';
import { CashClosingTab } from './components/CashClosingTab';
import { ClientsTab } from './components/ClientsTab';
import { DreRepasseTab } from './components/DreRepasseTab';
import { MarketingRetentionTab } from './components/MarketingRetentionTab';
import { PackagesTab } from './components/PackagesTab';
import { ProfessionalsTab } from './components/ProfessionalsTab';
import { SalonSettingsTab } from './components/SalonSettingsTab';
import { ServicesCatalogTab } from './components/ServicesCatalogTab';

type GestaoTab = 'financeiro' | 'clientes' | 'servicos' | 'equipe' | 'salao';
type FinanceSubTab = 'resumo' | 'dre' | 'contas' | 'fechamento';
type ClientsSubTab = 'fichas' | 'pacotes' | 'marketing';

export function GestaoApp() {
  return (
    <AuthGate>
      {({ user, onSignOut }) => <GestaoShell authUser={user} onSignOut={onSignOut} />}
    </AuthGate>
  );
}

interface GestaoShellProps {
  authUser: AuthUserProfile | null;
  onSignOut: () => Promise<void>;
}

function GestaoShell({ authUser, onSignOut }: GestaoShellProps) {
  const [activeTab, setActiveTab] = useState<GestaoTab>('financeiro');
  const [financeSubTab, setFinanceSubTab] = useState<FinanceSubTab>('resumo');
  const [clientsSubTab, setClientsSubTab] = useState<ClientsSubTab>('fichas');

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [coupons, setCoupons] = useState<RaffleCoupon[]>([]);
  const [salon, setSalon] = useState<SalonProfile>(DEFAULT_SALON_PROFILE);
  const [professionals, setProfessionals] = useState<SalonProfessional[]>(DEFAULT_PROFESSIONALS);
  const [services, setServices] = useState<SalonServiceItem[]>(DEFAULT_SERVICES);
  const [clients, setClients] = useState<Client[]>([]);
  const [packages, setPackages] = useState<ClientPackage[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [cashClosings, setCashClosings] = useState<CashClosing[]>([]);

  const [schemaPendingMigration, setSchemaPendingMigration] = useState<boolean>(false);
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
  } = usePwaInstall('ginnas_gestao_pwa_dismissed');

  const notify = useCallback((kind: ToastKind, text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, kind, text }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    if (authUser?.salonId) {
      storageService.setSalonId(authUser.salonId);
    }
  }, [authUser?.salonId]);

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
      setBills(snapshot.bills);
      setCashClosings(snapshot.cashClosings);
      setSchemaPendingMigration(snapshot.schemaPendingMigration);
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

  const pendingBillsCount = useMemo(
    () => bills.filter((b) => b.status === 'pendente').length,
    [bills]
  );

  const handleInstallApp = async () => {
    if (canPromptNatively) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        notify('success', 'App Gestão Ginnas instalado!');
        return;
      }
      if (outcome === 'dismissed') return;
    }
    setShowInstallModal(true);
  };

  const handleModalNativeInstall = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      setShowInstallModal(false);
      notify('success', 'App Gestão Ginnas instalado!');
    }
  };

  const handleSaveTransaction = async (input: NewTransactionInput) => {
    const saved = await storageService.addTransaction(input);
    setTransactions((prev) => [saved, ...prev]);
    return saved;
  };

  const handleUpdateTransaction = async (
    id: string,
    patch: Parameters<typeof storageService.updateTransaction>[1]
  ) => {
    const updated = await storageService.updateTransaction(id, patch);
    setTransactions((prev) => prev.map((t) => (t.id === id ? updated : t)));
    return updated;
  };

  const handleDeleteTransaction = async (id: string) => {
    await storageService.deleteTransaction(id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    notify('info', 'Lançamento excluído.');
  };

  const handleSaveClient = async (input: SaveClientInput, existingId?: string) => {
    const saved = await storageService.saveClient(input, existingId);
    setClients((prev) => {
      const exists = prev.some((c) => c.id === saved.id);
      const next = exists ? prev.map((c) => (c.id === saved.id ? saved : c)) : [...prev, saved];
      return next.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    });
    return saved;
  };

  const handleDeleteClient = async (id: string) => {
    await storageService.deleteClient(id);
    setClients((prev) => prev.filter((c) => c.id !== id));
    notify('info', 'Cliente removida.');
  };

  const handleSaveService = async (input: SaveServiceInput, existingId?: string) => {
    const saved = await storageService.saveServiceItem(input, existingId);
    setServices((prev) => {
      const exists = prev.some((s) => s.id === saved.id);
      const next = exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [...prev, saved];
      return next.sort((a, b) => a.sortOrder - b.sortOrder);
    });
    return saved;
  };

  const handleDeleteService = async (id: string) => {
    await storageService.deleteServiceItem(id);
    setServices((prev) => prev.filter((s) => s.id !== id));
    notify('info', 'Serviço removido.');
  };

  const handleSaveProfessional = async (input: SaveProfessionalInput, existingId?: string) => {
    const saved = await storageService.saveProfessional(input, existingId);
    setProfessionals((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      const next = exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [...prev, saved];
      return next.sort((a, b) => a.sortOrder - b.sortOrder);
    });
    return saved;
  };

  const handleDeleteProfessional = async (id: string) => {
    await storageService.deleteProfessional(id);
    setProfessionals((prev) => prev.filter((p) => p.id !== id));
    notify('info', 'Profissional removido.');
  };

  const handleSaveSalon = async (
    patch: Partial<Omit<SalonProfile, 'id' | 'createdAt' | 'updatedAt'>>
  ) => {
    const saved = await storageService.saveSalonProfile(patch);
    setSalon(saved);
    return saved;
  };

  const handleSavePackage = async (
    input: SavePackageInput,
    options: { recordIncome: boolean; paymentMethod: PaymentMethod }
  ) => {
    try {
      const saved = await storageService.savePackage(input);
      setPackages((prev) => [saved, ...prev]);

      if (options.recordIncome && saved.totalPaid > 0) {
        const tx = await storageService.addTransaction({
          date: getLocalDateISO(),
          type: 'entrada_servico',
          description: `Pacote: ${saved.name} (${saved.totalSessions}x)`,
          amount: saved.totalPaid,
          professional: 'gina',
          paymentMethod: options.paymentMethod,
          clientName: saved.clientName,
          clientId: saved.clientId,
          source: 'balcao',
        });
        setTransactions((prev) => [tx, ...prev]);
      }

      notify('success', `Pacote cadastrado para ${saved.clientName}!`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erro ao criar pacote.');
    }
  };

  const handleConsumePackageSession = async (pkg: ClientPackage) => {
    try {
      const updated = await storageService.consumePackageSession(pkg.id);
      setPackages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      notify(
        'success',
        `Sessão registrada (${updated.usedSessions}/${updated.totalSessions}) para ${updated.clientName}.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erro ao registrar sessão.');
    }
  };

  const handleTogglePackageActive = async (pkg: ClientPackage) => {
    try {
      const updated = await storageService.savePackage(
        {
          clientId: pkg.clientId,
          clientName: pkg.clientName,
          name: pkg.name,
          totalSessions: pkg.totalSessions,
          usedSessions: pkg.usedSessions,
          totalPaid: pkg.totalPaid,
          expiresAt: pkg.expiresAt,
          active: !pkg.active,
          notes: pkg.notes,
        },
        pkg.id
      );
      setPackages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erro ao atualizar pacote.');
    }
  };

  const handleDeletePackage = async (id: string) => {
    await storageService.deletePackage(id);
    setPackages((prev) => prev.filter((p) => p.id !== id));
    notify('info', 'Pacote removido.');
  };

  const handleSaveBill = async (input: SaveBillInput, existingId?: string) => {
    const saved = await storageService.saveBill(input, existingId);
    setBills((prev) => {
      const exists = prev.some((b) => b.id === saved.id);
      const next = exists ? prev.map((b) => (b.id === saved.id ? saved : b)) : [...prev, saved];
      return next.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    });
    return saved;
  };

  const handleMarkBillPaid = async (bill: Bill, paymentMethod: PaymentMethod) => {
    try {
      const { paidBill, transaction, nextBill } = await storageService.markBillAsPaid(
        bill,
        paymentMethod
      );
      setBills((prev) => {
        const updated = prev.map((b) => (b.id === paidBill.id ? paidBill : b));
        return (nextBill ? [...updated, nextBill] : updated).sort((a, b) =>
          a.dueDate.localeCompare(b.dueDate)
        );
      });
      setTransactions((prev) => [transaction, ...prev]);
      notify(
        'success',
        nextBill
          ? `Conta paga (${formatBRL(bill.amount)}) e próxima parcela mensal criada!`
          : `Conta paga e lançada no caixa: ${formatBRL(bill.amount)}`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erro ao pagar conta.');
    }
  };

  const handleDeleteBill = async (id: string) => {
    await storageService.deleteBill(id);
    setBills((prev) => prev.filter((b) => b.id !== id));
    notify('info', 'Conta removida.');
  };

  const handleSaveClosing = async (input: NewCashClosingInput) => {
    const saved = await storageService.saveCashClosing(input);
    setCashClosings((prev) => [saved, ...prev]);
    return saved;
  };

  const handleDeleteClosing = async (id: string) => {
    await storageService.deleteCashClosing(id);
    setCashClosings((prev) => prev.filter((c) => c.id !== id));
    notify('info', 'Fechamento removido.');
  };

  const navItems: Array<{ id: GestaoTab; label: string; icon: typeof BarChart3 }> = [
    { id: 'financeiro', label: 'Financeiro', icon: BarChart3 },
    { id: 'clientes', label: 'Clientes', icon: Users },
    { id: 'servicos', label: 'Serviços', icon: Scissors },
    { id: 'equipe', label: 'Equipe', icon: UsersRound },
    { id: 'salao', label: 'Salão', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#FAF6F4] text-[#1C191D] pb-24 lg:pb-8">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <header className="sticky top-0 z-30 bg-[#1C191D] text-white border-b border-[#D8B27A]/30">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-base font-extrabold tracking-tight truncate">
              Central de Gestão · <span className="text-[#D8B27A]">{salon.name}</span>
            </h1>
            <p className="text-[11px] text-white/65 truncate">
              ERP Financeiro, CRM &amp; Catálogo SaaS
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isStandalone && (
              <button
                type="button"
                onClick={() => void handleInstallApp()}
                className="min-h-[36px] px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-[#D8B27A]/40 text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#D8B27A]" />
                <span className="hidden sm:inline">Instalar</span>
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
              onClick={() => void refreshData()}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-white/10 flex items-center justify-center hover:bg-white/20"
              aria-label="Atualizar dados"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {storageService.mode === 'supabase' && (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-white/10 flex items-center justify-center hover:bg-red-500/30"
                aria-label="Sair"
                title="Sair"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-3 sm:px-4 py-4 grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-4">
        <aside className="hidden lg:block">
          <div className="bg-white rounded-2xl p-2 border border-[#1C191D]/10 sticky top-20 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3 rounded-xl text-sm font-bold flex items-center justify-between gap-2 transition-all ${
                    active
                      ? 'bg-[#1C191D] text-white'
                      : 'text-[#1C191D]/75 hover:bg-[#FAF6F4]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 ${active ? 'text-[#D8B27A]' : 'text-[#1C191D]/65'}`} />
                    {item.label}
                  </span>
                  {item.id === 'financeiro' && pendingBillsCount > 0 && (
                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-[#D48394] text-white">
                      {pendingBillsCount}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="pt-2 mt-2 border-t border-[#1C191D]/10 space-y-1 px-1">
              <a
                href="/caixa"
                className="block py-2 px-2.5 rounded-lg text-xs font-semibold text-[#1C191D]/70 hover:bg-[#FAF6F4]"
              >
                Abrir Balcão (/caixa) ↗
              </a>
              <a
                href="/"
                className="block py-2 px-2.5 rounded-lg text-xs font-semibold text-[#1C191D]/70 hover:bg-[#FAF6F4]"
              >
                Ver Site Público (/) ↗
              </a>
            </div>
          </div>
        </aside>

        <main className="space-y-4 min-w-0">
          {offlineFallback && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
              <HardDrive className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <div>
                <strong>Modo Cache Offline ativo:</strong> o Supabase não respondeu ou está em
                pausa. A Gestão continua funcionando com o último snapshot salvo neste dispositivo.
              </div>
            </div>
          )}

          {schemaPendingMigration && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>Migração do banco pendente:</strong> rode o{' '}
                <code>supabase_schema.sql</code> atualizado no SQL Editor do Supabase para
                sincronizar na nuvem as tabelas da Fase 1/2 (CRM, pacotes, contas a pagar e
                fechamento). Enquanto isso, seus dados ficam salvos localmente neste aparelho.
              </div>
            </div>
          )}

          {loading ? (
            <div className="bg-white rounded-2xl p-6 text-center text-sm font-semibold text-[#1C191D]/70 border border-[#1C191D]/10">
              Carregando central de gestão...
            </div>
          ) : (
            <>
              {activeTab === 'financeiro' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-white p-1.5 rounded-2xl border border-[#1C191D]/10">
                    {(
                      [
                        ['resumo', 'Resumo'],
                        ['dre', 'DRE & Repasses'],
                        [
                          'contas',
                          pendingBillsCount > 0 ? `Contas (${pendingBillsCount})` : 'Contas a Pagar',
                        ],
                        ['fechamento', 'Fechamento'],
                      ] as Array<[FinanceSubTab, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFinanceSubTab(id)}
                        className={`min-h-[42px] rounded-xl text-xs font-bold transition-all ${
                          financeSubTab === id
                            ? 'bg-[#1C191D] text-white'
                            : 'text-[#1C191D]/70 hover:bg-[#FAF6F4]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {financeSubTab === 'resumo' && (
                    <OwnerDashboardTab
                      transactions={transactions}
                      products={products}
                      coupons={coupons}
                      professionals={professionals}
                      salon={salon}
                      skipPinGate={true}
                      onSaveTransaction={handleSaveTransaction}
                      onUpdateTransaction={handleUpdateTransaction}
                      onDeleteTransaction={handleDeleteTransaction}
                      onNotify={notify}
                    />
                  )}
                  {financeSubTab === 'dre' && (
                    <DreRepasseTab
                      transactions={transactions}
                      professionals={professionals}
                      salon={salon}
                      onSaveTransaction={handleSaveTransaction}
                      onUpdateTransaction={handleUpdateTransaction}
                      onDeleteTransaction={handleDeleteTransaction}
                      onNotify={notify}
                    />
                  )}
                  {financeSubTab === 'contas' && (
                    <BillsTab
                      bills={bills}
                      onSaveBill={handleSaveBill}
                      onMarkBillPaid={handleMarkBillPaid}
                      onDeleteBill={handleDeleteBill}
                      onNotify={notify}
                    />
                  )}
                  {financeSubTab === 'fechamento' && (
                    <CashClosingTab
                      transactions={transactions}
                      cashClosings={cashClosings}
                      salon={salon}
                      closedBy={authUser?.displayName}
                      onSaveClosing={handleSaveClosing}
                      onDeleteClosing={handleDeleteClosing}
                      onNotify={notify}
                    />
                  )}
                </div>
              )}

              {activeTab === 'clientes' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-1.5 bg-white p-1.5 rounded-2xl border border-[#1C191D]/10">
                    {(
                      [
                        ['fichas', 'Fichas CRM'],
                        ['pacotes', `Pacotes (${packages.filter((p) => p.active).length})`],
                        ['marketing', 'Marketing & Google'],
                      ] as Array<[ClientsSubTab, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setClientsSubTab(id)}
                        className={`min-h-[42px] rounded-xl text-xs font-bold transition-all ${
                          clientsSubTab === id
                            ? 'bg-[#1C191D] text-white'
                            : 'text-[#1C191D]/70 hover:bg-[#FAF6F4]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {clientsSubTab === 'fichas' && (
                    <ClientsTab
                      clients={clients}
                      transactions={transactions}
                      coupons={coupons}
                      onSaveClient={handleSaveClient}
                      onDeleteClient={handleDeleteClient}
                      onNotify={notify}
                    />
                  )}
                  {clientsSubTab === 'pacotes' && (
                    <PackagesTab
                      packages={packages}
                      clients={clients}
                      onSavePackage={handleSavePackage}
                      onConsumeSession={handleConsumePackageSession}
                      onToggleActive={handleTogglePackageActive}
                      onDeletePackage={handleDeletePackage}
                      onNotify={notify}
                    />
                  )}
                  {clientsSubTab === 'marketing' && (
                    <MarketingRetentionTab
                      clients={clients}
                      transactions={transactions}
                      salon={salon}
                      onNotify={notify}
                    />
                  )}
                </div>
              )}

              {activeTab === 'servicos' && (
                <ServicesCatalogTab
                  services={services}
                  onSaveService={handleSaveService}
                  onDeleteService={handleDeleteService}
                  onNotify={notify}
                />
              )}
              {activeTab === 'equipe' && (
                <ProfessionalsTab
                  professionals={professionals}
                  onSaveProfessional={handleSaveProfessional}
                  onDeleteProfessional={handleDeleteProfessional}
                  onNotify={notify}
                />
              )}
              {activeTab === 'salao' && (
                <SalonSettingsTab
                  salon={salon}
                  authUser={authUser}
                  onSaveSalon={handleSaveSalon}
                  onSignOut={onSignOut}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      <nav
        aria-label="Navegação da gestão"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#1C191D]/15 shadow-[0_-4px_20px_rgba(28,25,29,0.08)] safe-pb"
      >
        <div className="max-w-2xl mx-auto px-1.5 pt-1.5 grid grid-cols-5 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-0.5 px-1 transition-all ${
                  active ? 'bg-[#1C191D] text-white' : 'text-[#1C191D]/65 hover:bg-[#FAF6F4]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-[#D8B27A]' : 'text-[#1C191D]/70'}`} />
                <span className="text-[11px] font-bold leading-none">{item.label}</span>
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
        appName="Gestão Ginnas"
        subtitle="Salve a Central ERP/CRM na tela inicial"
      />
    </div>
  );
}
