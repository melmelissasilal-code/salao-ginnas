import { DEFAULT_PROFESSIONALS, getProfessionalLabel } from './defaults';
import { formatDateBR, getLocalDateISO, round2, safeDivide, safeNumber } from './pricing';
import {
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_LABELS,
  type DashboardMetrics,
  type ExpenseCategory,
  type PaymentMethod,
  type PaymentStats,
  type PeriodFilter,
  type Product,
  type ProfessionalStats,
  type RaffleCoupon,
  type SalonProfessional,
  type SalonProfile,
  type Transaction,
} from './types';

function parseISODateLocal(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function filterTransactionsByPeriod(
  transactions: Transaction[],
  period: PeriodFilter,
  referenceDateISO: string = getLocalDateISO()
): Transaction[] {
  if (period === 'tudo') return transactions;

  if (period === 'hoje') {
    return transactions.filter((tx) => tx.date === referenceDateISO);
  }

  const refDate = parseISODateLocal(referenceDateISO);
  if (!refDate) return transactions;

  if (period === 'mes') {
    const prefix = referenceDateISO.slice(0, 7); // YYYY-MM
    return transactions.filter((tx) => tx.date.startsWith(prefix));
  }

  // 'semana': últimos 7 dias contando hoje ou início da semana (segunda a domingo)
  // Usando semana corrente (segunda-feira a domingo)
  const dayOfWeek = refDate.getDay(); // 0=Dom..6=Sab
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const monday = new Date(refDate);
  monday.setDate(refDate.getDate() - diffToMonday);
  const mondayISO = getLocalDateISO(monday);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const sundayISO = getLocalDateISO(sunday);

  return transactions.filter((tx) => tx.date >= mondayISO && tx.date <= sundayISO);
}

export function computeDashboardMetrics(
  transactions: Transaction[],
  products: Product[],
  coupons: RaffleCoupon[],
  period: PeriodFilter,
  referenceDateISO: string = getLocalDateISO(),
  professionals: SalonProfessional[] = DEFAULT_PROFESSIONALS,
  salon?: Pick<SalonProfile, 'cardDebitFeePct' | 'cardCreditFeePct'>
): DashboardMetrics {
  const filtered = filterTransactionsByPeriod(transactions, period, referenceDateISO);

  let serviceRevenue = 0;
  let productRevenue = 0;
  let productGrossProfit = 0;
  let operationalExpenses = 0;
  let personalWithdrawals = 0;
  let manicureTransferPaid = 0;
  let christmasBoxTotal = 0;
  let totalEntriesCount = 0;

  const activeList = professionals.length > 0 ? professionals : DEFAULT_PROFESSIONALS;
  const profMap: Record<string, ProfessionalStats> = {};
  for (const p of activeList) {
    profMap[p.slug] = {
      professional: p.slug,
      label: p.name,
      count: 0,
      grossTotal: 0,
      salonShare: 0,
      commissionTotal: 0,
    };
  }

  const payMap: Record<PaymentMethod, { count: number; total: number }> = {
    pix: { count: 0, total: 0 },
    dinheiro: { count: 0, total: 0 },
    cartao: { count: 0, total: 0 },
  };

  for (const tx of filtered) {
    const amount = Math.max(0, safeNumber(tx.amount, 0));

    if (tx.type === 'bau_natal') {
      // 100% isolado do caixa diário
      christmasBoxTotal += amount;
      continue;
    }

    if (tx.type === 'saida') {
      if (tx.expenseCategory === 'retirada_pessoal') {
        personalWithdrawals += amount;
      } else {
        operationalExpenses += amount;
        if (tx.expenseCategory === 'repasse_equipe') {
          manicureTransferPaid += amount;
        }
      }
      continue;
    }

    // Entradas (serviços e produtos)
    totalEntriesCount += 1;

    if (tx.type === 'entrada_servico') {
      serviceRevenue += amount;
    } else if (tx.type === 'entrada_produto') {
      productRevenue += amount;
      productGrossProfit += safeNumber(tx.profit, 0);
    }

    // Produção por profissional
    const prof = tx.professional?.trim() || 'gina';
    if (!profMap[prof]) {
      profMap[prof] = {
        professional: prof,
        label: getProfessionalLabel(prof, activeList),
        count: 0,
        grossTotal: 0,
        salonShare: 0,
        commissionTotal: 0,
      };
    }

    const commission =
      tx.type === 'entrada_servico'
        ? tx.commissionAmount !== undefined
          ? safeNumber(tx.commissionAmount, 0)
          : 0
        : 0;
    const salonShare =
      tx.salonShare !== undefined
        ? safeNumber(tx.salonShare, amount - commission)
        : round2(amount - commission);

    profMap[prof].count += 1;
    profMap[prof].grossTotal = round2(profMap[prof].grossTotal + amount);
    profMap[prof].commissionTotal = round2(profMap[prof].commissionTotal + commission);
    profMap[prof].salonShare = round2(profMap[prof].salonShare + salonShare);

    // Forma de pagamento
    const method = payMap[tx.paymentMethod] ? tx.paymentMethod : 'pix';
    payMap[method].count += 1;
    payMap[method].total = round2(payMap[method].total + amount);
  }

  serviceRevenue = round2(serviceRevenue);
  productRevenue = round2(productRevenue);
  const totalRevenue = round2(serviceRevenue + productRevenue);
  productGrossProfit = round2(productGrossProfit);
  operationalExpenses = round2(operationalExpenses);
  personalWithdrawals = round2(personalWithdrawals);
  const byProfessional = Object.values(profMap);
  const operationalNet = round2(totalRevenue - operationalExpenses);
  const netSalonBalance = round2(totalRevenue - operationalExpenses - personalWithdrawals);
  const manicureCommissionTotal = round2(
    byProfessional.reduce((acc, p) => acc + p.commissionTotal, 0)
  );
  manicureTransferPaid = round2(manicureTransferPaid);
  const pendingManicureTransfer = round2(
    Math.max(0, manicureCommissionTotal - manicureTransferPaid)
  );
  const availableSalonBalance = round2(netSalonBalance - pendingManicureTransfer);
  const cardRevenue = payMap.cartao.total;
  const cardFeeRateUsed = salon
    ? round2(
        (safeNumber(salon.cardDebitFeePct, 1.99) + safeNumber(salon.cardCreditFeePct, 4.99)) / 2
      )
    : 3.49;
  const estimatedCardFees = round2((cardRevenue * cardFeeRateUsed) / 100);
  const productCostTotal = round2(Math.max(0, productRevenue - productGrossProfit));
  const nonTransferOperationalExpenses = round2(
    Math.max(0, operationalExpenses - manicureTransferPaid)
  );
  const dreOperatingProfit = round2(
    totalRevenue -
      estimatedCardFees -
      manicureCommissionTotal -
      productCostTotal -
      nonTransferOperationalExpenses
  );
  const dreRetainedCash = round2(dreOperatingProfit - personalWithdrawals);
  christmasBoxTotal = round2(christmasBoxTotal);

  const byPaymentMethod: PaymentStats[] = (['pix', 'dinheiro', 'cartao'] as PaymentMethod[]).map(
    (method) => {
      const item = payMap[method];
      const percent = round2(safeDivide(item.total, totalRevenue) * 100);
      return {
        method,
        label: PAYMENT_LABELS[method],
        count: item.count,
        total: item.total,
        percent,
      };
    }
  );

  const lowStockProducts = products.filter(
    (p) => p.active && safeNumber(p.stock, 0) <= safeNumber(p.minStock, 0)
  );

  return {
    period,
    serviceRevenue,
    productRevenue,
    totalRevenue,
    productGrossProfit,
    operationalExpenses,
    personalWithdrawals,
    operationalNet,
    netSalonBalance,
    manicureCommissionTotal,
    manicureTransferPaid,
    pendingManicureTransfer,
    availableSalonBalance,
    cardRevenue,
    estimatedCardFees,
    cardFeeRateUsed,
    productCostTotal,
    dreOperatingProfit,
    dreRetainedCash,
    byProfessional,
    byPaymentMethod,
    lowStockProducts,
    christmasBoxTotal,
    couponsCount: coupons.length,
    totalEntriesCount,
  };
}

export interface ExpectedCashBreakdown {
  pix: number;
  dinheiro: number;
  cartao: number;
  total: number;
}

export function computeExpectedCashForDate(
  transactions: Transaction[],
  targetDateISO: string
): ExpectedCashBreakdown {
  let pix = 0;
  let dinheiro = 0;
  let cartao = 0;

  for (const tx of transactions) {
    if (tx.date !== targetDateISO) continue;
    if (tx.type === 'bau_natal') continue;

    const amount = Math.max(0, safeNumber(tx.amount, 0));
    const delta = tx.type === 'saida' ? -amount : amount;

    if (tx.paymentMethod === 'dinheiro') {
      dinheiro += delta;
    } else if (tx.paymentMethod === 'cartao') {
      cartao += delta;
    } else {
      pix += delta;
    }
  }

  pix = round2(pix);
  dinheiro = round2(dinheiro);
  cartao = round2(cartao);
  return {
    pix,
    dinheiro,
    cartao,
    total: round2(pix + dinheiro + cartao),
  };
}

export interface WeekRange {
  key: string; // mondayISO
  mondayISO: string;
  sundayISO: string;
  label: string;
  shortLabel: string;
}

/**
 * Retorna os limites (segunda a domingo) da semana da data informada.
 */
export function getWeekBounds(
  referenceDateISO: string = getLocalDateISO(),
  todayISO: string = getLocalDateISO()
): WeekRange {
  const refDate = parseISODateLocal(referenceDateISO) ?? new Date();
  const dayOfWeek = refDate.getDay(); // 0=Dom..6=Sab
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

  const monday = new Date(refDate);
  monday.setDate(refDate.getDate() - diffToMonday);
  const mondayISO = getLocalDateISO(monday);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const sundayISO = getLocalDateISO(sunday);

  const shortLabel = `${formatDateBR(mondayISO).slice(0, 5)} a ${formatDateBR(sundayISO).slice(0, 5)}`;

  const todayRef = parseISODateLocal(todayISO) ?? new Date();
  const todayDow = todayRef.getDay();
  const todayMonday = new Date(todayRef);
  todayMonday.setDate(todayRef.getDate() - (todayDow === 0 ? 6 : todayDow - 1));
  const currentMondayISO = getLocalDateISO(todayMonday);

  const prevMonday = new Date(todayMonday);
  prevMonday.setDate(todayMonday.getDate() - 7);
  const prevMondayISO = getLocalDateISO(prevMonday);

  let label = `${formatDateBR(mondayISO).slice(0, 5)} a ${formatDateBR(sundayISO)}`;
  if (mondayISO === currentMondayISO) {
    label = `Semana atual (${shortLabel})`;
  } else if (mondayISO === prevMondayISO) {
    label = `Semana passada (${shortLabel})`;
  }

  return {
    key: mondayISO,
    mondayISO,
    sundayISO,
    label,
    shortLabel,
  };
}

/**
 * Lista todas as semanas (segunda a domingo) presentes nas transações,
 * garantindo sempre a semana atual e a semana passada, ordenadas da mais recente para a mais antiga.
 */
export function listAvailableWeeks(
  transactions: Transaction[],
  todayISO: string = getLocalDateISO()
): WeekRange[] {
  const map = new Map<string, WeekRange>();

  const current = getWeekBounds(todayISO, todayISO);
  map.set(current.key, current);

  const todayDate = parseISODateLocal(todayISO) ?? new Date();
  const prevDate = new Date(todayDate);
  prevDate.setDate(todayDate.getDate() - 7);
  const prev = getWeekBounds(getLocalDateISO(prevDate), todayISO);
  map.set(prev.key, prev);

  for (const tx of transactions) {
    if (!tx.date || !/^\d{4}-\d{2}-\d{2}$/.test(tx.date)) continue;
    const w = getWeekBounds(tx.date, todayISO);
    if (!map.has(w.key)) {
      map.set(w.key, w);
    }
  }

  return Array.from(map.values()).sort((a, b) => b.mondayISO.localeCompare(a.mondayISO));
}

/**
 * Lista os meses (YYYY-MM) disponíveis nas transações, garantindo o mês atual.
 */
export function listAvailableMonths(
  transactions: Transaction[],
  todayISO: string = getLocalDateISO()
): Array<{ key: string; label: string }> {
  const set = new Set<string>([todayISO.slice(0, 7)]);
  for (const tx of transactions) {
    if (tx.date && /^\d{4}-\d{2}-\d{2}$/.test(tx.date)) {
      set.add(tx.date.slice(0, 7));
    }
  }
  return Array.from(set)
    .sort((a, b) => b.localeCompare(a))
    .map((ym) => {
      const [year, month] = ym.split('-');
      return { key: ym, label: `${month}/${year}` };
    });
}

export function filterTransactionsByDateRange(
  transactions: Transaction[],
  startISO: string,
  endISO: string
): Transaction[] {
  return transactions.filter((tx) => tx.date >= startISO && tx.date <= endISO);
}

export interface DreExpenseCategoryGroup {
  category: ExpenseCategory;
  label: string;
  total: number;
  items: Transaction[];
}

export interface ProfessionalRepasseDetail {
  professional: string;
  label: string;
  defaultCommissionRate: number;
  services: Transaction[];
  serviceCount: number;
  grossTotal: number;
  commissionTotal: number;
  salonShareTotal: number;
  pendingPriceCount: number;
  transferPaid: number;
  pendingTransfer: number;
}

export interface DetailedDreReport {
  serviceRevenue: number;
  serviceCount: number;
  productRevenue: number;
  productCount: number;
  totalRevenue: number;
  cardRevenue: number;
  cardFeeRateUsed: number;
  estimatedCardFees: number;
  productCostTotal: number;
  productGrossProfit: number;
  grossMargin: number;
  commissionTotal: number;
  operationalExpenseGroups: DreExpenseCategoryGroup[];
  operationalExpensesNonTransfer: number;
  dreOperatingProfit: number;
  personalWithdrawals: number;
  withdrawalItems: Transaction[];
  dreRetainedCash: number;
  transferPaidTotal: number;
  transferItems: Transaction[];
  pendingTransferTotal: number;
  repassesByProfessional: ProfessionalRepasseDetail[];
}

const OPERATIONAL_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'produto_material',
  'compra_cabelo',
  'conta_salao',
];

