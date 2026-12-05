import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  calculateCommission,
  calculateProductSale,
  getLocalDateISO,
  round2,
  safeNumber,
} from '../domain/pricing';
import type {
  PaymentMethod,
  Product,
  Professional,
  RaffleCoupon,
  StorageMode,
  Transaction,
} from '../domain/types';

const LS_KEYS = {
  transactions: 'ginnas_caixa_transactions_v1',
  products: 'ginnas_caixa_products_v1',
  cupons: 'ginnas_caixa_cupons_v1',
} as const;

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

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

// Mapeamento Snake_case (PostgreSQL) <-> CamelCase (App)
interface DbTransactionRow {
  id: string;
  date: string;
  type: Transaction['type'];
  description: string;
  amount: number;
  professional: Transaction['professional'];
  payment_method: Transaction['paymentMethod'];
  client_name: string | null;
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
  name: string;
  whatsapp: string;
  birth_date: string;
  created_at: string;
}

function fromDbTransaction(row: DbTransactionRow): Transaction {
  return {
    id: row.id,
    date: row.date,
    type: row.type,
    description: row.description,
    amount: safeNumber(row.amount, 0),
    professional: row.professional,
    paymentMethod: row.payment_method,
    clientName: row.client_name ?? undefined,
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

function toDbTransaction(tx: Transaction): DbTransactionRow {
  return {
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
}

function fromDbProduct(row: DbProductRow): Product {
  return {
    id: row.id,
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

function toDbProduct(p: Product): DbProductRow {
  return {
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
}

function fromDbCoupon(row: DbCouponRow): RaffleCoupon {
  return {
    id: row.id,
    name: row.name,
    whatsapp: row.whatsapp,
    birthDate: row.birth_date,
    createdAt: row.created_at,
  };
}

function toDbCoupon(c: RaffleCoupon): DbCouponRow {
  return {
    id: c.id,
    name: c.name,
    whatsapp: c.whatsapp,
    birth_date: c.birthDate,
    created_at: c.createdAt,
  };
}

export interface CaixaSnapshot {
  transactions: Transaction[];
  products: Product[];
  cupons: RaffleCoupon[];
}

export type NewTransactionInput = Omit<Transaction, 'id' | 'createdAt'>;
export type NewProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'active'>;
export type NewCouponInput = Omit<RaffleCoupon, 'id' | 'createdAt'>;

class HybridStorageService {
  private client: SupabaseClient | null = null;
  public readonly mode: StorageMode;

  constructor() {
    if (
      typeof SUPABASE_URL === 'string' &&
      SUPABASE_URL.trim().length > 0 &&
      typeof SUPABASE_ANON_KEY === 'string' &&
      SUPABASE_ANON_KEY.trim().length > 0
    ) {
      this.client = createClient(SUPABASE_URL.trim(), SUPABASE_ANON_KEY.trim());
      this.mode = 'supabase';
    } else {
      this.mode = 'local';
    }
  }

  async loadAll(): Promise<CaixaSnapshot> {
    if (this.client) {
      const [txRes, prodRes, cupRes] = await Promise.all([
        this.client
          .from('transactions')
          .select('*')
          .order('date', { ascending: false })
          .order('created_at', { ascending: false }),
        this.client
          .from('products')
          .select('*')
          .order('name', { ascending: true }),
        this.client
          .from('cupons')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

      if (txRes.error) throw new Error(`Erro ao carregar transações: ${txRes.error.message}`);
      if (prodRes.error) throw new Error(`Erro ao carregar produtos: ${prodRes.error.message}`);
      if (cupRes.error) throw new Error(`Erro ao carregar cupons: ${cupRes.error.message}`);

      return {
        transactions: (txRes.data as DbTransactionRow[]).map(fromDbTransaction),
        products: (prodRes.data as DbProductRow[]).map(fromDbProduct),
        cupons: (cupRes.data as DbCouponRow[]).map(fromDbCoupon),
      };
    }

    const transactions = readLocalList<Transaction>(LS_KEYS.transactions).sort((a, b) =>
      `${b.date}-${b.createdAt}`.localeCompare(`${a.date}-${a.createdAt}`)
    );
    const products = readLocalList<Product>(LS_KEYS.products).sort((a, b) =>
      a.name.localeCompare(b.name, 'pt-BR')
    );
    const cupons = readLocalList<RaffleCoupon>(LS_KEYS.cupons).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );

    return { transactions, products, cupons };
  }

  async addTransaction(input: NewTransactionInput): Promise<Transaction> {
    const commission =
      input.type === 'entrada_servico'
        ? calculateCommission(input.amount, input.professional, input.commissionRate)
        : { commissionRate: 0, commissionAmount: 0, salonShare: round2(input.amount) };

    const tx: Transaction = {
      ...input,
      id: createId(),
      amount: round2(input.amount),
      commissionRate: input.commissionRate ?? commission.commissionRate,
      commissionAmount: input.commissionAmount ?? commission.commissionAmount,
      salonShare: input.salonShare ?? commission.salonShare,
      createdAt: new Date().toISOString(),
    };

    if (this.client) {
      const { data, error } = await this.client
        .from('transactions')
        .insert(toDbTransaction(tx))
        .select()
        .single();
      if (error) throw new Error(`Erro ao salvar lançamento: ${error.message}`);
      return fromDbTransaction(data as DbTransactionRow);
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
          ? calculateCommission(input.amount, input.professional, input.commissionRate)
          : { commissionRate: 0, commissionAmount: 0, salonShare: round2(input.amount) };

      return {
        ...input,
        id: createId(),
        amount: round2(input.amount),
        commissionRate: input.commissionRate ?? commission.commissionRate,
        commissionAmount: input.commissionAmount ?? commission.commissionAmount,
        salonShare: input.salonShare ?? commission.salonShare,
        createdAt: new Date(now + idx).toISOString(),
      };
    });

    if (this.client) {
      const { data, error } = await this.client
        .from('transactions')
        .insert(txs.map(toDbTransaction))
        .select();
      if (error) throw new Error(`Erro ao importar lote: ${error.message}`);
      return (data as DbTransactionRow[]).map(fromDbTransaction);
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
    const snapshot = await this.loadAll();
    const existing = snapshot.transactions.find((t) => t.id === id);
    if (!existing) throw new Error('Atendimento não encontrado.');

    const nextAmount =
      patch.amount !== undefined ? Math.max(0, round2(patch.amount)) : existing.amount;
    const nextPayment = patch.paymentMethod ?? existing.paymentMethod;
    const nextDescription =
      patch.description !== undefined ? patch.description.trim() : existing.description;
    const nextClient =
      patch.clientName !== undefined ? patch.clientName.trim() || undefined : existing.clientName;
    const nextRate = patch.commissionRate ?? existing.commissionRate;

    const commission =
      existing.type === 'entrada_servico'
        ? calculateCommission(nextAmount, existing.professional, nextRate)
        : { commissionRate: 0, commissionAmount: 0, salonShare: nextAmount };

    if (this.client) {
      const { data, error } = await this.client
        .from('transactions')
        .update({
          amount: nextAmount,
          payment_method: nextPayment,
          description: nextDescription,
          client_name: nextClient ?? null,
          commission_rate: commission.commissionRate,
          commission_amount: commission.commissionAmount,
          salon_share: commission.salonShare,
        })
        .eq('id', id)
        .select()
        .single();
      if (error) throw new Error(`Erro ao atualizar atendimento: ${error.message}`);
      return fromDbTransaction(data as DbTransactionRow);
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
    };

    const list = readLocalList<Transaction>(LS_KEYS.transactions);
    writeLocalList(
      LS_KEYS.transactions,
      list.map((t) => (t.id === id ? updated : t))
    );
    return updated;
  }

  async deleteTransaction(id: string): Promise<void> {
    if (this.client) {
      const { error } = await this.client.from('transactions').delete().eq('id', id);
      if (error) throw new Error(`Erro ao excluir lançamento: ${error.message}`);
      return;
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
        .insert(toDbProduct(product))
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
    const snapshot = await this.loadAll();
    const product = snapshot.products.find((p) => p.id === productId);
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

    const transaction = await this.addTransaction({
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

    return { transaction, updatedProduct };
  }

  async addCoupon(input: NewCouponInput): Promise<RaffleCoupon> {
    const coupon: RaffleCoupon = {
      id: createId(),
      name: input.name.trim(),
      whatsapp: input.whatsapp.trim(),
      birthDate: input.birthDate.trim(),
      createdAt: new Date().toISOString(),
    };

    if (this.client) {
      const { data, error } = await this.client
        .from('cupons')
        .insert(toDbCoupon(coupon))
        .select()
        .single();
      if (error) throw new Error(`Erro ao salvar cupom: ${error.message}`);
      return fromDbCoupon(data as DbCouponRow);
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

  subscribeToChanges(onChange: () => void): () => void {
    if (this.client) {
      const channel = this.client
        .channel('ginnas-caixa-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cupons' }, onChange)
        .subscribe();

      return () => {
        void this.client?.removeChannel(channel);
      };
    }

    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === LS_KEYS.transactions ||
        event.key === LS_KEYS.products ||
        event.key === LS_KEYS.cupons
      ) {
        onChange();
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }
}

export const storageService = new HybridStorageService();
