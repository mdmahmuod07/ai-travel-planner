import React from 'react';
import { Sparkles, Calendar, MapPin, Wallet, Sliders } from 'lucide-react';
import { formatCurrencyValue } from './CurrencySelector';

const STEPS = [
  {
    icon: MapPin,
    accent: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
    title: '1. Search Any City',
    desc: 'Type any city or town worldwide with smart coordinates'
  },
  {
    icon: Wallet,
    accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
    title: '2. Set Budget & Food Rules',
    desc: 'Pick any budget total, currency & strict dietary tags'
  },
  {
    icon: Sliders,
    accent: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30',
    title: '3. Customize Live',
    desc: 'Adjust days, pace, map routes, weather & packing checklists'
  }
];

export default function PresetBar({ presets, onSelect }) {
  return (
    <div className="mb-8 print:hidden space-y-6">
      {/* Friendly 3-Step Getting Started Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {STEPS.map((st) => {
          const Icon = st.icon;
          return (
            <div
              key={st.title}
              className="p-3.5 rounded-2xl bg-slate-800/60 border border-white/10 flex items-start gap-3 shadow-sm"
            >
              <div className={`p-2 rounded-xl border shrink-0 ${st.accent}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-100">{st.title}</h3>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{st.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      {presets && presets.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-300">Quick Start Presets</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {presets.map((preset, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => onSelect(preset)}
                className="p-3.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 hover:border-sky-500/50 hover:-translate-y-0.5 text-left transition-all duration-200 group shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20">
                      {preset.travel_style || preset.budget}
                    </span>
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {preset.duration_days} Days
                    </span>
                  </div>
                  <h4 className="font-semibold text-slate-100 group-hover:text-sky-400 transition text-sm">
                    {preset.title}
                  </h4>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-700/50 flex items-center justify-between text-xs">
                  <span className="text-slate-400 text-[11px] truncate">{preset.companions}</span>
                  {preset.target_budget && (
                    <span className="text-emerald-400 font-bold text-xs">
                      {formatCurrencyValue(preset.target_budget, preset.currency || 'INR')}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
