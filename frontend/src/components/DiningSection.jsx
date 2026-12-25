import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Utensils, ExternalLink } from 'lucide-react';

const FILTER_PILLS = ['All', 'Breakfast', 'Lunch', 'Dinner', 'Veg Only'];

export default function DiningSection({ dining, destination = '' }) {
  const [mealFilter, setMealFilter] = useState('All');

  const filteredDining = useMemo(() => {
    if (!dining || dining.length === 0) return [];
    if (mealFilter === 'All') return dining;
    if (mealFilter === 'Veg Only') {
      return dining.filter((item) => {
        const tags = (item.dietary_friendly || []).map((t) => String(t).toLowerCase());
        return tags.some((t) => t.includes('veg') || t.includes('vegan') || t.includes('plant')) &&
          !tags.some((t) => t.includes('non-vegetarian') || t === 'meat');
      });
    }
    const target = mealFilter.toLowerCase();
    return dining.filter((item) => String(item.meal_type || '').toLowerCase().includes(target));
  }, [dining, mealFilter]);

  if (!dining || dining.length === 0) return null;

  return (
    <motion.section
      id="dining-section"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="scroll-mt-28 bg-slate-900/75 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl mb-8 print:bg-white print:border-slate-300 print:text-slate-900 print:break-inside-avoid"
    >
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-bold text-white print:text-slate-900 flex items-center gap-2">
            <Utensils className="w-5 h-5 text-rose-400 print:text-rose-600" /> Dining &amp; Culinary Highlights
          </h3>
          <p className="text-xs text-slate-300 print:text-slate-600 mt-0.5">
            Authentic ward-based eateries with verified dietary tags.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/75 p-1 rounded-xl border border-white/10 print:hidden">
          {FILTER_PILLS.map((pill) => {
            const active = mealFilter === pill;
            return (
              <button
                type="button"
                key={pill}
                onClick={() => setMealFilter(pill)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                  active
                    ? 'bg-rose-500/25 text-rose-200 border border-rose-400/40 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent'
                }`}
              >
                {pill}
              </button>
            );
          })}
        </div>
      </div>

      {filteredDining.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDining.map((item, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl bg-slate-950/60 border border-white/10 hover:border-rose-400/35 hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 flex flex-col justify-between print:bg-slate-50 print:border-slate-200 print:transform-none print:shadow-none"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-1">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name} ${item.neighborhood || ''} ${destination}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Open ${item.name} in Google Maps`}
                    className="text-sm font-bold text-white print:text-slate-900 hover:text-sky-300 hover:underline inline-flex items-center gap-1.5 transition"
                  >
                    <span>{item.name}</span>
                    <ExternalLink className="w-3 h-3 text-sky-400 opacity-70 print:hidden shrink-0" />
                  </a>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-white/10 shrink-0 print:bg-white print:border-slate-300 print:text-slate-800">
                    {item.price_range}
                  </span>
                </div>
                <p className="text-xs text-rose-300 print:text-rose-600 font-medium mb-2">
                  {item.cuisine} • <span className="text-slate-300 print:text-slate-600">{item.neighborhood}</span>
                </p>

                <div className="p-2.5 rounded-lg bg-slate-900/90 border border-white/10 mb-3 print:bg-white print:border-slate-200">
                  <span className="text-[11px] uppercase tracking-wider text-slate-300 print:text-slate-500 font-semibold block mb-0.5">Must-Try Specialty</span>
                  <span className="text-xs text-slate-100 print:text-slate-800 font-medium">{item.must_try_dish}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10 print:border-slate-200 text-xs">
                <span className="text-slate-300 print:text-slate-600">Meal: <strong className="text-slate-100 print:text-slate-800">{item.meal_type}</strong></span>
                {item.dietary_friendly && item.dietary_friendly.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {item.dietary_friendly.map((d, i) => {
                      const isMeat = ['non-vegetarian', 'meat'].includes(d.toLowerCase());
                      return (
                        <span
                          key={i}
                          className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${
                            isMeat
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/25 print:bg-rose-50 print:text-rose-800'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25 print:bg-emerald-50 print:text-emerald-800'
                          }`}
                        >
                          {d}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 text-xs text-slate-300 flex items-center justify-between">
          <span>No eateries match &ldquo;{mealFilter}&rdquo;.</span>
          <button
            type="button"
            onClick={() => setMealFilter('All')}
            className="text-sky-300 hover:underline font-semibold"
          >
            Show all
          </button>
        </div>
      )}
    </motion.section>
  );
}
