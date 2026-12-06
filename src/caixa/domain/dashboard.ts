import { DEFAULT_PROFESSIONALS, getProfessionalLabel } from './defaults';
import { getLocalDateISO, round2, safeDivide, safeNumber } from './pricing';
import {
  PAYMENT_LABELS,
  type DashboardMetrics,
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
          : prof === 'manicure'
            ? round2(amount * 0.5)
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
