import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Hotel, Star, MapPin, ShieldCheck, Wallet, Users, ExternalLink, Minus, Plus } from 'lucide-react';
import { convertAmount, formatCurrencyValue } from './CurrencySelector';
import { parseCurrencyNumeric } from '../utils/geoUtils';

export default function BudgetCard({
  budget,
  accommodations,
  currency = 'INR',
  destination = '',
  defaultTravelers = 2
}) {
  const safeDefault = Math.max(1, Math.min(12, Number(defaultTravelers) || 2));
  const [travelers, setTravelers] = useState(safeDefault);

  useEffect(() => {
    setTravelers(safeDefault);
  }, [safeDefault]);

  if (!budget && (!accommodations || accommodations.length === 0)) return null;

  const totalConvertedStr = budget ? convertAmount(budget.total_estimated, currency) : '';
  const totalNumeric = budget ? parseCurrencyNumeric(totalConvertedStr) : 0;
  const perPersonAmount = travelers > 0 ? Math.round(totalNumeric / travelers) : 0;

  return (
    <motion.section
      id="budget-section"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="scroll-mt-28 grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8 print:break-inside-avoid"
    >
      {/* Budget Breakdown Summary */}
      {budget && (
        <div className="bg-slate-900/75 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl flex flex-col justify-between print:bg-white print:border-slate-300 print:text-slate-900">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-white print:text-slate-900 flex items-center gap-2">
                <Wallet className="w-5 h-5 text-emerald-400 print:text-emerald-600" /> Estimated Budget
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 print:text-emerald-700 border border-emerald-500/25 print:border-emerald-300">
                {currency} Projection
              </span>
            </div>

            <div className="space-y-3.5 text-xs mb-6">
              {[
                { label: 'Lodging & Accommodation', raw: budget.accommodation, bar: 'bg-sky-500' },
                { label: 'Food & Local Dining', raw: budget.dining, bar: 'bg-emerald-500' },
                { label: 'Activities & Attractions', raw: budget.activities_and_tours, bar: 'bg-indigo-500' },
                { label: 'Local Transit & Metro', raw: budget.local_transport, bar: 'bg-amber-500' },
                { label: 'Emergency & Shopping', raw: budget.miscellaneous, bar: 'bg-purple-500' }
              ].map((row) => {
                const convertedStr = convertAmount(row.raw, currency);
                const valNum = parseCurrencyNumeric(convertedStr);
                const pct = totalNumeric > 0 ? Math.min(100, Math.round((valNum / totalNumeric) * 100)) : 0;
                return (
                  <div key={row.label} className="pb-2 border-b border-white/10 print:border-slate-200">
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-slate-300 print:text-slate-600">{row.label}</span>
                      <div className="flex items-center gap-2">
                        {totalNumeric > 0 && (
                          <span className="text-[10px] font-bold text-slate-400 print:text-slate-500 font-mono">
                            {pct}%
                          </span>
                        )}
                        <span className="font-semibold text-slate-100 print:text-slate-900">{convertedStr}</span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800/90 print:bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.bar} transition-all duration-300`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="bg-slate-950/80 p-4 rounded-xl border border-white/10 print:bg-slate-100 print:border-slate-300 mb-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-300 print:text-slate-600 uppercase tracking-wider">Total Estimated Trip Cost</span>
                <span className="text-xl font-extrabold text-emerald-400 print:text-emerald-700">{totalConvertedStr}</span>
              </div>

              {totalNumeric > 0 && (
                <div className="mt-2.5 pt-2.5 border-t border-white/10 print:border-slate-300 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-300 print:text-slate-700">
                    <Users className="w-3.5 h-3.5 text-sky-400 print:text-sky-600 shrink-0" />
                    <span className="font-medium">Per Person ({travelers}):</span>
                    <div className="inline-flex items-center gap-1 ml-1 bg-slate-900 rounded-md border border-white/10 px-1 py-0.5 print:hidden">
                      <button
                        type="button"
                        onClick={() => setTravelers((n) => Math.max(1, n - 1))}
                        aria-label="Decrease travelers"
                        className="p-0.5 text-slate-300 hover:text-white disabled:opacity-35"
                        disabled={travelers <= 1}
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTravelers((n) => Math.min(12, n + 1))}
                        aria-label="Increase travelers"
                        className="p-0.5 text-slate-300 hover:text-white disabled:opacity-35"
                        disabled={travelers >= 12}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <span className="font-bold text-sky-300 print:text-sky-700 font-mono">
                    {formatCurrencyValue(perPersonAmount, currency)}
                  </span>
                </div>
              )}
            </div>

            {budget.saving_tips && budget.saving_tips.length > 0 && (
              <div className="text-[11px] text-slate-300 print:text-slate-600 space-y-1">
                <span className="font-semibold text-slate-200 print:text-slate-700 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 print:text-emerald-600" /> Budget Optimization:
                </span>
                <p className="line-clamp-2">{budget.saving_tips[0]}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Accommodations List */}
      {accommodations && accommodations.length > 0 && (
        <div className="lg:col-span-2 bg-slate-900/75 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl print:bg-white print:border-slate-300">
          <h3 className="text-lg font-bold text-white print:text-slate-900 flex items-center gap-2 mb-4">
            <Hotel className="w-5 h-5 text-sky-400 print:text-sky-600" /> Recommended Stay Options
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {accommodations.map((hotel, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-slate-950/60 border border-white/10 hover:border-sky-400/40 hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 flex flex-col justify-between print:bg-slate-50 print:border-slate-200 print:transform-none print:shadow-none"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h4 className="text-sm font-bold text-white print:text-slate-900 leading-snug">{hotel.name}</h4>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 print:text-amber-800 border border-amber-500/25 print:border-amber-300 flex items-center gap-1 shrink-0">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {hotel.rating}
                    </span>
                  </div>
                  <p className="text-xs text-sky-300 print:text-sky-600 font-medium flex items-center gap-1 mb-2">
                    <MapPin className="w-3 h-3 shrink-0" /> {hotel.neighborhood} • <span className="text-slate-300 print:text-slate-600">{hotel.type}</span>
                  </p>
                  <p className="text-xs text-slate-300 print:text-slate-700 mb-3">{hotel.why_recommended}</p>
                </div>

                <div className="pt-2 border-t border-white/10 print:border-slate-200 flex items-center justify-between gap-2">
                  <a
                    href={`https://www.google.com/travel/hotels?q=${encodeURIComponent(`${hotel.name} ${destination}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 hover:text-sky-200 underline print:hidden"
                    title={`Search availability for ${hotel.name} on Google Hotels`}
                  >
                    <ExternalLink className="w-3 h-3" /> Check Stays
                  </a>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <span className="text-xs text-slate-300 print:text-slate-600">Est. Price:</span>
                    <span className="text-xs font-bold text-emerald-400 print:text-emerald-700">{convertAmount(hotel.price_per_night, currency)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.section>
  );
}
