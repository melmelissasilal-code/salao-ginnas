import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_PROFESSIONALS,
  DEFAULT_SALON_ID,
  DEFAULT_SALON_PROFILE,
  DEFAULT_SERVICES,
  slugify,
} from '../domain/defaults';
import {
  calculateCommission,
  calculateProductSale,
  getDefaultCommissionRate,
  getLocalDateISO,
  round2,
  safeNumber,
} from '../domain/pricing';
import type {
  Bill,
  BillRecurrence,
  BillStatus,
  CashClosing,
  Client,
  ClientOrigin,
  ClientPackage,
  ExpenseCategory,
  PaymentMethod,
  Product,
  Professional,
  RaffleCoupon,
  SalonProfessional,
  SalonProfile,
  SalonServiceItem,
  ServiceCategory,
  StorageMode,
  Transaction,
} from '../domain/types';
import { supabase } from './supabaseClient';

const LS_KEYS = {
  transactions: 'ginnas_caixa_transactions_v1',
  products: 'ginnas_caixa_products_v1',
  cupons: 'ginnas_caixa_cupons_v1',
  salon: 'ginnas_salon_profile_v1',
  professionals: 'ginnas_professionals_v1',
  services: 'ginnas_services_v1',
  clients: 'ginnas_clients_v1',
  packages: 'ginnas_packages_v1',
  bills: 'ginnas_bills_v1',
  cashClosings: 'ginnas_cash_closings_v1',
} as const;

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readLocalList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocalList<T>(key: string, items: T[]): void {
  localStorage.setItem(key, JSON.stringify(items));
}

function readLocalItem<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeLocalItem<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function normalizeProfessional(value: string | null | undefined): Professional {
  if (!value) return 'gina';
  const clean = value.trim().toLowerCase();
  if (clean === 'mae' || clean === 'mãe') return 'gina';
  return value.trim();
}

function addOneMonthISO(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return getLocalDateISO();
  const [y, m, d] = isoDate.split('-').map(Number);
  const targetYear = y + Math.floor(m / 12);
  const normalizedMonth = m % 12;
  const maxDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const nextDay = Math.min(d, maxDay);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;
}

// ============================================================================
// Mapeamento Snake_case (PostgreSQL) <-> CamelCase (App)
// ============================================================================

interface DbTransactionRow {
  id: string;
  salon_id?: string | null;
  date: string;
  type: Transaction['type'];
  description: string;
  amount: number;
  professional: string;
  payment_method: Transaction['paymentMethod'];
  client_name: string | null;
  client_id?: string | null;
  service_id?: string | null;
  has_babyliss: boolean | null;
  commission_rate: number | null;
  commission_amount: number | null;
  salon_share: number | null;
  expense_category: Transaction['expenseCategory'] | null;
  product_id: string | null;
  quantity: number | null;
  unit_cost: number | null;
  profit: number | null;
  source: Transaction['source'] | null;
  created_at: string;
}

