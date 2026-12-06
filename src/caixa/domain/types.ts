export type Professional = string;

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

export type UserRole = 'owner' | 'manager' | 'staff';

export type ServiceCategory = 'cabelo' | 'unhas' | 'maquiagem' | 'mega_hair' | 'outros';

export type ClientOrigin = 'instagram' | 'google' | 'indicacao' | 'whatsapp' | 'passante' | 'outro';

export interface SalonProfile {
  id: string;
  slug: string;
  name: string;
  whatsapp: string;
  instagram: string;
  address: string;
  openingHours: string;
  cardDebitFeePct: number;
  cardCreditFeePct: number;
  googleReviewUrl?: string;
  plan: 'free' | 'pro' | 'enterprise';
  createdAt: string;
  updatedAt: string;
}

export interface SalonProfessional {
  id: string;
  salonId: string;
  slug: string;
  name: string;
  defaultCommissionRate: number;
  isOwner: boolean;
  active: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface SalonServiceItem {
  id: string;
  salonId: string;
  name: string;
  category: ServiceCategory;
  basePrice: number;
  durationMinutes: number;
  isQuick: boolean;
  allowBabylissAddon: boolean;
  popular: boolean;
  showOnSite: boolean;
  active: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface Client {
  id: string;
  salonId: string;
  name: string;
  whatsapp?: string;
  birthDate?: string;
  origin?: ClientOrigin;
  hairFormula?: string;
  megaHairNotes?: string;
  notes?: string;
  lastVisitDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUserProfile {
  userId: string;
  email: string;
  salonId: string;
  role: UserRole;
  displayName: string;
}

export interface ClientPackage {
  id: string;
  salonId: string;
  clientId?: string;
  clientName: string;
  name: string;
  totalSessions: number;
  usedSessions: number;
  totalPaid: number;
  expiresAt?: string;
  active: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type BillRecurrence = 'unica' | 'mensal';

export type BillStatus = 'pendente' | 'pago';

export interface Bill {
  id: string;
  salonId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  recurring: BillRecurrence;
  status: BillStatus;
  paidAt?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CashClosing {
  id: string;
  salonId: string;
  date: string; // YYYY-MM-DD
  expectedPix: number;
  expectedDinheiro: number;
  expectedCartao: number;
  actualPix: number;
  actualDinheiro: number;
  actualCartao: number;
  difference: number;
  notes?: string;
  closedBy?: string;
  createdAt: string;
}

export interface Transaction {
  id: string;
  salonId?: string;
  date: string; // YYYY-MM-DD (local)
  type: TransactionType;
  description: string;
  amount: number;
  professional: Professional;
  paymentMethod: PaymentMethod;
  clientName?: string;
  clientId?: string;
  serviceId?: string;
  hasBabyliss?: boolean;
  commissionRate?: number; // 0..100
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
  salonId?: string;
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
  salonId?: string;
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
  manicureCommissionTotal: number;
  manicureTransferPaid: number;
  pendingManicureTransfer: number;
  availableSalonBalance: number;
  cardRevenue: number;
  estimatedCardFees: number;
  cardFeeRateUsed: number;
  productCostTotal: number;
  dreOperatingProfit: number;
  dreRetainedCash: number;
  byProfessional: ProfessionalStats[];
  byPaymentMethod: PaymentStats[];
  lowStockProducts: Product[];
  christmasBoxTotal: number;
  couponsCount: number;
  totalEntriesCount: number;
}

export const PROFESSIONAL_LABELS: Record<string, string> = {
  gina: 'Gina',
  mary: 'Mary',
  outro: 'Outro',
  manicure: 'Outro',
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
  retirada_pessoal: 'Retirada Pessoal (Gina)',
};

export const PERIOD_LABELS: Record<PeriodFilter, string> = {
  hoje: 'Hoje',
  semana: 'Esta Semana',
  mes: 'Este Mês',
  tudo: 'Tudo',
};

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  cabelo: 'Cabelo',
  mega_hair: 'Mega Hair',
  unhas: 'Unhas',
  maquiagem: 'Maquiagem',
  outros: 'Outros',
};

export const CLIENT_ORIGIN_LABELS: Record<ClientOrigin, string> = {
  instagram: 'Instagram',
  google: 'Google Maps',
  indicacao: 'Indicação',
  whatsapp: 'WhatsApp',
  passante: 'Passante',
  outro: 'Outro',
};

export const SALON_INFO = {
  name: 'Salão Ginnas',
  whatsapp: '(85) 98800-8837',
  instagram: '@salaoginnas_',
  address: 'Rua Leon Gradvol, 1425',
} as const;
