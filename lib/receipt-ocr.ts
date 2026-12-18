import type { BudgetCategory } from '@/types/budget';

export interface ParsedReceiptResult {
  amount: number | null;
  merchantName: string | null;
  date: string | null;
  suggestedCategoryId: string | null;
  engine: 'local-ocr' | 'gemini';
  rawTextSnippet?: string;
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  food: [
    'market',
    'grocery',
    'trader joe',
    'whole foods',
    'aldi',
    'costco',
    'walmart',
    'cafe',
    'coffee',
    'starbucks',
    'dunkin',
    'restaurant',
    'pizza',
    'grill',
    'bakery',
    'diner',
    'kitchen',
    'chipotle',
    'sweetgreen',
    'burger',
    'sushi',
    'taco',
    'deli',
    'food',
  ],
  transport: [
    'shell',
    'exxon',
    'chevron',
    'bp',
    'sunoco',
    'fuel',
    'gas',
    'uber',
    'lyft',
    'transit',
    'metro',
    'nj transit',
    'mta',
    'parking',
    'toll',
    'ezpass',
    'train',
    'auto',
  ],
  utilities: [
    'electric',
    'water',
    'con edison',
    'pseg',
    'verizon',
    'comcast',
    'xfinity',
    'at&t',
    't-mobile',
    'internet',
    'utility',
    'power',
    'energy',
  ],
  entertainment: [
    'cinema',
    'amc',
    'regal',
    'theater',
    'theatre',
    'movie',
    'netflix',
    'spotify',
    'ticket',
    'bowling',
    'arcade',
    'bar',
    'pub',
    'brewery',
    'museum',
    'concert',
  ],
  rent: ['rent', 'lease', 'apartment', 'property', 'management', 'housing'],
};

export function matchCategoryFromText(
  text: string,
  categories: Pick<BudgetCategory, 'id' | 'name'>[]
): string | null {
  const lower = text.toLowerCase();

  // 1. Direct category name match
  for (const cat of categories) {
    if (lower.includes(cat.name.toLowerCase())) {
      return cat.id;
    }
  }

  // 2. Keyword match
  for (const cat of categories) {
    const key = cat.name.toLowerCase();
    const keywords = CATEGORY_KEYWORDS[key];
    if (keywords && keywords.some((kw) => lower.includes(kw))) {
      return cat.id;
    }
  }

  return null;
}

export function extractReceiptFieldsFromText(
  rawText: string,
  categories: Pick<BudgetCategory, 'id' | 'name'>[]
): Omit<ParsedReceiptResult, 'engine'> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // 1. Extract Total Amount
  let amount: number | null = null;
  const totalRegex =
    /(?:grand\s*total|amount\s*due|balance\s*due|total\s*due|\btotal\b)[^\d$]{0,12}\$?\s*(\d{1,5}(?:,\d{3})*\.\d{2})/i;

  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (/sub\s*total/i.test(line)) continue;
    const match = line.match(totalRegex);
    if (match) {
      const parsed = parseFloat(match[1].replace(/,/g, ''));
      if (Number.isFinite(parsed) && parsed > 0) {
        amount = Number(parsed.toFixed(2));
        break;
      }
    }
  }

  // Fallback: largest currency-like amount on the receipt
  if (amount === null) {
    const allAmounts: number[] = [];
    const moneyRegex = /\$?\s*(\d{1,4}\.\d{2})\b/g;
    let m: RegExpExecArray | null;
    while ((m = moneyRegex.exec(rawText)) !== null) {
      const val = parseFloat(m[1]);
      if (Number.isFinite(val) && val > 0 && val < 50000) {
        allAmounts.push(val);
      }
    }
    if (allAmounts.length > 0) {
      amount = Number(Math.max(...allAmounts).toFixed(2));
    }
  }

  // 2. Extract Merchant Name (first clean alphabetic line near top)
  let merchantName: string | null = null;
  for (const line of lines.slice(0, 6)) {
    const cleaned = line.replace(/[^a-zA-Z0-9 '&.-]/g, '').trim();
    if (
      cleaned.length >= 3 &&
      /[a-zA-Z]{2,}/.test(cleaned) &&
      !/^(receipt|invoice|welcome|thank you|tel|phone|store|order|#)/i.test(
        cleaned
      )
    ) {
      merchantName = cleaned.slice(0, 48);
      break;
    }
  }

  // 3. Extract Date (YYYY-MM-DD or MM/DD/YYYY or MM/DD/YY)
  let date: string | null = null;
  const isoMatch = rawText.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  const usMatch = rawText.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})\b/);

  if (isoMatch) {
    const [, y, mo, d] = isoMatch;
    const moNum = Number(mo);
    const dNum = Number(d);
    if (moNum >= 1 && moNum <= 12 && dNum >= 1 && dNum <= 31) {
      date = `${y}-${String(moNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
    }
  } else if (usMatch) {
    const [, mo, d, yrRaw] = usMatch;
    const moNum = Number(mo);
    const dNum = Number(d);
    const yr = yrRaw.length === 2 ? `20${yrRaw}` : yrRaw;
    if (moNum >= 1 && moNum <= 12 && dNum >= 1 && dNum <= 31) {
      date = `${yr}-${String(moNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
    }
  }

  const suggestedCategoryId = matchCategoryFromText(
    `${merchantName ?? ''} ${rawText}`,
    categories
  );

  return {
    amount,
    merchantName,
    date,
    suggestedCategoryId,
    rawTextSnippet: lines.slice(0, 4).join(' · '),
  };
}

/**
 * Runs 100% free, zero-API-key client-side OCR using tesseract.js.
 */
export async function parseReceiptLocally(
  file: File,
  categories: Pick<BudgetCategory, 'id' | 'name'>[]
): Promise<ParsedReceiptResult> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  try {
    const {
      data: { text },
    } = await worker.recognize(file);
    const extracted = extractReceiptFieldsFromText(text ?? '', categories);
    return {
      ...extracted,
      engine: 'local-ocr',
    };
  } finally {
    await worker.terminate();
  }
}
