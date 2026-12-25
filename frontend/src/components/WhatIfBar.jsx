import React from 'react';
import {
  Sliders,
  RotateCcw,
  Wallet,
  Calendar,
  Gauge,
  Hotel,
  AlertCircle,
  Zap
} from 'lucide-react';
import { formatCurrencyValue, computeStayTier } from './CurrencySelector';
import { getBudgetSliderConfig } from '../utils/whatIfEngine';

const PACE_OPTIONS = [
  { id: 'relaxed', label: 'Relaxed', sub: '2/day' },
  { id: 'balanced', label: 'Balanced', sub: '3/day' },
  { id: 'packed', label: 'Packed', sub: '4/day' }
];

const TIER_BADGES = {
  budget: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  moderate: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  luxury: 'bg-amber-500/15 text-amber-300 border-amber-500/30'
};

export default function WhatIfBar({
  budget,
  baselineBudget,
  currency = 'INR',
  durationDays,
  baselineDuration,
  pace = 'balanced',
  isModified = false,
  simMeta = null,
  onBudgetChange,
  onDurationChange,
  onPaceChange,
  onReset
}) {
  const sliderCfg = getBudgetSliderConfig(currency, budget, baselineBudget);
  const safeBudget = Math.min(sliderCfg.max, Math.max(sliderCfg.min, budget || sliderCfg.min));

  const pctDiff =
    baselineBudget && baselineBudget > 0
      ? Math.round(((safeBudget - baselineBudget) / baselineBudget) * 100)
      : 0;

  const nights = Math.max(1, (durationDays || 1) - 1);
  const approxLodging = Math.round(safeBudget * 0.4);
  const activeTier =
    simMeta?.activeTier || computeStayTier(approxLodging, durationDays || 1, currency);
  const perNight = simMeta?.perNight ?? Math.round(approxLodging / nights);
  const breakdown = simMeta?.budgetBreakdownNumeric || {
    accommodation: approxLodging,
    dining: Math.round(safeBudget * 0.25),
    activities: Math.round(safeBudget * 0.15),
    transit: Math.round(safeBudget * 0.1),
    misc:
      safeBudget -
      (approxLodging +
        Math.round(safeBudget * 0.25) +
        Math.round(safeBudget * 0.15) +
        Math.round(safeBudget * 0.1))
  };

  return (
    <div className="bg-gradient-to-br from-slate-900/95 via-slate-900 to-indigo-950/50 border border-sky-500/30 rounded-2xl p-4 sm:p-5 mb-6 shadow-xl print:hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400">
            <Sliders className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white tracking-tight">
                Real-Time What-If Simulator
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Instant Client Math • 0 Tokens
              </span>
              {isModified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-400/40">
                  <Zap className="w-2.5 h-2.5" /> Live Updated
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              Drag budget, trip duration, or pace—hotel tiers, route distances &amp; guardrails recalculate live while preserving locked stops.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          disabled={!isModified}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 text-xs font-semibold border border-slate-700 transition self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset to Generated Plan
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Budget Slider */}
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <label htmlFor="whatif-budget" className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              Total Budget
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-extrabold text-emerald-400 font-mono">
                {formatCurrencyValue(safeBudget, currency)}
              </span>
              {pctDiff !== 0 && (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                    pctDiff > 0 ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {pctDiff > 0 ? `+${pctDiff}%` : `${pctDiff}%`}
                </span>
              )}
            </div>
          </div>

          <input
            id="whatif-budget"
            type="range"
            min={sliderCfg.min}
            max={sliderCfg.max}
            step={sliderCfg.step}
            value={safeBudget}
            onChange={(e) => onBudgetChange(Number(e.target.value))}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
          />

          <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1.5">
            <span>{formatCurrencyValue(sliderCfg.min, currency)}</span>
            <span className="text-slate-400">
              {formatCurrencyValue(Math.round(safeBudget / Math.max(1, durationDays)), currency)}/day
            </span>
            <span>{formatCurrencyValue(sliderCfg.max, currency)}</span>
          </div>
        </div>

        {/* 2. Duration Slider */}
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <label htmlFor="whatif-duration" className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-sky-400" />
              Trip Duration
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-extrabold text-sky-400 font-mono">
                {durationDays} {durationDays === 1 ? 'Day' : 'Days'}
              </span>
              <span className="text-[10px] text-slate-400">
                ({nights} {nights === 1 ? 'night' : 'nights'})
              </span>
              {baselineDuration && durationDays !== baselineDuration && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                  base {baselineDuration}d
                </span>
              )}
            </div>
          </div>

          <input
            id="whatif-duration"
            type="range"
            min="1"
            max="15"
            step="1"
            value={durationDays}
            onChange={(e) => onDurationChange(parseInt(e.target.value, 10))}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
          />

          <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1.5">
            <span>1 day</span>
            <span className="text-slate-400">
              {simMeta ? `${simMeta.uniqueVenues} unique stops` : 'Unique stops preserved'}
            </span>
            <span>15 days</span>
          </div>
        </div>

        {/* 3. Pace Selector */}
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-indigo-400" />
              Daily Pace
            </span>
            <span
              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                TIER_BADGES[activeTier] || TIER_BADGES.moderate
              }`}
            >
              <Hotel className="w-3 h-3" /> {activeTier} stay tier
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
            {PACE_OPTIONS.map((opt) => {
              const active = pace === opt.id;
              return (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => onPaceChange(opt.id)}
                  className={`py-1.5 px-2 rounded-lg text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                    active
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                  }`}
                >
                  <div className="text-xs font-bold leading-tight">{opt.label}</div>
                  <div className={`text-[10px] ${active ? 'text-indigo-200' : 'text-slate-500'}`}>
                    {opt.sub}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Allocation & Simulation Summary Strip */}
      <div className="mt-3.5 px-3.5 py-2.5 rounded-xl bg-slate-950/85 border border-slate-800/90 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-300">
          <span>
            <strong className="text-sky-300">Lodging:</strong>{' '}
            {formatCurrencyValue(breakdown.accommodation, currency)}
          </span>
          <span className="text-slate-600">•</span>
          <span>
            <strong className="text-emerald-300">Dining:</strong>{' '}
            {formatCurrencyValue(breakdown.dining, currency)}
          </span>
          <span className="text-slate-600">•</span>
          <span>
            <strong className="text-indigo-300">Activities:</strong>{' '}
            {formatCurrencyValue(breakdown.activities, currency)}
          </span>
          <span className="text-slate-600">•</span>
          <span>
            <strong className="text-amber-300">Transit:</strong>{' '}
            {formatCurrencyValue(breakdown.transit, currency)}
          </span>
          <span className="text-slate-600">•</span>
          <span>
            <strong className="text-purple-300">Misc:</strong>{' '}
            {formatCurrencyValue(breakdown.misc, currency)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700/80 text-slate-200 font-semibold">
            {formatCurrencyValue(perNight, currency)}/night
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700/80 text-slate-200 font-semibold">
            {simMeta ? `${simMeta.totalSlots} total stops` : `${(durationDays || 1) * 3} stops`}
          </span>
        </div>
      </div>

      {/* Honest Simulation Notices */}
      {simMeta && (simMeta.isPoolShort || simMeta.catalogExhaustedDays > 0 || simMeta.unplacedLockedCount > 0) && (
        <div className="mt-3 px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-[11px] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            {(simMeta.isPoolShort || simMeta.catalogExhaustedDays > 0) && (
              <p>
                <strong>Unique Venues Cap:</strong> {simMeta.totalSlots} of{' '}
                {simMeta.requestedSlots || simMeta.totalSlots} requested — max unique venues available (no duplicates inserted).
              </p>
            )}
            {simMeta.unplacedLockedCount > 0 && (
              <p>
                <strong>Locked Stops Overflow:</strong> {simMeta.unplacedLockedCount} locked stop(s) from trimmed days could not fit because all kept slots are already locked.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