interface DbProductRow {
  id: string;
  salon_id?: string | null;
  name: string;
  category: string;
  cost_price: number;
  sale_price: number;
  stock: number;
  min_stock: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

interface DbCouponRow {
  id: string;
  salon_id?: string | null;
  name: string;
  whatsapp: string;
  birth_date: string;
  created_at: string;
}

interface DbSalonRow {
  id: string;
  slug: string;
  name: string;
  whatsapp: string;
  instagram: string;
  address: string;
  opening_hours: string;
  card_debit_fee_pct: number;
  card_credit_fee_pct: number;
  google_review_url?: string | null;
  plan: SalonProfile['plan'];
  created_at: string;
  updated_at: string;
}

interface DbPackageRow {
  id: string;
  salon_id: string;
  client_id: string | null;
  client_name: string;
  name: string;
  total_sessions: number;
  used_sessions: number;
  total_paid: number;
  expires_at: string | null;
  active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface DbBillRow {
  id: string;
  salon_id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  due_date: string;
  recurring: BillRecurrence;
  status: BillStatus;
  paid_at: string | null;
  payment_method: PaymentMethod | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface DbCashClosingRow {
  id: string;
  salon_id: string;
  date: string;
  expected_pix: number;
  expected_dinheiro: number;
  expected_cartao: number;
  actual_pix: number;
  actual_dinheiro: number;
  actual_cartao: number;
  difference: number;
  notes: string | null;
  closed_by: string | null;
  created_at: string;
}

interface DbProfessionalRow {
  id: string;
  salon_id: string;
  slug: string;
  name: string;
  default_commission_rate: number;
  is_owner: boolean;
  active: boolean;
  sort_order: number;
  created_at: string;
}

interface DbServiceRow {
  id: string;
  salon_id: string;
  name: string;
  category: ServiceCategory;
  base_price: number;
  duration_minutes: number;
  is_quick: boolean;
  allow_babyliss_addon: boolean;
  popular: boolean;
  show_on_site: boolean;
  active: boolean;
  sort_order: number;
  created_at: string;
}

interface DbClientRow {
  id: string;
  salon_id: string;
  name: string;
  whatsapp: string | null;
  birth_date: string | null;
  origin: ClientOrigin | null;
  hair_formula: string | null;
  mega_hair_notes: string | null;
  notes: string | null;
  last_visit_date: string | null;
  created_at: string;
  updated_at: string;
}

function fromDbTransaction(row: DbTransactionRow): Transaction {
  return {
    id: row.id,
    salonId: row.salon_id ?? undefined,
    date: row.date,
    type: row.type,
    description: row.description,
    amount: safeNumber(row.amount, 0),
    professional: normalizeProfessional(row.professional),
    paymentMethod: row.payment_method,
    clientName: row.client_name ?? undefined,
    clientId: row.client_id ?? undefined,
    serviceId: row.service_id ?? undefined,
    hasBabyliss: Boolean(row.has_babyliss),
    commissionRate: row.commission_rate ?? undefined,
    commissionAmount: row.commission_amount ?? undefined,
    salonShare: row.salon_share ?? undefined,
    expenseCategory: row.expense_category ?? undefined,
    productId: row.product_id ?? undefined,
    quantity: row.quantity ?? undefined,
    unitCost: row.unit_cost ?? undefined,
    profit: row.profit ?? undefined,
    source: row.source ?? 'balcao',
    createdAt: row.created_at,
  };
}

function toDbTransaction(
  tx: Transaction,
  salonId: string,
  includeSaaSColumns: boolean
): Record<string, unknown> {
  const row: Record<string, unknown> = {
    id: tx.id,
    date: tx.date,
    type: tx.type,
    description: tx.description,
    amount: round2(tx.amount),
    professional: tx.professional,
    payment_method: tx.paymentMethod,
    client_name: tx.clientName ?? null,
    has_babyliss: Boolean(tx.hasBabyliss),
    commission_rate: tx.commissionRate ?? 0,
    commission_amount: tx.commissionAmount ?? 0,
    salon_share: tx.salonShare ?? round2(tx.amount),
    expense_category: tx.expenseCategory ?? null,
    product_id: tx.productId ?? null,
    quantity: tx.quantity ?? null,
    unit_cost: tx.unitCost ?? null,
    profit: tx.profit ?? null,
    source: tx.source ?? 'balcao',
    created_at: tx.createdAt,
  };
  if (includeSaaSColumns) {
    row.salon_id = tx.salonId || salonId;
    row.client_id = tx.clientId ?? null;
    row.service_id = tx.serviceId ?? null;
  }
  return row;
}

function fromDbProduct(row: DbProductRow): Product {
  return {
    id: row.id,
    salonId: row.salon_id ?? undefined,
    name: row.name,
    category: row.category,
    costPrice: safeNumber(row.cost_price, 0),
    salePrice: safeNumber(row.sale_price, 0),
    stock: Math.max(0, Math.floor(safeNumber(row.stock, 0))),
    minStock: Math.max(0, Math.floor(safeNumber(row.min_stock, 0))),
    active: row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toDbProduct(
  p: Product,
  salonId: string,
  includeSaaSColumns: boolean
): Record<string, unknown> {
  const row: Record<string, unknown> = {
    id: p.id,
    name: p.name,
    category: p.category,
    cost_price: round2(p.costPrice),
    sale_price: round2(p.salePrice),
    stock: Math.max(0, Math.floor(safeNumber(p.stock, 0))),
    min_stock: Math.max(0, Math.floor(safeNumber(p.minStock, 0))),
    active: p.active,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
  if (includeSaaSColumns) {
    row.salon_id = p.salonId || salonId;
  }
  return row;
}

function fromDbCoupon(row: DbCouponRow): RaffleCoupon {
  return {
    id: row.id,
    salonId: row.salon_id ?? undefined,
    name: row.name,
    whatsapp: row.whatsapp,
    birthDate: row.birth_date,
    createdAt: row.created_at,
  };
}

function toDbCoupon(
  c: RaffleCoupon,
  salonId: string,
  includeSaaSColumns: boolean
): Record<string, unknown> {
  const row: Record<string, unknown> = {
    id: c.id,
    name: c.name,
    whatsapp: c.whatsapp,
    birth_date: c.birthDate,
    created_at: c.createdAt,
  };
  if (includeSaaSColumns) {
    row.salon_id = c.salonId || salonId;
  }
  return row;
}

function fromDbSalon(row: DbSalonRow): SalonProfile {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    whatsapp: row.whatsapp,
    instagram: row.instagram,
    address: row.address,
    openingHours: row.opening_hours,
    cardDebitFeePct: safeNumber(row.card_debit_fee_pct, 0),
    cardCreditFeePct: safeNumber(row.card_credit_fee_pct, 0),
    googleReviewUrl: row.google_review_url ?? undefined,
    plan: row.plan || 'pro',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function fromDbPackage(row: DbPackageRow): ClientPackage {
  return {
    id: row.id,
    salonId: row.salon_id,
    clientId: row.client_id ?? undefined,
    clientName: row.client_name,
    name: row.name,
    totalSessions: Math.max(1, Math.floor(safeNumber(row.total_sessions, 1))),
    usedSessions: Math.max(0, Math.floor(safeNumber(row.used_sessions, 0))),
    totalPaid: safeNumber(row.total_paid, 0),
    expiresAt: row.expires_at ?? undefined,
    active: Boolean(row.active),
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function fromDbBill(row: DbBillRow): Bill {
  return {
    id: row.id,
    salonId: row.salon_id,
    title: row.title,
    category: row.category || 'conta_salao',
    amount: safeNumber(row.amount, 0),
    dueDate: row.due_date,
    recurring: row.recurring || 'unica',
    status: row.status || 'pendente',
    paidAt: row.paid_at ?? undefined,
    paymentMethod: row.payment_method ?? undefined,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function fromDbCashClosing(row: DbCashClosingRow): CashClosing {
  return {
    id: row.id,
    salonId: row.salon_id,
    date: row.date,
    expectedPix: safeNumber(row.expected_pix, 0),
    expectedDinheiro: safeNumber(row.expected_dinheiro, 0),
    expectedCartao: safeNumber(row.expected_cartao, 0),
    actualPix: safeNumber(row.actual_pix, 0),
    actualDinheiro: safeNumber(row.actual_dinheiro, 0),
    actualCartao: safeNumber(row.actual_cartao, 0),
    difference: safeNumber(row.difference, 0),
    notes: row.notes ?? undefined,
    closedBy: row.closed_by ?? undefined,
    createdAt: row.created_at,
  };
}

function fromDbProfessional(row: DbProfessionalRow): SalonProfessional {
  return {
    id: row.id,
    salonId: row.salon_id,
    slug: row.slug,
    name: row.name,
    defaultCommissionRate: safeNumber(row.default_commission_rate, 0),
    isOwner: Boolean(row.is_owner),
    active: Boolean(row.active),
    sortOrder: Math.floor(safeNumber(row.sort_order, 0)),
    createdAt: row.created_at,
  };
}

function fromDbService(row: DbServiceRow): SalonServiceItem {
  return {
    id: row.id,
    salonId: row.salon_id,
    name: row.name,
    category: row.category || 'cabelo',
    basePrice: safeNumber(row.base_price, 0),
    durationMinutes: Math.max(5, Math.floor(safeNumber(row.duration_minutes, 45))),
    isQuick: Boolean(row.is_quick),
    allowBabylissAddon: Boolean(row.allow_babyliss_addon),
    popular: Boolean(row.popular),
    showOnSite: Boolean(row.show_on_site),
    active: Boolean(row.active),
    sortOrder: Math.floor(safeNumber(row.sort_order, 0)),
    createdAt: row.created_at,
  };
}

function fromDbClient(row: DbClientRow): Client {
  return {
    id: row.id,
    salonId: row.salon_id,
    name: row.name,
    whatsapp: row.whatsapp ?? undefined,
    birthDate: row.birth_date ?? undefined,
    origin: row.origin ?? undefined,
    hairFormula: row.hair_formula ?? undefined,
    megaHairNotes: row.mega_hair_notes ?? undefined,
    notes: row.notes ?? undefined,
    lastVisitDate: row.last_visit_date ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface CaixaSnapshot {
  transactions: Transaction[];
  products: Product[];
  cupons: RaffleCoupon[];
  salon: SalonProfile;
  professionals: SalonProfessional[];
  services: SalonServiceItem[];
  clients: Client[];
  packages: ClientPackage[];
  bills: Bill[];
  cashClosings: CashClosing[];
  schemaPendingMigration: boolean;
  offlineFallback: boolean;
}

function isUnavailableError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('timeout') ||
    msg.includes('aborted') ||
    msg.includes('load failed') ||
    msg.includes('connection') ||
    msg.includes('offline') ||
    msg.includes('unavailable') ||
    msg.includes('paused') ||
    msg.includes('cors') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('540')
  );
}

async function withTimeout<T>(promise: PromiseLike<T>, ms = 9000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout ao conectar no Supabase.')), ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export type NewTransactionInput = Omit<Transaction, 'id' | 'createdAt'>;
export type NewProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'active'>;
export type NewCouponInput = Omit<RaffleCoupon, 'id' | 'createdAt'>;
export type SaveProfessionalInput = Omit<SalonProfessional, 'id' | 'salonId' | 'createdAt'>;
export type SaveServiceInput = Omit<SalonServiceItem, 'id' | 'salonId' | 'createdAt'>;
export type SaveClientInput = Omit<Client, 'id' | 'salonId' | 'createdAt' | 'updatedAt'>;
export type SavePackageInput = Omit<ClientPackage, 'id' | 'salonId' | 'createdAt' | 'updatedAt'>;
export type SaveBillInput = Omit<Bill, 'id' | 'salonId' | 'createdAt' | 'updatedAt'>;
export type NewCashClosingInput = Omit<CashClosing, 'id' | 'salonId' | 'createdAt'>;

class HybridStorageService {
  private client: SupabaseClient | null = supabase;
  public readonly mode: StorageMode = supabase ? 'supabase' : 'local';
  private salonId: string = DEFAULT_SALON_ID;
  public schemaPendingMigration: boolean = false;
  public offlineFallback: boolean = false;
  public lastSyncError: string | null = null;

  setSalonId(id: string): void {
    if (id && id.trim()) {
      this.salonId = id.trim();
    }
  }

  getSalonId(): string {
    return this.salonId;
  }

  private readOrInitLocalCatalog() {
    let salon = readLocalItem<SalonProfile>(LS_KEYS.salon);
    if (!salon) {
      salon = { ...DEFAULT_SALON_PROFILE, id: this.salonId };
      writeLocalItem(LS_KEYS.salon, salon);
    }

    let professionals = readLocalList<SalonProfessional>(LS_KEYS.professionals);
    if (professionals.length === 0) {
      professionals = DEFAULT_PROFESSIONALS.map((p) => ({ ...p, salonId: this.salonId }));
      writeLocalList(LS_KEYS.professionals, professionals);
    } else if (
      professionals.some(
        (p) =>
          (p.id === '00000000-0000-4000-8100-000000000003' && p.slug === 'manicure') ||
          (p.id === '00000000-0000-4000-8100-000000000002' && p.defaultCommissionRate === 0)
      )
    ) {
      professionals = professionals.map((p) => {
        if (p.id === '00000000-0000-4000-8100-000000000003' && p.slug === 'manicure') {
          return { ...p, slug: 'outro', name: 'Outro', defaultCommissionRate: 0 };
        }
        if (p.id === '00000000-0000-4000-8100-000000000002' && p.defaultCommissionRate === 0) {
          return { ...p, defaultCommissionRate: 30 };
        }
        return p;
      });
      writeLocalList(LS_KEYS.professionals, professionals);
    }

    let services = readLocalList<SalonServiceItem>(LS_KEYS.services);
    if (services.length === 0) {
      services = DEFAULT_SERVICES.map((s) => ({ ...s, salonId: this.salonId }));
      writeLocalList(LS_KEYS.services, services);
    }

    const clients = readLocalList<Client>(LS_KEYS.clients).sort((a, b) =>
      a.name.localeCompare(b.name, 'pt-BR')
    );
    const packages = readLocalList<ClientPackage>(LS_KEYS.packages).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    const bills = readLocalList<Bill>(LS_KEYS.bills).sort((a, b) =>
      a.dueDate.localeCompare(b.dueDate)
    );
    const cashClosings = readLocalList<CashClosing>(LS_KEYS.cashClosings).sort((a, b) =>
      `${b.date}-${b.createdAt}`.localeCompare(`${a.date}-${a.createdAt}`)
    );

    return { salon, professionals, services, clients, packages, bills, cashClosings };
  }

  private cacheSnapshotToLocal(
    snapshot: Omit<CaixaSnapshot, 'schemaPendingMigration' | 'offlineFallback'>
  ): void {
    try {
      writeLocalList(LS_KEYS.transactions, snapshot.transactions);
      writeLocalList(LS_KEYS.products, snapshot.products);
      writeLocalList(LS_KEYS.cupons, snapshot.cupons);
      writeLocalItem(LS_KEYS.salon, snapshot.salon);
      writeLocalList(LS_KEYS.professionals, snapshot.professionals);
      writeLocalList(LS_KEYS.services, snapshot.services);
      writeLocalList(LS_KEYS.clients, snapshot.clients);
      writeLocalList(LS_KEYS.packages, snapshot.packages);
      writeLocalList(LS_KEYS.bills, snapshot.bills);
      writeLocalList(LS_KEYS.cashClosings, snapshot.cashClosings);
    } catch {
      // Ignora erro de quota ao espelhar cache local
    }
  }

  private loadLocalSnapshot(offlineFallback: boolean): CaixaSnapshot {
    const transactions = readLocalList<Transaction>(LS_KEYS.transactions)
      .map((tx) => ({
        ...tx,
        professional: normalizeProfessional(tx.professional),
      }))
      .sort((a, b) => `${b.date}-${b.createdAt}`.localeCompare(`${a.date}-${a.createdAt}`));
    const products = readLocalList<Product>(LS_KEYS.products).sort((a, b) =>
      a.name.localeCompare(b.name, 'pt-BR')
    );
    const cupons = readLocalList<RaffleCoupon>(LS_KEYS.cupons).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    const { salon, professionals, services, clients, packages, bills, cashClosings } =
      this.readOrInitLocalCatalog();

    return {
      transactions,
      products,
      cupons,
      salon,
      professionals,
      services,
      clients,
      packages,
      bills,
      cashClosings,
      schemaPendingMigration: false,
      offlineFallback,
    };
  }

  async loadAll(): Promise<CaixaSnapshot> {
    if (this.client) {
      try {
        const [
          txRes,
          prodRes,
          cupRes,
          salonRes,
          profRes,
          svcRes,
          clientRes,
          pkgRes,
          billRes,
          closingRes,
        ] = await withTimeout(
          Promise.all([
            this.client
              .from('transactions')
              .select('*')
              .order('date', { ascending: false })
              .order('created_at', { ascending: false }),
            this.client.from('products').select('*').order('name', { ascending: true }),
            this.client.from('cupons').select('*').order('created_at', { ascending: false }),
            this.client.from('salons').select('*').eq('id', this.salonId).maybeSingle(),
            this.client
              .from('professionals')
              .select('*')
              .eq('salon_id', this.salonId)
              .order('sort_order', { ascending: true }),
            this.client
              .from('services')
              .select('*')
              .eq('salon_id', this.salonId)
              .order('sort_order', { ascending: true }),
            this.client
              .from('clients')
              .select('*')
              .eq('salon_id', this.salonId)
              .order('name', { ascending: true }),
            this.client
              .from('client_packages')
              .select('*')
              .eq('salon_id', this.salonId)
              .order('created_at', { ascending: false }),
            this.client
              .from('bills')
              .select('*')
              .eq('salon_id', this.salonId)
              .order('due_date', { ascending: true }),
            this.client
              .from('cash_closings')
              .select('*')
              .eq('salon_id', this.salonId)
              .order('date', { ascending: false })
              .order('created_at', { ascending: false }),
          ])
        );

        if (txRes.error) throw new Error(`Erro ao carregar transações: ${txRes.error.message}`);
        if (prodRes.error) throw new Error(`Erro ao carregar produtos: ${prodRes.error.message}`);
        if (cupRes.error) throw new Error(`Erro ao carregar cupons: ${cupRes.error.message}`);

        const newTablesMissing =
          Boolean(salonRes.error) ||
          Boolean(profRes.error) ||
          Boolean(svcRes.error) ||
          Boolean(clientRes.error) ||
          Boolean(pkgRes.error) ||
          Boolean(billRes.error) ||
          Boolean(closingRes.error);

        this.schemaPendingMigration = newTablesMissing;

        const localFallback = this.readOrInitLocalCatalog();

        const salon =
          !salonRes.error && salonRes.data
            ? fromDbSalon(salonRes.data as DbSalonRow)
            : localFallback.salon;

        const professionals =
          !profRes.error && Array.isArray(profRes.data) && profRes.data.length > 0
            ? (profRes.data as DbProfessionalRow[]).map(fromDbProfessional)
            : localFallback.professionals;

        const services =
          !svcRes.error && Array.isArray(svcRes.data) && svcRes.data.length > 0
            ? (svcRes.data as DbServiceRow[]).map(fromDbService)
            : localFallback.services;

        const clients =
          !clientRes.error && Array.isArray(clientRes.data)
            ? (clientRes.data as DbClientRow[]).map(fromDbClient)
            : localFallback.clients;

        const packages =
          !pkgRes.error && Array.isArray(pkgRes.data)
            ? (pkgRes.data as DbPackageRow[]).map(fromDbPackage)
            : localFallback.packages;

        const bills =
          !billRes.error && Array.isArray(billRes.data)
            ? (billRes.data as DbBillRow[]).map(fromDbBill)
            : localFallback.bills;

        const cashClosings =
          !closingRes.error && Array.isArray(closingRes.data)
            ? (closingRes.data as DbCashClosingRow[]).map(fromDbCashClosing)
            : localFallback.cashClosings;

        const snapshotData = {
          transactions: (txRes.data as DbTransactionRow[]).map(fromDbTransaction),
          products: (prodRes.data as DbProductRow[]).map(fromDbProduct),
          cupons: (cupRes.data as DbCouponRow[]).map(fromDbCoupon),
          salon,
          professionals,
          services,
          clients,
          packages,
          bills,
          cashClosings,
        };

        this.offlineFallback = false;
        this.lastSyncError = null;
        this.cacheSnapshotToLocal(snapshotData);

        return {
          ...snapshotData,
          schemaPendingMigration: newTablesMissing,
          offlineFallback: false,
        };
      } catch (err) {
        this.offlineFallback = true;
        this.lastSyncError = err instanceof Error ? err.message : 'Supabase indisponível.';
        return this.loadLocalSnapshot(true);
      }
    }

    this.offlineFallback = false;
    this.lastSyncError = null;
    return this.loadLocalSnapshot(false);
  }

  async addTransaction(input: NewTransactionInput): Promise<Transaction> {
    const commission =
      input.type === 'entrada_servico'
        ? calculateCommission(
            input.amount,
            input.professional,
            input.commissionRate,
            input.description
          )
        : { commissionRate: 0, commissionAmount: 0, salonShare: round2(input.amount) };

    const tx: Transaction = {
      ...input,
      salonId: input.salonId || this.salonId,
      id: createId(),
      amount: round2(input.amount),
      commissionRate: input.commissionRate ?? commission.commissionRate,
      commissionAmount: input.commissionAmount ?? commission.commissionAmount,
      salonShare: input.salonShare ?? commission.salonShare,
      createdAt: new Date().toISOString(),
    };

    if (this.client) {
      try {
        const { data, error } = await withTimeout(
          this.client
            .from('transactions')
            .insert(toDbTransaction(tx, this.salonId, !this.schemaPendingMigration))
            .select()
            .single()
        );
        if (error) throw new Error(`Erro ao salvar lançamento: ${error.message}`);
        const saved = fromDbTransaction(data as DbTransactionRow);
        this.offlineFallback = false;
        const list = readLocalList<Transaction>(LS_KEYS.transactions);
        writeLocalList(LS_KEYS.transactions, [saved, ...list.filter((t) => t.id !== saved.id)]);
        return saved;
      } catch (err) {
        if (!this.offlineFallback && !isUnavailableError(err)) {
          throw err;
        }
        this.offlineFallback = true;
        this.lastSyncError = err instanceof Error ? err.message : 'Supabase indisponível.';
      }
    }

    const list = readLocalList<Transaction>(LS_KEYS.transactions);
    writeLocalList(LS_KEYS.transactions, [tx, ...list]);
    return tx;
  }

  async addTransactionsBatch(inputs: NewTransactionInput[]): Promise<Transaction[]> {
    if (inputs.length === 0) return [];
    const now = Date.now();
    const txs: Transaction[] = inputs.map((input, idx) => {
      const commission =
        input.type === 'entrada_servico'
          ? calculateCommission(
              input.amount,
              input.professional,
              input.commissionRate,
              input.description
            )
          : { commissionRate: 0, commissionAmount: 0, salonShare: round2(input.amount) };

      return {
        ...input,
        salonId: input.salonId || this.salonId,
        id: createId(),
        amount: round2(input.amount),
        commissionRate: input.commissionRate ?? commission.commissionRate,
        commissionAmount: input.commissionAmount ?? commission.commissionAmount,
        salonShare: input.salonShare ?? commission.salonShare,
        createdAt: new Date(now + idx).toISOString(),
      };
    });

    if (this.client) {
      try {
        const { data, error } = await withTimeout(
          this.client
            .from('transactions')
            .insert(txs.map((tx) => toDbTransaction(tx, this.salonId, !this.schemaPendingMigration)))
            .select()
        );
        if (error) throw new Error(`Erro ao importar lote: ${error.message}`);
        const saved = (data as DbTransactionRow[]).map(fromDbTransaction);
        this.offlineFallback = false;
        const savedIds = new Set(saved.map((item) => item.id));
        const list = readLocalList<Transaction>(LS_KEYS.transactions);
        writeLocalList(LS_KEYS.transactions, [...saved, ...list.filter((t) => !savedIds.has(t.id))]);
        return saved;
      } catch (err) {
        if (!this.offlineFallback && !isUnavailableError(err)) {
          throw err;
        }
        this.offlineFallback = true;
        this.lastSyncError = err instanceof Error ? err.message : 'Supabase indisponível.';
      }
    }

    const list = readLocalList<Transaction>(LS_KEYS.transactions);
    writeLocalList(LS_KEYS.transactions, [...txs, ...list]);
    return txs;
  }

  async updateTransaction(
    id: string,
    patch: Partial<
      Pick<Transaction, 'amount' | 'paymentMethod' | 'description' | 'clientName' | 'commissionRate'>
    >
  ): Promise<Transaction> {
    let existing: Transaction | undefined;
    let useLocalFallback = false;
    if (this.client && !this.offlineFallback) {
      try {
        const { data, error } = await withTimeout(
          this.client.from('transactions').select('*').eq('id', id).single()
        );
        if (error || !data) throw new Error('Atendimento não encontrado.');
        existing = fromDbTransaction(data as DbTransactionRow);
      } catch (err) {
        if (!isUnavailableError(err)) throw err;
        this.offlineFallback = true;
        useLocalFallback = true;
      }
    } else {
      useLocalFallback = Boolean(this.client && this.offlineFallback);
    }

    if (!existing) {
      const localList = readLocalList<Transaction>(LS_KEYS.transactions);
      existing = localList.find((t) => t.id === id);
      if (existing) {
        existing = { ...existing, professional: normalizeProfessional(existing.professional) };
      }
    }
    if (!existing) throw new Error('Atendimento não encontrado.');

    const nextAmount =
      patch.amount !== undefined ? Math.max(0, round2(patch.amount)) : existing.amount;
    const nextPayment = patch.paymentMethod ?? existing.paymentMethod;
    const nextDescription =
      patch.description !== undefined ? patch.description.trim() : existing.description;
    const nextClient =
      patch.clientName !== undefined ? patch.clientName.trim() || undefined : existing.clientName;
    const nextRate =
      patch.commissionRate !== undefined
        ? patch.commissionRate
        : existing.type === 'entrada_servico' &&
            existing.professional.trim().toLowerCase() === 'mary' &&
            safeNumber(existing.commissionRate, 0) === 0
          ? getDefaultCommissionRate('mary', nextDescription)
          : existing.commissionRate;

    const commission =
      existing.type === 'entrada_servico'
        ? calculateCommission(nextAmount, existing.professional, nextRate, nextDescription)
        : { commissionRate: 0, commissionAmount: 0, salonShare: nextAmount };

    const nextProfit =
      existing.type === 'entrada_produto'
        ? round2(
            nextAmount -
              safeNumber(existing.unitCost, 0) * Math.max(1, safeNumber(existing.quantity, 1))
          )
        : existing.profit;

    if (this.client && !useLocalFallback) {
      try {
        const { data, error } = await withTimeout(
          this.client
            .from('transactions')
            .update({
              amount: nextAmount,
              payment_method: nextPayment,
              description: nextDescription,
              client_name: nextClient ?? null,
              commission_rate: commission.commissionRate,
              commission_amount: commission.commissionAmount,
              salon_share: commission.salonShare,
              profit: nextProfit ?? null,
            })
            .eq('id', id)
            .select()
            .single()
        );
        if (error) throw new Error(`Erro ao atualizar atendimento: ${error.message}`);
        const saved = fromDbTransaction(data as DbTransactionRow);
        const list = readLocalList<Transaction>(LS_KEYS.transactions);
        writeLocalList(
          LS_KEYS.transactions,
          list.map((t) => (t.id === id ? saved : t))
        );
        return saved;
      } catch (err) {
        if (!isUnavailableError(err)) throw err;
        this.offlineFallback = true;
      }
    }

    const updated: Transaction = {
      ...existing,
      amount: nextAmount,
      paymentMethod: nextPayment,
      description: nextDescription,
      clientName: nextClient,
      commissionRate: commission.commissionRate,
      commissionAmount: commission.commissionAmount,
      salonShare: commission.salonShare,
      profit: nextProfit,
    };

    const list = readLocalList<Transaction>(LS_KEYS.transactions);
    writeLocalList(
      LS_KEYS.transactions,
      list.map((t) => (t.id === id ? updated : t))
    );
    return updated;
  }

  async deleteTransaction(id: string): Promise<void> {
    if (this.client && !this.offlineFallback) {
      try {
        const { error } = await withTimeout(
          this.client.from('transactions').delete().eq('id', id)
        );
        if (error) throw new Error(`Erro ao excluir lançamento: ${error.message}`);
      } catch (err) {
        if (!isUnavailableError(err)) throw err;
        this.offlineFallback = true;
      }
    }

    const list = readLocalList<Transaction>(LS_KEYS.transactions);
    writeLocalList(
      LS_KEYS.transactions,
      list.filter((item) => item.id !== id)
    );
  }

  async saveProduct(input: NewProductInput, existingId?: string): Promise<Product> {
    const now = new Date().toISOString();

    if (existingId) {
      if (this.client) {
        const { data, error } = await this.client
          .from('products')
          .update({
            name: input.name.trim(),
            category: input.category.trim() || 'Geral',
            cost_price: round2(input.costPrice),
            sale_price: round2(input.salePrice),
            stock: Math.max(0, Math.floor(safeNumber(input.stock, 0))),
            min_stock: Math.max(0, Math.floor(safeNumber(input.minStock, 0))),
            updated_at: now,
          })
          .eq('id', existingId)
          .select()
          .single();
        if (error) throw new Error(`Erro ao atualizar produto: ${error.message}`);
        return fromDbProduct(data as DbProductRow);
      }

      const list = readLocalList<Product>(LS_KEYS.products);
      let updatedItem: Product | null = null;
      const next = list.map((p) => {
        if (p.id !== existingId) return p;
        updatedItem = {
          ...p,
          name: input.name.trim(),
          category: input.category.trim() || 'Geral',
          costPrice: round2(input.costPrice),
          salePrice: round2(input.salePrice),
          stock: Math.max(0, Math.floor(safeNumber(input.stock, 0))),
          minStock: Math.max(0, Math.floor(safeNumber(input.minStock, 0))),
          updatedAt: now,
        };
        return updatedItem;
      });
      writeLocalList(LS_KEYS.products, next);
      if (!updatedItem) throw new Error('Produto não encontrado.');
      return updatedItem;
    }

    const product: Product = {
      id: createId(),
      salonId: this.salonId,
      name: input.name.trim(),
      category: input.category.trim() || 'Geral',
      costPrice: round2(input.costPrice),
      salePrice: round2(input.salePrice),
      stock: Math.max(0, Math.floor(safeNumber(input.stock, 0))),
      minStock: Math.max(0, Math.floor(safeNumber(input.minStock, 0))),
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    if (this.client) {
      const { data, error } = await this.client
        .from('products')
        .insert(toDbProduct(product, this.salonId, !this.schemaPendingMigration))
        .select()
        .single();
      if (error) throw new Error(`Erro ao cadastrar produto: ${error.message}`);
      return fromDbProduct(data as DbProductRow);
    }

    const list = readLocalList<Product>(LS_KEYS.products);
    writeLocalList(LS_KEYS.products, [...list, product]);
    return product;
  }

  async adjustProductStock(productId: string, delta: number): Promise<Product> {
    let product: Product | undefined;
    if (this.client) {
      const { data, error } = await this.client
        .from('products')
        .select('*')
        .eq('id', productId)
        .single();
      if (error || !data) throw new Error('Produto não encontrado.');
      product = fromDbProduct(data as DbProductRow);
    } else {
      product = readLocalList<Product>(LS_KEYS.products).find((p) => p.id === productId);
    }
    if (!product) throw new Error('Produto não encontrado.');

    const nextStock = Math.max(0, Math.floor(product.stock + delta));
    return this.saveProduct(
      {
        name: product.name,
        category: product.category,
        costPrice: product.costPrice,
        salePrice: product.salePrice,
        stock: nextStock,
        minStock: product.minStock,
      },
      productId
    );
  }

  async deleteProduct(productId: string): Promise<void> {
    if (this.client) {
      const { error } = await this.client.from('products').delete().eq('id', productId);
      if (error) throw new Error(`Erro ao remover produto: ${error.message}`);
      return;
    }

    const list = readLocalList<Product>(LS_KEYS.products);
    writeLocalList(
      LS_KEYS.products,
      list.filter((p) => p.id !== productId)
    );
  }

  async recordProductSale(params: {
    product: Product;
    quantity: number;
    paymentMethod: PaymentMethod;
    professional: Professional;
    clientName?: string;
    date?: string;
  }): Promise<{ transaction: Transaction; updatedProduct: Product }> {
    const { product, quantity, paymentMethod, professional, clientName, date } = params;
    if (quantity <= 0) {
      throw new Error('Informe uma quantidade válida.');
    }
    if (product.stock < quantity) {
      throw new Error(`Estoque insuficiente: restam apenas ${product.stock} un.`);
    }

    const calc = calculateProductSale(product, quantity);

    const updatedProduct = await this.saveProduct(
      {
        name: product.name,
        category: product.category,
        costPrice: product.costPrice,
        salePrice: product.salePrice,
        stock: calc.nextStock,
        minStock: product.minStock,
      },
      product.id
    );

    let transaction: Transaction;
    try {
      transaction = await this.addTransaction({
        date: date || getLocalDateISO(),
        type: 'entrada_produto',
        description: `${product.name} (${calc.quantity}x)`,
        amount: calc.total,
        professional,
        paymentMethod,
        clientName: clientName?.trim() || undefined,
        productId: product.id,
        quantity: calc.quantity,
        unitCost: product.costPrice,
        profit: calc.profit,
        salonShare: calc.total,
        commissionRate: 0,
        commissionAmount: 0,
        source: 'balcao',
      });
    } catch (err) {
      await this.saveProduct(
        {
          name: product.name,
          category: product.category,
          costPrice: product.costPrice,
          salePrice: product.salePrice,
          stock: product.stock,
          minStock: product.minStock,
        },
        product.id
      ).catch(() => undefined);
      throw err;
    }

    return { transaction, updatedProduct };
  }

  async addCoupon(input: NewCouponInput): Promise<RaffleCoupon> {
    const coupon: RaffleCoupon = {
      id: createId(),
      salonId: this.salonId,
      name: input.name.trim(),
      whatsapp: input.whatsapp.trim(),
      birthDate: input.birthDate.trim(),
      createdAt: new Date().toISOString(),
    };

    if (this.client && !this.offlineFallback) {
      try {
        const { data, error } = await withTimeout(
          this.client
            .from('cupons')
            .insert(toDbCoupon(coupon, this.salonId, !this.schemaPendingMigration))
            .select()
            .single()
        );
        if (error) throw new Error(`Erro ao salvar cupom: ${error.message}`);
        const saved = fromDbCoupon(data as DbCouponRow);
        const list = readLocalList<RaffleCoupon>(LS_KEYS.cupons);
        writeLocalList(LS_KEYS.cupons, [saved, ...list.filter((c) => c.id !== saved.id)]);
        return saved;
      } catch (err) {
        if (!isUnavailableError(err)) throw err;
        this.offlineFallback = true;
      }
    }

    const list = readLocalList<RaffleCoupon>(LS_KEYS.cupons);
    writeLocalList(LS_KEYS.cupons, [coupon, ...list]);
    return coupon;
  }

  async deleteCoupon(id: string): Promise<void> {
    if (this.client) {
      const { error } = await this.client.from('cupons').delete().eq('id', id);
      if (error) throw new Error(`Erro ao remover cupom: ${error.message}`);
      return;
    }

    const list = readLocalList<RaffleCoupon>(LS_KEYS.cupons);
    writeLocalList(
      LS_KEYS.cupons,
      list.filter((c) => c.id !== id)
    );
  }

  // ==========================================================================
  // CRUD SaaS Multi-Tenant: Salão, Equipe, Serviços e Clientes (CRM)
  // ==========================================================================

  async saveSalonProfile(
    patch: Partial<Omit<SalonProfile, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<SalonProfile> {
    const now = new Date().toISOString();
    const { salon: current } = this.readOrInitLocalCatalog();

    const nextSalon: SalonProfile = {
      ...current,
      ...patch,
      id: this.salonId,
      slug: patch.slug ? slugify(patch.slug) || current.slug : current.slug,
      updatedAt: now,
    };

    if (this.client && !this.schemaPendingMigration) {
      const { data, error } = await this.client
        .from('salons')
        .upsert({
          id: nextSalon.id,
          slug: nextSalon.slug,
          name: nextSalon.name,
          whatsapp: nextSalon.whatsapp,
          instagram: nextSalon.instagram,
          address: nextSalon.address,
          opening_hours: nextSalon.openingHours,
          card_debit_fee_pct: round2(nextSalon.cardDebitFeePct),
          card_credit_fee_pct: round2(nextSalon.cardCreditFeePct),
          google_review_url: nextSalon.googleReviewUrl || null,
          plan: nextSalon.plan,
          updated_at: now,
        })
        .select()
        .single();
      if (error) throw new Error(`Erro ao salvar dados do salão: ${error.message}`);
      const saved = fromDbSalon(data as DbSalonRow);
      writeLocalItem(LS_KEYS.salon, saved);
      return saved;
    }

    writeLocalItem(LS_KEYS.salon, nextSalon);
    return nextSalon;
  }

  async saveProfessional(
    input: SaveProfessionalInput,
    existingId?: string
  ): Promise<SalonProfessional> {
    const now = new Date().toISOString();
    const cleanSlug = slugify(input.slug || input.name) || `prof-${Date.now()}`;

    if (this.client && !this.schemaPendingMigration) {
      if (existingId) {
        const { data, error } = await this.client
          .from('professionals')
          .update({
            slug: cleanSlug,
            name: input.name.trim(),
            default_commission_rate: Math.min(100, Math.max(0, round2(input.defaultCommissionRate))),
            is_owner: input.isOwner,
            active: input.active,
            sort_order: input.sortOrder,
          })
          .eq('id', existingId)
          .select()
          .single();
        if (error) throw new Error(`Erro ao atualizar profissional: ${error.message}`);
        return fromDbProfessional(data as DbProfessionalRow);
      }

      const { data, error } = await this.client
        .from('professionals')
        .insert({
          id: createId(),
          salon_id: this.salonId,
          slug: cleanSlug,
          name: input.name.trim(),
          default_commission_rate: Math.min(100, Math.max(0, round2(input.defaultCommissionRate))),
          is_owner: input.isOwner,
          active: input.active,
          sort_order: input.sortOrder,
          created_at: now,
        })
        .select()
        .single();
      if (error) throw new Error(`Erro ao cadastrar profissional: ${error.message}`);
      return fromDbProfessional(data as DbProfessionalRow);
    }

    const { professionals } = this.readOrInitLocalCatalog();
    if (existingId) {
      let updated: SalonProfessional | null = null;
      const next = professionals.map((p) => {
        if (p.id !== existingId) return p;
        updated = {
          ...p,
          slug: cleanSlug,
          name: input.name.trim(),
          defaultCommissionRate: Math.min(100, Math.max(0, round2(input.defaultCommissionRate))),
          isOwner: input.isOwner,
          active: input.active,
          sortOrder: input.sortOrder,
        };
        return updated;
      });
      writeLocalList(LS_KEYS.professionals, next);
      if (!updated) throw new Error('Profissional não encontrado.');
      return updated;
    }

    const created: SalonProfessional = {
      id: createId(),
      salonId: this.salonId,
      slug: cleanSlug,
      name: input.name.trim(),
      defaultCommissionRate: Math.min(100, Math.max(0, round2(input.defaultCommissionRate))),
      isOwner: input.isOwner,
      active: input.active,
      sortOrder: input.sortOrder,
      createdAt: now,
    };
    writeLocalList(LS_KEYS.professionals, [...professionals, created]);
    return created;
  }

  async deleteProfessional(id: string): Promise<void> {
    if (this.client && !this.schemaPendingMigration) {
      const { error } = await this.client.from('professionals').delete().eq('id', id);
      if (error) throw new Error(`Erro ao excluir profissional: ${error.message}`);
      return;
    }
    const { professionals } = this.readOrInitLocalCatalog();
    writeLocalList(
      LS_KEYS.professionals,
      professionals.filter((p) => p.id !== id)
    );
  }

  async saveServiceItem(
    input: SaveServiceInput,
    existingId?: string
  ): Promise<SalonServiceItem> {
    const now = new Date().toISOString();

    if (this.client && !this.schemaPendingMigration) {
      if (existingId) {
        const { data, error } = await this.client
          .from('services')
          .update({
            name: input.name.trim(),
            category: input.category,
            base_price: Math.max(0, round2(input.basePrice)),
            duration_minutes: Math.max(5, Math.floor(safeNumber(input.durationMinutes, 45))),
            is_quick: input.isQuick,
            allow_babyliss_addon: input.allowBabylissAddon,
            popular: input.popular,
            show_on_site: input.showOnSite,
            active: input.active,
            sort_order: input.sortOrder,
          })
          .eq('id', existingId)
          .select()
          .single();
        if (error) throw new Error(`Erro ao atualizar serviço: ${error.message}`);
        return fromDbService(data as DbServiceRow);
      }

      const { data, error } = await this.client
        .from('services')
        .insert({
          id: createId(),
          salon_id: this.salonId,
          name: input.name.trim(),
          category: input.category,
          base_price: Math.max(0, round2(input.basePrice)),
          duration_minutes: Math.max(5, Math.floor(safeNumber(input.durationMinutes, 45))),
          is_quick: input.isQuick,
          allow_babyliss_addon: input.allowBabylissAddon,
          popular: input.popular,
          show_on_site: input.showOnSite,
          active: input.active,
          sort_order: input.sortOrder,
          created_at: now,
        })
        .select()
        .single();
      if (error) throw new Error(`Erro ao cadastrar serviço: ${error.message}`);
      return fromDbService(data as DbServiceRow);
    }

    const { services } = this.readOrInitLocalCatalog();
    if (existingId) {
      let updated: SalonServiceItem | null = null;
      const next = services.map((s) => {
        if (s.id !== existingId) return s;
        updated = {
          ...s,
          name: input.name.trim(),
          category: input.category,
          basePrice: Math.max(0, round2(input.basePrice)),
          durationMinutes: Math.max(5, Math.floor(safeNumber(input.durationMinutes, 45))),
          isQuick: input.isQuick,
          allowBabylissAddon: input.allowBabylissAddon,
          popular: input.popular,
          showOnSite: input.showOnSite,
          active: input.active,
          sortOrder: input.sortOrder,
        };
        return updated;
      });
      writeLocalList(LS_KEYS.services, next);
      if (!updated) throw new Error('Serviço não encontrado.');
      return updated;
    }

    const created: SalonServiceItem = {
      id: createId(),
      salonId: this.salonId,
      name: input.name.trim(),
      category: input.category,
      basePrice: Math.max(0, round2(input.basePrice)),
      durationMinutes: Math.max(5, Math.floor(safeNumber(input.durationMinutes, 45))),
      isQuick: input.isQuick,
      allowBabylissAddon: input.allowBabylissAddon,
      popular: input.popular,
      showOnSite: input.showOnSite,
      active: input.active,
      sortOrder: input.sortOrder,
      createdAt: now,
    };
    writeLocalList(LS_KEYS.services, [...services, created]);
    return created;
  }

  async deleteServiceItem(id: string): Promise<void> {
    if (this.client && !this.schemaPendingMigration) {
      const { error } = await this.client.from('services').delete().eq('id', id);
      if (error) throw new Error(`Erro ao excluir serviço: ${error.message}`);
      return;
    }
    const { services } = this.readOrInitLocalCatalog();
    writeLocalList(
      LS_KEYS.services,
      services.filter((s) => s.id !== id)
    );
  }

  async saveClient(input: SaveClientInput, existingId?: string): Promise<Client> {
    const now = new Date().toISOString();

    if (this.client && !this.schemaPendingMigration && !this.offlineFallback) {
      try {
        if (existingId) {
          const { data, error } = await withTimeout(
            this.client
              .from('clients')
              .update({
                name: input.name.trim(),
                whatsapp: input.whatsapp?.trim() || null,
                birth_date: input.birthDate?.trim() || null,
                origin: input.origin ?? null,
                hair_formula: input.hairFormula?.trim() || null,
                mega_hair_notes: input.megaHairNotes?.trim() || null,
                notes: input.notes?.trim() || null,
                last_visit_date: input.lastVisitDate || null,
                updated_at: now,
              })
              .eq('id', existingId)
              .select()
              .single()
          );
          if (error) throw new Error(`Erro ao atualizar cliente: ${error.message}`);
          const saved = fromDbClient(data as DbClientRow);
          const list = readLocalList<Client>(LS_KEYS.clients);
          writeLocalList(
            LS_KEYS.clients,
            list.map((c) => (c.id === saved.id ? saved : c))
          );
          return saved;
        }

        const { data, error } = await withTimeout(
          this.client
            .from('clients')
            .insert({
              id: createId(),
              salon_id: this.salonId,
              name: input.name.trim(),
              whatsapp: input.whatsapp?.trim() || null,
              birth_date: input.birthDate?.trim() || null,
              origin: input.origin ?? null,
              hair_formula: input.hairFormula?.trim() || null,
              mega_hair_notes: input.megaHairNotes?.trim() || null,
              notes: input.notes?.trim() || null,
              last_visit_date: input.lastVisitDate || null,
              created_at: now,
              updated_at: now,
            })
            .select()
            .single()
        );
        if (error) throw new Error(`Erro ao cadastrar cliente: ${error.message}`);
        const saved = fromDbClient(data as DbClientRow);
        const list = readLocalList<Client>(LS_KEYS.clients);
        writeLocalList(LS_KEYS.clients, [...list.filter((c) => c.id !== saved.id), saved]);
        return saved;
      } catch (err) {
        if (!isUnavailableError(err)) throw err;
        this.offlineFallback = true;
      }
    }

    const list = readLocalList<Client>(LS_KEYS.clients);
    if (existingId) {
      let updated: Client | null = null;
      const next = list.map((c) => {
        if (c.id !== existingId) return c;
        updated = {
          ...c,
          name: input.name.trim(),
          whatsapp: input.whatsapp?.trim() || undefined,
          birthDate: input.birthDate?.trim() || undefined,
          origin: input.origin,
          hairFormula: input.hairFormula?.trim() || undefined,
          megaHairNotes: input.megaHairNotes?.trim() || undefined,
          notes: input.notes?.trim() || undefined,
          lastVisitDate: input.lastVisitDate || c.lastVisitDate,
          updatedAt: now,
        };
        return updated;
      });
      writeLocalList(LS_KEYS.clients, next);
      if (!updated) throw new Error('Cliente não encontrada.');
      return updated;
    }

    const created: Client = {
      id: createId(),
      salonId: this.salonId,
      name: input.name.trim(),
      whatsapp: input.whatsapp?.trim() || undefined,
      birthDate: input.birthDate?.trim() || undefined,
      origin: input.origin,
      hairFormula: input.hairFormula?.trim() || undefined,
      megaHairNotes: input.megaHairNotes?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      lastVisitDate: input.lastVisitDate,
      createdAt: now,
      updatedAt: now,
    };
    writeLocalList(LS_KEYS.clients, [...list, created]);
    return created;
  }

  async deleteClient(id: string): Promise<void> {
    if (this.client && !this.schemaPendingMigration) {
      const { error } = await this.client.from('clients').delete().eq('id', id);
      if (error) throw new Error(`Erro ao excluir cliente: ${error.message}`);
      return;
    }
    const list = readLocalList<Client>(LS_KEYS.clients);
    writeLocalList(
      LS_KEYS.clients,
      list.filter((c) => c.id !== id)
    );
  }

  async ensureClientFromService(
    clientName: string,
    visitDate: string,
    existingClients?: Client[]
  ): Promise<Client | null> {
    const clean = clientName.trim();
    if (clean.length < 2) return null;

    const normTarget = clean.toLowerCase();
    let pool = existingClients;
    if (!pool) {
      if (this.client && !this.schemaPendingMigration) {
        const { data } = await this.client
          .from('clients')
          .select('*')
          .eq('salon_id', this.salonId);
        pool = Array.isArray(data) ? (data as DbClientRow[]).map(fromDbClient) : [];
      } else {
        pool = readLocalList<Client>(LS_KEYS.clients);
      }
    }

    const found = pool.find((c) => c.name.trim().toLowerCase() === normTarget);
    if (found) {
      if (!found.lastVisitDate || visitDate > found.lastVisitDate) {
        return this.saveClient(
          {
            name: found.name,
            whatsapp: found.whatsapp,
            birthDate: found.birthDate,
            origin: found.origin,
            hairFormula: found.hairFormula,
            megaHairNotes: found.megaHairNotes,
            notes: found.notes,
            lastVisitDate: visitDate,
          },
          found.id
        );
      }
      return found;
    }

    return this.saveClient({
      name: clean,
      lastVisitDate: visitDate,
    });
  }

  // ==========================================================================
  // CRUD Fase 2: Pacotes Pré-Pagos, Contas a Pagar e Fechamento de Caixa
  // ==========================================================================

  async savePackage(input: SavePackageInput, existingId?: string): Promise<ClientPackage> {
    const now = new Date().toISOString();
    const totalSessions = Math.max(1, Math.floor(safeNumber(input.totalSessions, 1)));
    const usedSessions = Math.min(
      totalSessions,
      Math.max(0, Math.floor(safeNumber(input.usedSessions, 0)))
    );
    const isActive = input.active && usedSessions < totalSessions;

    if (this.client && !this.schemaPendingMigration) {
      if (existingId) {
        const { data, error } = await this.client
          .from('client_packages')
          .update({
            client_id: input.clientId ?? null,
            client_name: input.clientName.trim(),
            name: input.name.trim(),
            total_sessions: totalSessions,
            used_sessions: usedSessions,
            total_paid: Math.max(0, round2(input.totalPaid)),
            expires_at: input.expiresAt || null,
            active: isActive,
            notes: input.notes?.trim() || null,
            updated_at: now,
          })
          .eq('id', existingId)
          .select()
          .single();
        if (error) throw new Error(`Erro ao atualizar pacote: ${error.message}`);
        return fromDbPackage(data as DbPackageRow);
      }

      const { data, error } = await this.client
        .from('client_packages')
        .insert({
          id: createId(),
          salon_id: this.salonId,
          client_id: input.clientId ?? null,
          client_name: input.clientName.trim(),
          name: input.name.trim(),
          total_sessions: totalSessions,
          used_sessions: usedSessions,
          total_paid: Math.max(0, round2(input.totalPaid)),
          expires_at: input.expiresAt || null,
          active: isActive,
          notes: input.notes?.trim() || null,
          created_at: now,
          updated_at: now,
        })
        .select()
        .single();
      if (error) throw new Error(`Erro ao cadastrar pacote: ${error.message}`);
      return fromDbPackage(data as DbPackageRow);
    }

    const list = readLocalList<ClientPackage>(LS_KEYS.packages);
    if (existingId) {
      let updated: ClientPackage | null = null;
      const next = list.map((p) => {
        if (p.id !== existingId) return p;
        updated = {
          ...p,
          ...input,
          clientName: input.clientName.trim(),
          name: input.name.trim(),
          totalSessions,
          usedSessions,
          totalPaid: Math.max(0, round2(input.totalPaid)),
          active: isActive,
          updatedAt: now,
        };
        return updated;
      });
      writeLocalList(LS_KEYS.packages, next);
      if (!updated) throw new Error('Pacote não encontrado.');
      return updated;
    }

    const created: ClientPackage = {
      id: createId(),
      salonId: this.salonId,
      ...input,
      clientName: input.clientName.trim(),
      name: input.name.trim(),
      totalSessions,
      usedSessions,
      totalPaid: Math.max(0, round2(input.totalPaid)),
      active: isActive,
      createdAt: now,
      updatedAt: now,
    };
    writeLocalList(LS_KEYS.packages, [created, ...list]);
    return created;
  }

  async consumePackageSession(packageId: string): Promise<ClientPackage> {
    let existing: ClientPackage | undefined;
    if (this.client && !this.schemaPendingMigration) {
      const { data, error } = await this.client
        .from('client_packages')
        .select('*')
        .eq('id', packageId)
        .single();
      if (error || !data) throw new Error('Pacote não encontrado.');
      existing = fromDbPackage(data as DbPackageRow);
    } else {
      existing = readLocalList<ClientPackage>(LS_KEYS.packages).find((p) => p.id === packageId);
    }

    if (!existing) throw new Error('Pacote não encontrado.');
    if (existing.usedSessions >= existing.totalSessions) {
      throw new Error('Todas as sessões deste pacote já foram utilizadas.');
    }

    const nextUsed = existing.usedSessions + 1;
    return this.savePackage(
      {
        clientId: existing.clientId,
        clientName: existing.clientName,
        name: existing.name,
        totalSessions: existing.totalSessions,
        usedSessions: nextUsed,
        totalPaid: existing.totalPaid,
        expiresAt: existing.expiresAt,
        active: nextUsed < existing.totalSessions,
        notes: existing.notes,
      },
      existing.id
    );
  }

  async deletePackage(id: string): Promise<void> {
    if (this.client && !this.schemaPendingMigration) {
      const { error } = await this.client.from('client_packages').delete().eq('id', id);
      if (error) throw new Error(`Erro ao excluir pacote: ${error.message}`);
      return;
    }
    const list = readLocalList<ClientPackage>(LS_KEYS.packages);
    writeLocalList(
      LS_KEYS.packages,
      list.filter((p) => p.id !== id)
    );
  }

  async saveBill(input: SaveBillInput, existingId?: string): Promise<Bill> {
    const now = new Date().toISOString();

    if (this.client && !this.schemaPendingMigration) {
      if (existingId) {
        const { data, error } = await this.client
          .from('bills')
          .update({
            title: input.title.trim(),
            category: input.category,
            amount: Math.max(0, round2(input.amount)),
            due_date: input.dueDate,
            recurring: input.recurring,
            status: input.status,
            paid_at: input.paidAt || null,
            payment_method: input.paymentMethod ?? null,
            notes: input.notes?.trim() || null,
            updated_at: now,
          })
          .eq('id', existingId)
          .select()
          .single();
        if (error) throw new Error(`Erro ao atualizar conta: ${error.message}`);
        return fromDbBill(data as DbBillRow);
      }

      const { data, error } = await this.client
        .from('bills')
        .insert({
          id: createId(),
          salon_id: this.salonId,
          title: input.title.trim(),
          category: input.category,
          amount: Math.max(0, round2(input.amount)),
          due_date: input.dueDate,
          recurring: input.recurring,
          status: input.status,
          paid_at: input.paidAt || null,
          payment_method: input.paymentMethod ?? null,
          notes: input.notes?.trim() || null,
          created_at: now,
          updated_at: now,
        })
        .select()
        .single();
      if (error) throw new Error(`Erro ao cadastrar conta: ${error.message}`);
      return fromDbBill(data as DbBillRow);
    }

    const list = readLocalList<Bill>(LS_KEYS.bills);
    if (existingId) {
      let updated: Bill | null = null;
      const next = list.map((b) => {
        if (b.id !== existingId) return b;
        updated = {
          ...b,
          ...input,
          title: input.title.trim(),
          amount: Math.max(0, round2(input.amount)),
          updatedAt: now,
        };
        return updated;
      });
      writeLocalList(LS_KEYS.bills, next);
      if (!updated) throw new Error('Conta não encontrada.');
      return updated;
    }

    const created: Bill = {
      id: createId(),
      salonId: this.salonId,
      ...input,
      title: input.title.trim(),
      amount: Math.max(0, round2(input.amount)),
      createdAt: now,
      updatedAt: now,
    };
    writeLocalList(LS_KEYS.bills, [...list, created]);
    return created;
  }

  async markBillAsPaid(
    bill: Bill,
    paymentMethod: PaymentMethod,
    paidDate: string = getLocalDateISO()
  ): Promise<{ paidBill: Bill; transaction: Transaction; nextBill?: Bill }> {
    const paidBill = await this.saveBill(
      {
        title: bill.title,
        category: bill.category,
        amount: bill.amount,
        dueDate: bill.dueDate,
        recurring: bill.recurring,
        status: 'pago',
        paidAt: paidDate,
        paymentMethod,
        notes: bill.notes,
      },
      bill.id
    );

    const transaction = await this.addTransaction({
      date: paidDate,
      type: 'saida',
      description: bill.title,
      amount: bill.amount,
      professional: 'gina',
      paymentMethod,
      expenseCategory: bill.category,
      source: 'balcao',
    });

    let nextBill: Bill | undefined;
    if (bill.recurring === 'mensal') {
      nextBill = await this.saveBill({
        title: bill.title,
        category: bill.category,
        amount: bill.amount,
        dueDate: addOneMonthISO(bill.dueDate),
        recurring: 'mensal',
        status: 'pendente',
        notes: bill.notes,
      });
    }

    return { paidBill, transaction, nextBill };
  }

  async deleteBill(id: string): Promise<void> {
    if (this.client && !this.schemaPendingMigration) {
      const { error } = await this.client.from('bills').delete().eq('id', id);
      if (error) throw new Error(`Erro ao excluir conta: ${error.message}`);
      return;
    }
    const list = readLocalList<Bill>(LS_KEYS.bills);
    writeLocalList(
      LS_KEYS.bills,
      list.filter((b) => b.id !== id)
    );
  }

  async saveCashClosing(input: NewCashClosingInput): Promise<CashClosing> {
    const now = new Date().toISOString();

    if (this.client && !this.schemaPendingMigration) {
      const { data, error } = await this.client
        .from('cash_closings')
        .insert({
          id: createId(),
          salon_id: this.salonId,
          date: input.date,
          expected_pix: round2(input.expectedPix),
          expected_dinheiro: round2(input.expectedDinheiro),
          expected_cartao: round2(input.expectedCartao),
          actual_pix: round2(input.actualPix),
          actual_dinheiro: round2(input.actualDinheiro),
          actual_cartao: round2(input.actualCartao),
          difference: round2(input.difference),
          notes: input.notes?.trim() || null,
          closed_by: input.closedBy?.trim() || null,
          created_at: now,
        })
        .select()
        .single();
      if (error) throw new Error(`Erro ao salvar fechamento: ${error.message}`);
      return fromDbCashClosing(data as DbCashClosingRow);
    }

    const created: CashClosing = {
      id: createId(),
      salonId: this.salonId,
      ...input,
      expectedPix: round2(input.expectedPix),
      expectedDinheiro: round2(input.expectedDinheiro),
      expectedCartao: round2(input.expectedCartao),
      actualPix: round2(input.actualPix),
      actualDinheiro: round2(input.actualDinheiro),
      actualCartao: round2(input.actualCartao),
      difference: round2(input.difference),
      createdAt: now,
    };
    const list = readLocalList<CashClosing>(LS_KEYS.cashClosings);
    writeLocalList(LS_KEYS.cashClosings, [created, ...list]);
    return created;
  }

  async deleteCashClosing(id: string): Promise<void> {
    if (this.client && !this.schemaPendingMigration) {
      const { error } = await this.client.from('cash_closings').delete().eq('id', id);
      if (error) throw new Error(`Erro ao excluir fechamento: ${error.message}`);
      return;
    }
    const list = readLocalList<CashClosing>(LS_KEYS.cashClosings);
    writeLocalList(
      LS_KEYS.cashClosings,
      list.filter((c) => c.id !== id)
    );
  }

  subscribeToChanges(onChange: () => void): () => void {
    if (this.client) {
      let channel = this.client
        .channel('ginnas-caixa-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cupons' }, onChange);

      if (!this.schemaPendingMigration) {
        channel = channel
          .on('postgres_changes', { event: '*', schema: 'public', table: 'salons' }, onChange)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'professionals' },
            onChange
          )
          .on('postgres_changes', { event: '*', schema: 'public', table: 'services' }, onChange)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'clients' }, onChange)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'client_packages' },
            onChange
          )
          .on('postgres_changes', { event: '*', schema: 'public', table: 'bills' }, onChange)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'cash_closings' },
            onChange
          );
      }

      channel.subscribe();

      return () => {
        void this.client?.removeChannel(channel);
      };
    }

    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === LS_KEYS.transactions ||
        event.key === LS_KEYS.products ||
        event.key === LS_KEYS.cupons ||
        event.key === LS_KEYS.salon ||
        event.key === LS_KEYS.professionals ||
        event.key === LS_KEYS.services ||
        event.key === LS_KEYS.clients ||
        event.key === LS_KEYS.packages ||
        event.key === LS_KEYS.bills ||
        event.key === LS_KEYS.cashClosings
      ) {
        onChange();
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }
}

export const storageService = new HybridStorageService();
