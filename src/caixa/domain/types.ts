export type Professional = 'mae' | 'mary' | 'manicure';

export type PaymentMethod = 'pix' | 'dinheiro' | 'cartao';

export type TransactionType =
  | 'entrada_servico'
  | 'entrada_produto'
  | 'saida'
  | 'bau_natal';

export type ExpenseCategory =
  | 'produto_material'
  | 'compra_cabelo'
  | 'conta_salao'
  | 'repasse_equipe'
  | 'retirada_pessoal';

export type PeriodFilter = 'hoje' | 'semana' | 'mes' | 'tudo';

export type StorageMode = 'supabase' | 'local';

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD (local)
  type: TransactionType;
  description: string;
  amount: number;
  professional: Professional;
  paymentMethod: PaymentMethod;
  clientName?: string;
  hasBabyliss?: boolean;
  commissionRate?: number; // 0..100 (usado na Manicure)
  commissionAmount?: number;
  salonShare?: number;
  expenseCategory?: ExpenseCategory;
  productId?: string;
  quantity?: number;
  unitCost?: number;
  profit?: number;
  source?: 'balcao' | 'whatsapp';
  createdAt: string; // ISO timestamp
}

export interface Product {
  id: string;
  name: string;
  category: string;
  costPrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RaffleCoupon {
  id: string;
  name: string;
  whatsapp: string;
  birthDate: string; // DD/MM ou YYYY-MM-DD
  createdAt: string;
}

export interface ParsedDraftItem {
  id: string;
  rawLine: string;
  date: string;
  type: TransactionType;
  description: string;
  amount: number;
  professional: Professional;
  paymentMethod: PaymentMethod;
  clientName?: string;
  hasBabyliss?: boolean;
  expenseCategory?: ExpenseCategory;
  confidence: 'alta' | 'media' | 'revisar';
}

export interface ProfessionalStats {
  professional: Professional;
  label: string;
  count: number;
  grossTotal: number;
  salonShare: number;
  commissionTotal: number;
}

export interface PaymentStats {
  method: PaymentMethod;
  label: string;
  count: number;
  total: number;
  percent: number;
}

export interface DashboardMetrics {
  period: PeriodFilter;
  serviceRevenue: number;
  productRevenue: number;
  totalRevenue: number;
  productGrossProfit: number;
  operationalExpenses: number;
  personalWithdrawals: number;
  operationalNet: number;
  netSalonBalance: number;
  byProfessional: ProfessionalStats[];
  byPaymentMethod: PaymentStats[];
  lowStockProducts: Product[];
  christmasBoxTotal: number;
  couponsCount: number;
  totalEntriesCount: number;
}

export const PROFESSIONAL_LABELS: Record<Professional, string> = {
  mae: 'Mãe (Ginna)',
  mary: 'Mary',
  manicure: 'Manicure (Temp.)',
};

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  cartao: 'Cartão',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  produto_material: 'Produto / Material',
  compra_cabelo: 'Compra de Cabelo',
  conta_salao: 'Conta do Salão',
  repasse_equipe: 'Repasse Equipe',
  retirada_pessoal: 'Retirada Pessoal (Mãe)',
};

export const PERIOD_LABELS: Record<PeriodFilter, string> = {
  hoje: 'Hoje',
  semana: 'Esta Semana',
  mes: 'Este Mês',
  tudo: 'Tudo',
};

export const SALON_INFO = {
  name: 'Salão Ginnas',
  whatsapp: '(85) 99880-8837',
  instagram: '@salaoginnas_',
  address: 'Rua Leon Gradvol, 1425',
} as const;