/**
 * Calcula a DRE completa com detalhamento de todos os custos/gastos por categoria
 * e o detalhamento serviço a serviço dos repasses por profissional.
 */
export function computeDetailedDreReport(
  scopedTransactions: Transaction[],
  professionals: SalonProfessional[] = DEFAULT_PROFESSIONALS,
  salon?: Pick<SalonProfile, 'cardDebitFeePct' | 'cardCreditFeePct'>
): DetailedDreReport {
  const activeList = professionals.length > 0 ? professionals : DEFAULT_PROFESSIONALS;

  let serviceRevenue = 0;
  let serviceCount = 0;
  let productRevenue = 0;
  let productCount = 0;
  let productGrossProfit = 0;
  let cardRevenue = 0;

  const expenseMap: Record<ExpenseCategory, Transaction[]> = {
    produto_material: [],
    compra_cabelo: [],
    conta_salao: [],
    repasse_equipe: [],
    retirada_pessoal: [],
  };

  const servicesByProf: Record<string, Transaction[]> = {};
  const transferPaidByProf: Record<string, number> = {};

  for (const p of activeList) {
    servicesByProf[p.slug] = [];
    transferPaidByProf[p.slug] = 0;
  }

  for (const tx of scopedTransactions) {
    if (tx.type === 'bau_natal') continue;
    const amount = Math.max(0, safeNumber(tx.amount, 0));

    if (tx.type === 'saida') {
      const cat: ExpenseCategory = tx.expenseCategory ?? 'conta_salao';
      expenseMap[cat].push(tx);
      if (cat === 'repasse_equipe') {
        const profSlug = tx.professional?.trim() || 'outro';
        transferPaidByProf[profSlug] = round2((transferPaidByProf[profSlug] ?? 0) + amount);
      }
      continue;
    }

    if (tx.paymentMethod === 'cartao') {
      cardRevenue += amount;
    }

    if (tx.type === 'entrada_servico') {
      serviceRevenue += amount;
      serviceCount += 1;
      const profSlug = tx.professional?.trim() || 'gina';
      if (!servicesByProf[profSlug]) {
        servicesByProf[profSlug] = [];
      }
      servicesByProf[profSlug].push(tx);
    } else if (tx.type === 'entrada_produto') {
      productRevenue += amount;
      productCount += 1;
      productGrossProfit += safeNumber(tx.profit, 0);
    }
  }

  serviceRevenue = round2(serviceRevenue);
  productRevenue = round2(productRevenue);
  const totalRevenue = round2(serviceRevenue + productRevenue);
  cardRevenue = round2(cardRevenue);
  productGrossProfit = round2(productGrossProfit);

  const cardFeeRateUsed = salon
    ? round2(
        (safeNumber(salon.cardDebitFeePct, 1.99) + safeNumber(salon.cardCreditFeePct, 4.99)) / 2
      )
    : 3.49;
  const estimatedCardFees = round2((cardRevenue * cardFeeRateUsed) / 100);
  const productCostTotal = round2(Math.max(0, productRevenue - productGrossProfit));
  const grossMargin = round2(totalRevenue - estimatedCardFees - productCostTotal);

  const sortByDateDesc = (a: Transaction, b: Transaction) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

  const operationalExpenseGroups: DreExpenseCategoryGroup[] = OPERATIONAL_EXPENSE_CATEGORIES.map(
    (category) => {
      const items = [...expenseMap[category]].sort(sortByDateDesc);
      const total = round2(items.reduce((acc, item) => acc + Math.max(0, safeNumber(item.amount, 0)), 0));
      return {
        category,
        label: EXPENSE_CATEGORY_LABELS[category],
        total,
        items,
      };
    }
  );

  const operationalExpensesNonTransfer = round2(
    operationalExpenseGroups.reduce((acc, g) => acc + g.total, 0)
  );

  const withdrawalItems = [...expenseMap.retirada_pessoal].sort(sortByDateDesc);
  const personalWithdrawals = round2(
    withdrawalItems.reduce((acc, item) => acc + Math.max(0, safeNumber(item.amount, 0)), 0)
  );

  const transferItems = [...expenseMap.repasse_equipe].sort(sortByDateDesc);
  const transferPaidTotal = round2(
    transferItems.reduce((acc, item) => acc + Math.max(0, safeNumber(item.amount, 0)), 0)
  );

  // Detalhamento por profissional
  const allProfSlugs = new Set<string>([
    ...activeList.map((p) => p.slug),
    ...Object.keys(servicesByProf),
  ]);

  const repassesByProfessional: ProfessionalRepasseDetail[] = [];
  let commissionTotal = 0;

  for (const slug of allProfSlugs) {
    const profObj = activeList.find((p) => p.slug === slug);
    const services = [...(servicesByProf[slug] ?? [])].sort(sortByDateDesc);
    const grossTotal = round2(
      services.reduce((acc, tx) => acc + Math.max(0, safeNumber(tx.amount, 0)), 0)
    );
    const profCommission = round2(
      services.reduce(
        (acc, tx) =>
          acc + (tx.commissionAmount !== undefined ? safeNumber(tx.commissionAmount, 0) : 0),
        0
      )
    );
    const salonShareTotal = round2(
      services.reduce((acc, tx) => {
        const amt = Math.max(0, safeNumber(tx.amount, 0));
        const comm = tx.commissionAmount !== undefined ? safeNumber(tx.commissionAmount, 0) : 0;
        return acc + (tx.salonShare !== undefined ? safeNumber(tx.salonShare, amt - comm) : amt - comm);
      }, 0)
    );
    const pendingPriceCount = services.filter((tx) => safeNumber(tx.amount, 0) <= 0).length;
    const transferPaid = round2(transferPaidByProf[slug] ?? 0);
    const pendingTransfer = round2(Math.max(0, profCommission - transferPaid));

    commissionTotal = round2(commissionTotal + profCommission);

    const hasCommissionConfig = (profObj?.defaultCommissionRate ?? 0) > 0;
    if (services.length > 0 || profCommission > 0 || transferPaid > 0 || hasCommissionConfig) {
      repassesByProfessional.push({
        professional: slug,
        label: getProfessionalLabel(slug, activeList),
        defaultCommissionRate: profObj?.defaultCommissionRate ?? 0,
        services,
        serviceCount: services.length,
        grossTotal,
        commissionTotal: profCommission,
        salonShareTotal,
        pendingPriceCount,
        transferPaid,
        pendingTransfer,
      });
    }
  }

  // Ordena priorizando quem tem comissão/repasse ou mais serviços
  repassesByProfessional.sort(
    (a, b) =>
      b.commissionTotal - a.commissionTotal ||
      b.defaultCommissionRate - a.defaultCommissionRate ||
      b.serviceCount - a.serviceCount
  );

  const dreOperatingProfit = round2(
    grossMargin - commissionTotal - operationalExpensesNonTransfer
  );
  const dreRetainedCash = round2(dreOperatingProfit - personalWithdrawals);
  const pendingTransferTotal = round2(Math.max(0, commissionTotal - transferPaidTotal));

  return {
    serviceRevenue,
    serviceCount,
    productRevenue,
    productCount,
    totalRevenue,
    cardRevenue,
    cardFeeRateUsed,
    estimatedCardFees,
    productCostTotal,
    productGrossProfit,
    grossMargin,
    commissionTotal,
    operationalExpenseGroups,
    operationalExpensesNonTransfer,
    dreOperatingProfit,
    personalWithdrawals,
    withdrawalItems,
    dreRetainedCash,
    transferPaidTotal,
    transferItems,
    pendingTransferTotal,
    repassesByProfessional,
  };
}
