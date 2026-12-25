import React from 'react';
import { Coins } from 'lucide-react';
import {
  CURRENCY_RATES,
  formatCurrencyValue,
  convertCurrencyNumeric,
  convertAmount,
  computeStayTier
} from '../utils/currency';

export {
  CURRENCY_RATES,
  formatCurrencyValue,
  convertCurrencyNumeric,
  convertAmount,
  computeStayTier
};

export default function CurrencySelector({ currentCurrency = 'INR', onCurrencyChange }) {
  return (
    <div className="flex items-center gap-2 bg-slate-900 border border-slate-700/80 px-3 py-1.5 rounded-xl print:hidden">
      <Coins className="w-4 h-4 text-emerald-400" />
      <span className="text-xs font-semibold text-slate-400">Currency:</span>
      <select
        value={currentCurrency}
        onChange={(e) => onCurrencyChange(e.target.value)}
        className="bg-transparent text-xs font-bold text-emerald-400 focus:outline-none cursor-pointer"
        aria-label="Select display currency"
      >
        {Object.keys(CURRENCY_RATES).map((code) => (
          <option key={code} value={code} className="bg-slate-900 text-slate-200">
            {CURRENCY_RATES[code].label}
          </option>
        ))}
      </select>
    </div>
  );
}
