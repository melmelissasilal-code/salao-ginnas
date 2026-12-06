import {
  BABYLISS_ADDON_PRICE,
  getLocalDateISO,
  round2,
  safeNumber,
} from './pricing';
import type {
  ExpenseCategory,
  ParsedDraftItem,
  PaymentMethod,
  Professional,
  TransactionType,
} from './types';

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function generateDraftId(index: number): string {
  return `draft-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

function parseHeaderDate(dayStr: string, monthStr: string, yearStr?: string): string {
  const now = new Date();
  const day = Math.min(31, Math.max(1, Number(dayStr)));
  const month = Math.min(12, Math.max(1, Number(monthStr)));
  let year = now.getFullYear();

  if (yearStr) {
    const parsedYear = Number(yearStr);
    year = parsedYear < 100 ? 2000 + parsedYear : parsedYear;
  }

  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

interface ExtractedWhatsAppLine {
  sender: string;
  body: string;
  dateISO: string;
}

function extractWhatsAppLine(rawLine: string, fallbackDate: string): ExtractedWhatsAppLine {
  const trimmed = rawLine.trim();

  // Formato: [05/12 14:20] Mary: texto  OU  [05/12/2026, 14:20:00] Mary: texto
  const bracketMatch = trimmed.match(
    /^\[(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?,?\s+\d{1,2}:\d{2}(?::\d{2})?\]\s*([^:]+):\s*(.+)$/
  );
  if (bracketMatch) {
    return {
      dateISO: parseHeaderDate(bracketMatch[1], bracketMatch[2], bracketMatch[3]),
      sender: bracketMatch[4].trim(),
      body: bracketMatch[5].trim(),
    };
  }

  // Formato Android export: 05/12/2026 14:20 - Mary: texto
  const dashMatch = trimmed.match(
    /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?,?\s+\d{1,2}:\d{2}(?::\d{2})?\s*-\s*([^:]+):\s*(.+)$/
  );
  if (dashMatch) {
    return {
      dateISO: parseHeaderDate(dashMatch[1], dashMatch[2], dashMatch[3]),
      sender: dashMatch[4].trim(),
      body: dashMatch[5].trim(),
    };
  }

  // Formato simples: Mary: texto
  const senderOnlyMatch = trimmed.match(/^([A-Za-zÀ-ÿ\s().]{2,25}):\s+(.+)$/);
  if (senderOnlyMatch) {
    return {
      dateISO: fallbackDate,
      sender: senderOnlyMatch[1].trim(),
      body: senderOnlyMatch[2].trim(),
    };
  }

  return {
    dateISO: fallbackDate,
    sender: '',
    body: trimmed,
  };
}

function detectTypeAndExpenseCategory(normBody: string): {
  type: TransactionType;
  expenseCategory?: ExpenseCategory;
} {
  if (/\b(bau|caixinha|natal|sorteio)\b/.test(normBody)) {
    return { type: 'bau_natal' };
  }

  const isExpense =
    /\b(saida|paguei|gastei|comprei|compra|conta|retirada|repasse|despesa|pagar|luz|agua|aluguel|internet|energia|boleto)\b/.test(
      normBody
    );

  if (isExpense) {
    let expenseCategory: ExpenseCategory = 'produto_material';
    if (/\b(retirada|pessoal|gina|ginna)\b/.test(normBody)) {
      expenseCategory = 'retirada_pessoal';
    } else if (/\b(cabelo|mega)\b/.test(normBody)) {
      expenseCategory = 'compra_cabelo';
    } else if (/\b(repasse|comissao|manicure|equipe)\b/.test(normBody)) {
      expenseCategory = 'repasse_equipe';
    } else if (/\b(conta|luz|agua|aluguel|internet|energia|boleto|salao)\b/.test(normBody)) {
      expenseCategory = 'conta_salao';
    }
    return { type: 'saida', expenseCategory };
  }

  if (/\b(venda|vendi|produto|shampoo|mascara|oleo|kit)\b/.test(normBody)) {
    return { type: 'entrada_produto' };
  }

  return { type: 'entrada_servico' };
}

function detectProfessional(normSender: string, normBody: string): Professional {
  const combined = `${normSender} ${normBody}`;
  if (/\bmary\b/.test(normSender) || /\bmary\b/.test(normBody)) {
    return 'mary';
  }
  if (/\b(outro|manicure|unha|unhas|pe e mao|pedicure)\b/.test(combined)) {
    return 'outro';
  }
  return 'gina';
}

function detectPaymentMethod(normBody: string): PaymentMethod {
  if (/\b(dinheiro|especie|cash)\b/.test(normBody)) {
    return 'dinheiro';
  }
  if (/\b(cartao|credito|debito|maquininha)\b/.test(normBody)) {
    return 'cartao';
  }
  return 'pix';
}

function parseNumericToken(token: string): number {
  const cleaned = token.replace(/R\$/gi, '').trim();
  if (!cleaned) return 0;
  return safeNumber(cleaned, 0);
}

function extractAmountAndEscovaFallback(normBody: string): {
  amount: number;
  hasBabyliss: boolean;
  fromFallback: boolean;
} {
  const hasBabyliss = /\b(babyliss|prancha|chapinha|ondas)\b/.test(normBody);

  // 1. Somas explícitas: ex. "60+20", "60 + 20", "R$ 60,00 + 20"
  const sumMatch = normBody.match(
    /(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:\+\s*(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?))+/
  );
  if (sumMatch) {
    const parts = sumMatch[0].match(/\d+(?:[.,]\d{1,2})?/g) ?? [];
    const total = parts.reduce((acc, part) => acc + parseNumericToken(part), 0);
    if (total > 0) {
      return { amount: round2(total), hasBabyliss, fromFallback: false };
    }
  }

  // 2. Valor com R$ explícito: ex. "R$ 80" ou "r$80,50"
  const currencyMatch = normBody.match(/r\$\s*(\d+(?:[.,]\d{1,2})?)/);
  if (currencyMatch) {
    const val = parseNumericToken(currencyMatch[1]);
    if (val > 0) {
      return { amount: round2(val), hasBabyliss, fromFallback: false };
    }
  }

  // 3. Números soltos no corpo (ignorando datas/horas tipo 05/12, 14:20, 14h, 8:30)
  const sanitizedForNumbers = normBody
    .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, ' ')
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ')
    .replace(/\b\d{1,2}\s*h(?:\d{2})?\b/gi, ' ');

  const numberMatches = sanitizedForNumbers.match(/\b\d+(?:[.,]\d{1,2})?\b/g);
  if (numberMatches && numberMatches.length > 0) {
    const validNumbers = numberMatches
      .map((token) => parseNumericToken(token))
      .filter((n) => n > 0 && n < 50000);

    if (validNumbers.length > 0) {
      const sum = validNumbers.reduce((acc, n) => acc + n, 0);
      return { amount: round2(sum), hasBabyliss, fromFallback: false };
    }
  }

  // 4. Inferência pela tabela de escovas
  if (/\bescova\b/.test(normBody) || /\b(curto|medio|longo|extra|volumoso)\b/.test(normBody)) {
    let base = 0;
    if (/\b(extra\s*longo|volumoso|extralongo)\b/.test(normBody)) {
      base = 80;
    } else if (/\blongo\b/.test(normBody)) {
      base = 70;
    } else if (/\bmedio\b/.test(normBody)) {
      base = 60;
    } else if (/\bcurto\b/.test(normBody)) {
      base = 50;
    }

    if (base > 0) {
      const total = base + (hasBabyliss ? BABYLISS_ADDON_PRICE : 0);
      return { amount: round2(total), hasBabyliss, fromFallback: true };
    }
  }

  return { amount: 0, hasBabyliss, fromFallback: true };
}

function buildCleanDescription(rawBody: string): string {
  const cleaned = rawBody
    .replace(/[✅☑️✔️]/g, '')
    .replace(/\b(pix|dinheiro|especie|cartao|credito|debito)\b/gi, '')
    .replace(/r\$\s*\d+(?:[.,]\d{1,2})?/gi, '')
    .replace(/\b\d+(?:[.,]\d{1,2})?(?:\s*\+\s*\d+(?:[.,]\d{1,2})?)+\b/g, '')
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, '')
    .replace(/\b\d{1,2}\s*h(?:\d{2})?\b/gi, '')
    .replace(/\bok\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[-–—,:]+|[-–—,:]+$/g, '')
    .trim();

  if (!cleaned) return rawBody.trim();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function matchDateBlockHeader(line: string): string | null {
  const norm = normalizeText(line).replace(/[,:-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const match = norm.match(
    /^(?:(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira)?(?:\s+dia)?|dia)\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/
  );
  if (!match) return null;
  return parseHeaderDate(match[1], match[2], match[3]);
}

export function parseWhatsAppMessages(
  rawText: string,
  fallbackDate: string = getLocalDateISO()
): ParsedDraftItem[] {
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    // Ignora mensagens de sistema e avisos de ausência/cancelamento do WhatsApp
    .filter(
      (line) =>
        !/as mensagens.*criptografadas/i.test(line) &&
        !/entrou usando o link/i.test(line) &&
        !/mídia oculta/i.test(line) &&
        !/mensagem apagada/i.test(line) &&
        !/\b(n[aã]o vem|desmarcou|cancelou)\b/i.test(line)
    );

  let currentBlockDate = fallbackDate;
  const results: ParsedDraftItem[] = [];

  lines.forEach((rawLine, index) => {
    const headerDate = matchDateBlockHeader(rawLine);
    if (headerDate) {
      currentBlockDate = headerDate;
      return;
    }

    const extracted = extractWhatsAppLine(rawLine, currentBlockDate);
    const normSender = normalizeText(extracted.sender);
    const normBody = normalizeText(extracted.body);

    const { type, expenseCategory } = detectTypeAndExpenseCategory(normBody);
    const professional = detectProfessional(normSender, normBody);
    const paymentMethod = detectPaymentMethod(normBody);
    const { amount, hasBabyliss, fromFallback } = extractAmountAndEscovaFallback(normBody);

    const confidence: ParsedDraftItem['confidence'] =
      amount <= 0 ? 'revisar' : fromFallback ? 'media' : 'alta';

    results.push({
      id: generateDraftId(index),
      rawLine,
      date: extracted.dateISO,
      type,
      description: buildCleanDescription(extracted.body),
      amount,
      professional,
      paymentMethod,
      hasBabyliss,
      expenseCategory,
      confidence,
    });
  });

  return results;
}
