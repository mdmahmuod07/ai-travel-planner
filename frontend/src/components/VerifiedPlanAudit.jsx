import React, { useMemo } from 'react';
import { ShieldCheck, Cpu, CheckCircle2, AlertTriangle, Wallet, Utensils, MapPin } from 'lucide-react';
import { computeLivePlanAudit } from '../utils/geoUtils';
import { formatCurrencyValue } from './CurrencySelector';

export default function VerifiedPlanAudit({ plan }) {
  const audit = useMemo(() => computeLivePlanAudit(plan), [plan]);

  if (!audit) return null;

  const isUniqueOk =
    audit.duplicateCount === 0 &&
    audit.totalSlots > 0 &&
    audit.totalSlots >= (audit.requestedSlots || audit.totalSlots);
  const isBudgetExact = audit.budgetDrift <= 1 && audit.activitiesWithinCap;
  const isDietOk = audit.dietaryConflicts === 0;
  const isCoordsOk = audit.validCoordsCount === audit.totalSlots;
  const isHybrid = audit.executionMode.toLowerCase().includes('hybrid');

  return (
    <div className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-4 mb-6 shadow-lg print:bg-white print:border-slate-300 print:shadow-none print:break-inside-avoid">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 mb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 print:text-emerald-700 shrink-0" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300 print:text-emerald-800">
            Verified Plan Audit (Live Guardrail Checks)
          </span>
        </div>

        {/* Execution Mode Badge */}
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border self-start md:self-auto ${
            isHybrid
              ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30 print:bg-indigo-50 print:text-indigo-800'
              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 print:bg-emerald-50 print:text-emerald-800'
          }`}
        >
          <Cpu className="w-3.5 h-3.5 shrink-0" />
          <span>{audit.executionMode}</span>
        </div>
      </div>

      {/* Live Computed Checks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        {/* 1. Unique Venues Check */}
        <div
          className={`px-3 py-2 rounded-xl border flex items-start gap-2 ${
            isUniqueOk
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200 print:bg-emerald-50 print:text-emerald-900'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-200 print:bg-amber-50 print:text-amber-900'
          }`}
        >
          {isUniqueOk ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 print:text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="text-[10px] uppercase tracking-wider font-bold opacity-80">Unique Venues Check</div>
            <div className="font-bold mt-0.5">
              {audit.uniqueVenues} / {audit.totalSlots} unique ({audit.duplicateCount} duplicates)
            </div>
            {audit.requestedSlots > audit.totalSlots && (
              <div className="text-[10px] text-amber-300 mt-0.5 font-semibold">
                {audit.totalSlots} of {audit.requestedSlots} requested — max unique venues available
              </div>
            )}
          </div>
        </div>

        {/* 2. Budget Math Check */}
        <div
          className={`px-3 py-2 rounded-xl border flex items-start gap-2 ${
            isBudgetExact
              ? 'bg-sky-500/10 border-sky-500/20 text-sky-200 print:bg-sky-50 print:text-sky-900'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-200 print:bg-amber-50 print:text-amber-900'
          }`}
        >
          <Wallet className="w-4 h-4 text-sky-400 print:text-sky-700 shrink-0 mt-0.5" />
          <div>
            <div className="text-[10px] uppercase tracking-wider font-bold opacity-80">Budget Math Check</div>
            <div className="font-bold mt-0.5">
              {formatCurrencyValue(audit.totalEstimated, audit.currency)} == Target{' '}
              {formatCurrencyValue(audit.targetBudget, audit.currency)} ({formatCurrencyValue(audit.budgetDrift, audit.currency)} drift)
            </div>
            <div className="text-[10px] opacity-80 mt-0.5">
              Slots sum: {formatCurrencyValue(audit.activitiesSum, audit.currency)} /{' '}
              {formatCurrencyValue(audit.activitiesCap, audit.currency)} cap
            </div>
          </div>
        </div>

        {/* 3. Dietary Rule Check */}
        <div
          className={`px-3 py-2 rounded-xl border flex items-start gap-2 ${
            isDietOk
              ? 'bg-purple-500/10 border-purple-500/20 text-purple-200 print:bg-purple-50 print:text-purple-900'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-200 print:bg-rose-50 print:text-rose-900'
          }`}
        >
          <Utensils className="w-4 h-4 text-purple-400 print:text-purple-700 shrink-0 mt-0.5" />
          <div>
            <div className="text-[10px] uppercase tracking-wider font-bold opacity-80">Dietary Rule Check</div>
            <div className="font-bold mt-0.5">
              {audit.nonVegFlagged} non-veg flagged • {audit.dietaryConflicts} conflicts
            </div>
          </div>
        </div>

        {/* 4. Coordinate Verification */}
        <div
          className={`px-3 py-2 rounded-xl border flex items-start gap-2 ${
            isCoordsOk
              ? 'bg-slate-800/80 border-slate-700 text-slate-200 print:bg-slate-50 print:text-slate-900'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-200 print:bg-amber-50 print:text-amber-900'
          }`}
        >
          <MapPin className="w-4 h-4 text-emerald-400 print:text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <div className="text-[10px] uppercase tracking-wider font-bold opacity-80">Verified Map Pins</div>
            <div className="font-bold mt-0.5">
              {audit.validCoordsCount} / {audit.totalSlots} finite (lat, lng)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
