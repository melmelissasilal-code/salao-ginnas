import type { Product, Professional } from './types';

export interface QuickEscovaService {
  id: string;
  label: string;
  shortLabel: string;
  price: number;
}

export const QUICK_ESCOVA_SERVICES: readonly QuickEscovaService[] = [
  { id: 'escova-curto', label: 'Escova Curto', shortLabel: 'Curto', price: 50 },
  { id: 'escova-medio', label: 'Escova Médio', shortLabel: 'Médio', price: 60 },
  { id: 'escova-longo', label: 'Escova Longo', shortLabel: 'Longo', price: 70 },
  {
    id: 'escova-extra',
    label: 'Escova Extra Longo / Volumoso',
    shortLabel: 'Extra Longo',
    price: 80,
  },
];

export const BABYLISS_ADDON_PRICE = 20;

export const FREE_VALUE_SERVICES: readonly string[] = [
  'Manutenção',
  'Inteligente',
  'Botox',
  'Lavar e Secar',
  'Mega Hair',
  'Reposição Cabelo',
  'Luzes',
  "Tratamento L'Oréal",
  'Corte (Fem./Masc.)',
  'Penteados',
  'Coloração',
  'Manicure (sob agendamento)',
];

export function safeNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(/R\$/gi, '').replace(/\s+/g, '');
    if (!cleaned) return fallback;
    // Suporta formato brasileiro (1.250,50) ou simples (60,50 / 60.50)
    const normalized = cleaned.includes(',')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function round2(value: number): number {
  const n = safeNumber(value, 0);
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function safeDivide(numerator: number, denominator: number): number {
  const num = safeNumber(numerator, 0);
  const den = safeNumber(denominator, 0);
  if (den === 0) return 0;
  const result = num / den;
  return Number.isFinite(result) ? result : 0;
}

export function getLocalDateISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return isoDate || '';
  }
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

export function formatBRL(value: number): string {
  const safe = round2(safeNumber(value, 0));
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function calculateServiceTotal(basePrice: number, hasBabyliss: boolean): number {
  const base = Math.max(0, safeNumber(basePrice, 0));
  const addon = hasBabyliss ? BABYLISS_ADDON_PRICE : 0;
  return round2(base + addon);
}

export interface CommissionResult {
  commissionRate: number;
  commissionAmount: number;
  salonShare: number;
}

function normalizeCommissionDesc(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function getDefaultCommissionRate(
  professional: Professional,
  description = '',
  configuredRate?: number
): number {
  const prof = professional.trim().toLowerCase();
  if (prof === 'mary') {
    const normDesc = normalizeCommissionDesc(description);
    const isEscova = /\bescova\b/.test(normDesc);
    const isChemicalOrMega =
      /\b(botox|inteligente|progressiva|luzes|coloracao|cobertura|mega|manutencao|quimica|alisamento|selagem|tratamento)\b/.test(
        normDesc
      );
    if (isEscova && !isChemicalOrMega) {
      return 50;
    }
    return 30;
  }

  return configuredRate !== undefined ? safeNumber(configuredRate, 0) : 0;
}

export function calculateCommission(
  total: number,
  professional: Professional,
  commissionRate?: number,
  description?: string
): CommissionResult {
  const safeTotal = Math.max(0, round2(total));
  const resolvedRate =
    commissionRate !== undefined
      ? safeNumber(commissionRate, 0)
      : getDefaultCommissionRate(professional, description ?? '');

  const clampedRate = Math.min(100, Math.max(0, resolvedRate));
  if (clampedRate === 0) {
    return {
      commissionRate: 0,
      commissionAmount: 0,
      salonShare: safeTotal,
    };
  }

  const commissionAmount = round2((safeTotal * clampedRate) / 100);
  const salonShare = round2(Math.max(0, safeTotal - commissionAmount));

  return {
    commissionRate: clampedRate,
    commissionAmount,
    salonShare,
  };
}

export interface ProductSaleCalculation {
  quantity: number;
  total: number;
  totalCost: number;
  profit: number;
  nextStock: number;
}

export function calculateProductSale(
  product: Pick<Product, 'costPrice' | 'salePrice' | 'stock'>,
  quantity: number
): ProductSaleCalculation {
  const safeQty = Math.max(1, Math.floor(safeNumber(quantity, 1)));
  const unitSale = Math.max(0, safeNumber(product.salePrice, 0));
  const unitCost = Math.max(0, safeNumber(product.costPrice, 0));
  const currentStock = Math.max(0, Math.floor(safeNumber(product.stock, 0)));

  const total = round2(unitSale * safeQty);
  const totalCost = round2(unitCost * safeQty);
  const profit = round2(total - totalCost);
  const nextStock = Math.max(0, currentStock - safeQty);

  return {
    quantity: safeQty,
    total,
    totalCost,
    profit,
    nextStock,
  };
}
