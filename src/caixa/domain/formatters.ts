import type { ProfessionalRepasseDetail } from './dashboard';
import { getProfessionalLabel } from './defaults';
import { formatBRL, formatDateBR, safeNumber } from './pricing';
import {
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_LABELS,
  PERIOD_LABELS,
  SALON_INFO,
  type DashboardMetrics,
  type PeriodFilter,
  type Product,
  type RaffleCoupon,
  type SalonProfessional,
  type SalonProfile,
  type Transaction,
} from './types';

export function formatWhatsAppServiceLine(
  tx: Transaction,
  professionals?: SalonProfessional[]
): string {
  const prof = getProfessionalLabel(tx.professional, professionals);
  const pay = PAYMENT_LABELS[tx.paymentMethod] || tx.paymentMethod;
  const clientPrefix = tx.clientName?.trim() ? `${tx.clientName.trim()} ` : '';

  if (tx.amount <= 0) {
    return `${clientPrefix}${tx.description} ok (${prof})`;
  }

  if (tx.type === 'entrada_servico' && tx.commissionAmount && tx.commissionAmount > 0) {
    return `💅 ${clientPrefix ? `${clientPrefix}— ` : ''}${tx.description} ok · ${formatBRL(tx.amount)} (${pay})\n${prof} | Salão: ${formatBRL(tx.salonShare ?? 0)} · Repasse: ${formatBRL(tx.commissionAmount)}`;
  }

  return `✨ ${clientPrefix ? `${clientPrefix}— ` : ''}${tx.description} ok · ${formatBRL(tx.amount)} (${pay}) — ${prof}`;
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function formatClosingReport(
  metrics: DashboardMetrics,
  period: PeriodFilter,
  salon?: Pick<SalonProfile, 'name' | 'address' | 'instagram'>
): string {
  const salonName = salon?.name || SALON_INFO.name;
  const salonAddress = salon?.address || SALON_INFO.address;
  const salonInstagram = salon?.instagram || SALON_INFO.instagram;

  const lines: string[] = [
    `📊 *FECHAMENTO ${salonName.toUpperCase()} — ${PERIOD_LABELS[period].toUpperCase()}*`,
    ``,
    `💇‍♀️ Serviços: *${formatBRL(metrics.serviceRevenue)}*`,
    `🛍️ Produtos: *${formatBRL(metrics.productRevenue)}* (Lucro bruto: ${formatBRL(metrics.productGrossProfit)})`,
    `💰 Faturamento Bruto: *${formatBRL(metrics.totalRevenue)}*`,
    ``,
    `📉 Saídas do Salão: -${formatBRL(metrics.operationalExpenses)}`,
    `👛 Retiradas Pessoais (Gina): -${formatBRL(metrics.personalWithdrawals)}`,
    `✅ *Saldo Líquido Real do Salão: ${formatBRL(metrics.netSalonBalance)}*`,
    ...(metrics.pendingManicureTransfer > 0
      ? [
          `💸 Repasse pendente Equipe: -${formatBRL(metrics.pendingManicureTransfer)} | Livre após repasse: *${formatBRL(metrics.availableSalonBalance)}*`,
        ]
      : []),
    ``,
    `👩‍🎨 *Por Profissional:*`,
    ...metrics.byProfessional.map((p) => {
      if (p.commissionTotal > 0) {
        return `• ${p.label}: ${formatBRL(p.grossTotal)} (Salão: ${formatBRL(p.salonShare)} | Repasse: ${formatBRL(p.commissionTotal)})`;
      }
      return `• ${p.label}: ${formatBRL(p.grossTotal)} (${p.count} atend.)`;
    }),
    ``,
    `💳 *Formas de Pagamento:*`,
    ...metrics.byPaymentMethod.map(
      (pm) => `• ${pm.label}: ${formatBRL(pm.total)} (${pm.percent.toFixed(0)}%)`
    ),
    ``,
    `🎄 *Baú de Natal (separado):* ${formatBRL(metrics.christmasBoxTotal)} | Cupons: ${metrics.couponsCount}`,
  ];

  if (metrics.lowStockProducts.length > 0) {
    lines.push(
      ``,
      `⚠️ *Estoque Baixo:* ${metrics.lowStockProducts.map((p) => `${p.name} (${p.stock})`).join(', ')}`
    );
  }

  lines.push(
    ``,
    `— ${salonName} | ${salonAddress} | ${salonInstagram}`
  );

  return lines.join('\n');
}

export function formatRepasseReport(
  profReport: ProfessionalRepasseDetail,
  periodLabel: string,
  salon?: Pick<SalonProfile, 'name'>
): string {
  const salonName = salon?.name || SALON_INFO.name;

  const lines: string[] = [
    `💅 *EXTRATO DE REPASSE — ${profReport.label.toUpperCase()}*`,
    `📅 Período: ${periodLabel}`,
    ``,
    `✨ Atendimentos: *${profReport.serviceCount}*`,
    `💰 Produção bruta: *${formatBRL(profReport.grossTotal)}*`,
    `✅ *Total de Repasse: ${formatBRL(profReport.commissionTotal)}*`,
  ];

  if (profReport.transferPaid > 0) {
    lines.push(
      `💸 Já repassado: ${formatBRL(profReport.transferPaid)} | Pendente: *${formatBRL(profReport.pendingTransfer)}*`
    );
  }

  if (profReport.pendingPriceCount > 0) {
    lines.push(
      `⏳ Aguardando definição de valor: *${profReport.pendingPriceCount} serviço(s)*`
    );
  }

  lines.push(``, `📋 *Serviços realizados:*`);

  for (const tx of profReport.services) {
    const dateShort = formatDateBR(tx.date).slice(0, 5);
    const clientAndDesc = tx.clientName?.trim()
      ? `${tx.clientName.trim()} — ${tx.description}`
      : tx.description;
    const amount = Math.max(0, safeNumber(tx.amount, 0));

    if (amount <= 0) {
      lines.push(`• ${dateShort} · ${clientAndDesc} — _Aguardando valor_`);
    } else {
      const payLabel = PAYMENT_LABELS[tx.paymentMethod] || tx.paymentMethod;
      const commission = safeNumber(tx.commissionAmount, 0);
      const rate = tx.commissionRate ?? profReport.defaultCommissionRate;
      lines.push(
        `• ${dateShort} · ${clientAndDesc} · ${formatBRL(amount)} (${payLabel}) → *${formatBRL(commission)}*${rate > 0 ? ` (${rate}%)` : ''}`
      );
    }
  }

  lines.push(``, `— ${salonName}`);

  return lines.join('\n');
}

function escapeCSVField(value: string | number | undefined): string {
  const str = String(value ?? '');
  const clean = str.replace(/\r?\n/g, ' ');
  if (clean.includes(';') || clean.includes('"')) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

function formatNumberBRForCSV(value: number | undefined): string {
  return safeNumber(value, 0).toFixed(2).replace('.', ',');
}

const TRANSACTION_TYPE_LABEL: Record<Transaction['type'], string> = {
  entrada_servico: 'Serviço',
  entrada_produto: 'Venda de Produto',
  saida: 'Saída',
  bau_natal: 'Baú de Natal',
};

export function generateBackupCSV(
  transactions: Transaction[],
  products: Product[],
  coupons: RaffleCoupon[],
  professionals?: SalonProfessional[]
): string {
  const rows: string[] = [];

  rows.push(
    [
      'SEÇÃO',
      'DATA',
      'TIPO',
      'DESCRIÇÃO',
      'CATEGORIA_SAÍDA',
      'PROFISSIONAL',
      'PAGAMENTO',
      'CLIENTE',
      'VALOR_R$',
      'PARTE_SALÃO_R$',
      'REPASSE_R$',
      'LUCRO_PRODUTO_R$',
      'ORIGEM',
    ].join(';')
  );

  for (const tx of transactions) {
    rows.push(
      [
        'CAIXA',
        formatDateBR(tx.date),
        TRANSACTION_TYPE_LABEL[tx.type] ?? tx.type,
        escapeCSVField(tx.description),
        escapeCSVField(
          tx.expenseCategory ? EXPENSE_CATEGORY_LABELS[tx.expenseCategory] : ''
        ),
        escapeCSVField(getProfessionalLabel(tx.professional, professionals)),
        escapeCSVField(PAYMENT_LABELS[tx.paymentMethod] ?? tx.paymentMethod),
        escapeCSVField(tx.clientName ?? ''),
        formatNumberBRForCSV(tx.amount),
        formatNumberBRForCSV(tx.salonShare ?? tx.amount),
        formatNumberBRForCSV(tx.commissionAmount ?? 0),
        formatNumberBRForCSV(tx.profit ?? 0),
        escapeCSVField(tx.source ?? 'balcao'),
      ].join(';')
    );
  }

  if (products.length > 0) {
    rows.push('');
    rows.push(
      ['SEÇÃO', 'PRODUTO', 'CATEGORIA', 'CUSTO_R$', 'VENDA_R$', 'ESTOQUE', 'ESTOQUE_MÍNIMO', 'ATIVO']
        .join(';')
    );
    for (const p of products) {
      rows.push(
        [
          'ESTOQUE',
          escapeCSVField(p.name),
          escapeCSVField(p.category),
          formatNumberBRForCSV(p.costPrice),
          formatNumberBRForCSV(p.salePrice),
          String(p.stock),
          String(p.minStock),
          p.active ? 'Sim' : 'Não',
        ].join(';')
      );
    }
  }

  if (coupons.length > 0) {
    rows.push('');
    rows.push(['SEÇÃO', 'NOME_CLIENTE', 'WHATSAPP', 'ANIVERSÁRIO', 'CADASTRADO_EM'].join(';'));
    for (const c of coupons) {
      rows.push(
        [
          'CUPOM_NATAL',
          escapeCSVField(c.name),
          escapeCSVField(c.whatsapp),
          escapeCSVField(c.birthDate),
          escapeCSVField(c.createdAt.slice(0, 10)),
        ].join(';')
      );
    }
  }

  // BOM UTF-8 para abertura limpa no Excel em português
  return '\uFEFF' + rows.join('\r\n');
}
