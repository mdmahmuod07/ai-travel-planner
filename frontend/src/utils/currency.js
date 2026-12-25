// Currency conversion rates and formatting utilities (INR Indian digit grouping + global symbols)

export const CURRENCY_RATES = {
  INR: { symbol: '₹', rate: 1.0, baseToUsd: 1 / 84.0, label: 'INR (₹)' },
  USD: { symbol: '$', rate: 1 / 84.0, baseToUsd: 1.0, label: 'USD ($)' },
  EUR: { symbol: '€', rate: 0.92 / 84.0, baseToUsd: 0.92, label: 'EUR (€)' },
  GBP: { symbol: '£', rate: 0.78 / 84.0, baseToUsd: 0.78, label: 'GBP (£)' },
  JPY: { symbol: '¥', rate: 155.0 / 84.0, baseToUsd: 155.0, label: 'JPY (¥)' },
  TRY: { symbol: '₺', rate: 35.0 / 84.0, baseToUsd: 35.0, label: 'TRY (₺)' },
  AUD: { symbol: 'A$', rate: 1.52 / 84.0, baseToUsd: 1.52, label: 'AUD (A$)' },
  CAD: { symbol: 'C$', rate: 1.38 / 84.0, baseToUsd: 1.38, label: 'CAD (C$)' }
};

export function formatCurrencyValue(amount, currencyCode = 'INR') {
  if (amount === undefined || amount === null) return '';
  const num = typeof amount === 'number' ? amount : parseFloat(String(amount).replace(/[^0-9.-]+/g, ''));
  if (isNaN(num)) return String(amount);

  const code = (currencyCode || 'INR').toUpperCase();
  if (code === 'INR') {
    return '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(num));
  }
  const curr = CURRENCY_RATES[code] || CURRENCY_RATES.USD;
  return `${curr.symbol}${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(num))}`;
}

const SYMBOL_TO_CURRENCY = [
  { prefix: 'A$', code: 'AUD', regex: /A\$\s*([\d,]+(?:\.\d+)?)/g },
  { prefix: 'C$', code: 'CAD', regex: /C\$\s*([\d,]+(?:\.\d+)?)/g },
  { prefix: '₹', code: 'INR', regex: /₹\s*([\d,]+(?:\.\d+)?)/g },
  { prefix: '$', code: 'USD', regex: /\$\s*([\d,]+(?:\.\d+)?)/g },
  { prefix: '€', code: 'EUR', regex: /€\s*([\d,]+(?:\.\d+)?)/g },
  { prefix: '£', code: 'GBP', regex: /£\s*([\d,]+(?:\.\d+)?)/g },
  { prefix: '¥', code: 'JPY', regex: /¥\s*([\d,]+(?:\.\d+)?)/g },
  { prefix: '₺', code: 'TRY', regex: /₺\s*([\d,]+(?:\.\d+)?)/g }
];

export function convertCurrencyNumeric(amount, fromCurrency = 'INR', toCurrency = 'INR') {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  const from = (fromCurrency || 'INR').toUpperCase();
  const to = (toCurrency || 'INR').toUpperCase();
  if (from === to) return num;
  const fromRate = (CURRENCY_RATES[from] || CURRENCY_RATES.INR).rate;
  const toRate = (CURRENCY_RATES[to] || CURRENCY_RATES.INR).rate;
  const inInr = num / fromRate;
  return inInr * toRate;
}

/**
 * Single source of truth for stay tier classification across TravelForm, BudgetCard, WhatIfBar & Engine.
 * Uses nightly lodging cost (lodgingAmount / max(1, days - 1)) converted to INR equivalents:
 *   <= ₹6,500/night -> 'budget'
 *   >= ₹25,000/night -> 'luxury'
 *   otherwise -> 'moderate'
 */
export function computeStayTier(lodgingAmount, days = 5, currency = 'INR') {
  const nights = Math.max(1, (Number(days) || 1) - 1);
  const perNight = (Number(lodgingAmount) || 0) / nights;
  const inrNightly = convertCurrencyNumeric(perNight, currency, 'INR');
  if (inrNightly <= 6500) return 'budget';
  if (inrNightly >= 25000) return 'luxury';
  return 'moderate';
}

export function convertAmount(text, targetCurrency = 'INR') {
  if (!text || typeof text !== 'string') return text;
  const target = (targetCurrency || 'INR').toUpperCase();

  for (const entry of SYMBOL_TO_CURRENCY) {
    if (text.includes(entry.prefix)) {
      entry.regex.lastIndex = 0;
      return text.replace(entry.regex, (match, numStr) => {
        const val = parseFloat(numStr.replace(/,/g, ''));
        if (isNaN(val)) return match;
        if (entry.code === target) {
          return formatCurrencyValue(val, target);
        }
        return formatCurrencyValue(convertCurrencyNumeric(val, entry.code, target), target);
      });
    }
  }

  const cleanNum = parseFloat(text.replace(/,/g, ''));
  if (!isNaN(cleanNum) && /^\s*[\d,]+(?:\.\d+)?\s*$/.test(text)) {
    return formatCurrencyValue(cleanNum, target);
  }

  return text;
}
