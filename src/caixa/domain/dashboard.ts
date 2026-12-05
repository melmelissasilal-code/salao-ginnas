import { getLocalDateISO, round2, safeDivide, safeNumber } from './pricing';
import {
  PAYMENT_LABELS,
  PROFESSIONAL_LABELS,
  type DashboardMetrics,
  type PaymentMethod,
  type PaymentStats,
  type PeriodFilter,
  type Product,
  type Professional,
  type ProfessionalStats,
  type RaffleCoupon,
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
  referenceDateISO: string = getLocalDateISO()
): DashboardMetrics {
  const filtered = filterTransactionsByPeriod(transactions, period, referenceDateISO);

  let serviceRevenue = 0;
  let productRevenue = 0;
  let productGrossProfit = 0;
  let operationalExpenses = 0;
  let personalWithdrawals = 0;
  let christmasBoxTotal = 0;
  let totalEntriesCount = 0;

  const profMap: Record<Professional, ProfessionalStats> = {
    mae: {
      professional: 'mae',
      label: PROFESSIONAL_LABELS.mae,
      count: 0,
      grossTotal: 0,
      salonShare: 0,
      commissionTotal: 0,
    },
    mary: {
      professional: 'mary',
      label: PROFESSIONAL_LABELS.mary,
      count: 0,
      grossTotal: 0,
      salonShare: 0,
      commissionTotal: 0,
    },
    manicure: {
      professional: 'manicure',
      label: PROFESSIONAL_LABELS.manicure,
      count: 0,
      grossTotal: 0,
      salonShare: 0,
      commissionTotal: 0,
    },
  };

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
    const prof = profMap[tx.professional] ? tx.professional : 'mae';
    const commission =
      prof === 'manicure'
        ? safeNumber(tx.commissionAmount, round2(amount * 0.5))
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
  const operationalNet = round2(totalRevenue - operationalExpenses);
  const netSalonBalance = round2(totalRevenue - operationalExpenses - personalWithdrawals);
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
    byProfessional: [profMap.mae, profMap.mary, profMap.manicure],
    byPaymentMethod,
    lowStockProducts,
    christmasBoxTotal,
    couponsCount: coupons.length,
    totalEntriesCount,
  };
}
