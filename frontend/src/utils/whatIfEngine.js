// Pure, deterministic client-side What-If simulator engine (zero LLM calls)
import { formatCurrencyValue, computeStayTier } from './currency.js';
import {
  resolveCityBaseCoords,
  parseCurrencyNumeric,
  computeLivePlanAudit
} from './geoUtils.js';
import {
  matchCuratedCityKey,
  getCuratedLandmarks,
  getCuratedHotelsByTier,
  buildTemplateReservePool
} from './destinationCatalog.js';

export const PACE_SLOTS = {
  relaxed: ['Morning', 'Evening'],
  balanced: ['Morning', 'Afternoon', 'Evening'],
  packed: ['Morning', 'Afternoon', 'Late Afternoon', 'Evening']
};

const BASE_SLIDER_CONFIGS = {
  INR: { floorMin: 10000, defaultMax: 300000, step: 1000 },
  USD: { floorMin: 200, defaultMax: 10000, step: 50 },
  EUR: { floorMin: 200, defaultMax: 10000, step: 50 },
  GBP: { floorMin: 150, defaultMax: 8500, step: 50 },
  JPY: { floorMin: 15000, defaultMax: 1500000, step: 5000 },
  TRY: { floorMin: 4000, defaultMax: 350000, step: 1000 },
  AUD: { floorMin: 300, defaultMax: 15000, step: 50 },
  CAD: { floorMin: 250, defaultMax: 14000, step: 50 }
};

export function getBudgetSliderConfig(currency = 'INR', currentAmount = null, baselineAmount = null) {
  const code = (currency || 'INR').toUpperCase();
  const base = BASE_SLIDER_CONFIGS[code] || BASE_SLIDER_CONFIGS.USD;
  const step = base.step;
  const ref = Number.isFinite(baselineAmount) && baselineAmount > 0 ? baselineAmount : currentAmount;

  let min = base.floorMin;
  let max = base.defaultMax;

  if (Number.isFinite(ref) && ref > 0) {
    const halfSnap = Math.max(step, Math.floor((ref / 2) / step) * step);
    min = Math.min(base.floorMin, halfSnap);
    max = Math.max(base.defaultMax, Math.ceil((ref * 2) / step) * step);
  }
  if (Number.isFinite(currentAmount) && currentAmount > 0) {
    if (currentAmount < min) {
      min = Math.max(1, Math.floor(currentAmount));
    }
    if (currentAmount > max) {
      max = Math.ceil((currentAmount * 1.25) / step) * step;
    }
  }
  return { min, max, step, currency: code };
}

export const determineStayTier = computeStayTier;

function venueKey(act) {
  return (act?.venue_name || act?.title || '').trim().toLowerCase();
}

function cloneActivityForSlot(act, timeSlot, locked = false) {
  return {
    ...act,
    time_slot: timeSlot,
    locked: Boolean(locked)
  };
}

function slotScore(slotA, slotB) {
  return (slotA || '').toLowerCase() === (slotB || '').toLowerCase() ? 1 : 0;
}

/**
 * Recomputes 40/25/15/10/10 budget categories (rounding residue into misc),
 * switches accommodation tier & nightly rates, and reconciles slot costs <= activities_and_tours.
 */
export function applyWhatIfSimulation({
  baselinePlan,
  currentPlan,
  targetBudget,
  currency = 'INR',
  durationDays = 5,
  pace = 'balanced'
}) {
  if (!baselinePlan) return { plan: currentPlan, meta: null };

  const activeCurrency = (currency || baselinePlan.budget_breakdown?.currency || 'INR').toUpperCase();
  const daysCount = Math.max(1, Math.min(15, Number(durationDays) || baselinePlan.duration_days || 5));
  const totalBudget = Math.max(1, Math.round(Number(targetBudget) || 50000));
  const targetSlots = PACE_SLOTS[pace] || PACE_SLOTS.balanced;
  const cityBase = resolveCityBaseCoords(baselinePlan);
  const destination = baselinePlan.destination || '';

  // 1. Recompute 5-category budget split (40 / 25 / 15 / 10 / 10 with residue in misc)
  const totAcc = Math.round(totalBudget * 0.4);
  const totFood = Math.round(totalBudget * 0.25);
  const totAct = Math.round(totalBudget * 0.15);
  const totTrans = Math.round(totalBudget * 0.1);
  const totMisc = totalBudget - (totAcc + totFood + totAct + totTrans);

  const nights = Math.max(1, daysCount - 1);
  const perNight = totAcc / nights;
  const activeTier = computeStayTier(totAcc, daysCount, activeCurrency);

  // 2. Switch accommodations cleanly by tier
  const curatedHotels = getCuratedHotelsByTier(destination);
  const tierSource =
    baselinePlan.accommodation_tiers?.[activeTier] ||
    curatedHotels?.[activeTier] ||
    baselinePlan.accommodations ||
    [];

  const updatedAccommodations = tierSource.map((h, idx) => ({
    ...h,
    price_per_night: `${formatCurrencyValue(perNight * (idx === 1 && !curatedHotels && !baselinePlan.accommodation_tiers ? 1.05 : 1), activeCurrency)} / night`
  }));

  // 3. Preserve locked stops from currentPlan & assemble days for target duration & pace
  const currentDays = currentPlan?.itinerary || baselinePlan.itinerary || [];
  const baselineDays = baselinePlan.itinerary || [];

  const lockedOnKeptDays = new Map(); // dayNumber -> ActivityItem[]
  const rescuedLocked = []; // locked stops from trimmed days (> daysCount)

  currentDays.forEach((day, idx) => {
    const dNum = day.day_number || idx + 1;
    const locks = (day.activities || []).filter((a) => Boolean(a?.locked));
    if (dNum <= daysCount) {
      lockedOnKeptDays.set(dNum, locks);
    } else if (locks.length > 0) {
      rescuedLocked.push(...locks);
    }
  });

  // Track all locked venue keys first so unlocked duplicates never displace locked stops
  const usedVenueKeys = new Set();
  for (const locks of lockedOnKeptDays.values()) {
    locks.forEach((a) => {
      const k = venueKey(a);
      if (k) usedVenueKeys.add(k);
    });
  }
  rescuedLocked.forEach((a) => {
    const k = venueKey(a);
    if (k) usedVenueKeys.add(k);
  });

  // Build prioritized unique candidate pool (existing unused activities -> curated catalog -> template reserve if uncataloged)
  const isCurated = Boolean(matchCuratedCityKey(destination)) || Boolean(baselinePlan.is_cataloged_destination);
  const existingPool = [];
  const seenInPool = new Set(usedVenueKeys);

  const pushUniqueToPool = (item) => {
    const k = venueKey(item);
    if (!k || seenInPool.has(k)) return;
    seenInPool.add(k);
    existingPool.push(item);
  };

  [...currentDays, ...baselineDays].forEach((d) => {
    (d.activities || []).forEach((a) => pushUniqueToPool(a));
  });

  const curatedExtra = getCuratedLandmarks(destination);
  curatedExtra.forEach((item) => pushUniqueToPool(item));

  if (Array.isArray(baselinePlan.extra_landmarks) && baselinePlan.extra_landmarks.length > 0) {
    baselinePlan.extra_landmarks.forEach((item) => pushUniqueToPool(item));
  }

  if (!matchCuratedCityKey(destination)) {
    const reservePool = buildTemplateReservePool(destination, cityBase);
    reservePool.forEach((item) => pushUniqueToPool(item));
  }

  // Create day shells 1..daysCount
  const nextDays = [];
  let unplacedLockedCount = 0;
  let catalogExhaustedDays = 0;
  let requestedSlots = 0;

  // Attempt to rescue any locked stops from trimmed days into kept days (starting from last kept day)
  const rescuedAssignments = new Map(); // dayNum -> ActivityItem[]
  if (rescuedLocked.length > 0) {
    for (const lockedAct of rescuedLocked) {
      let placed = false;
      for (let dNum = daysCount; dNum >= 1; dNum--) {
        const dayLocks = (lockedOnKeptDays.get(dNum) || []).length + (rescuedAssignments.get(dNum) || []).length;
        if (dayLocks < targetSlots.length) {
          if (!rescuedAssignments.has(dNum)) rescuedAssignments.set(dNum, []);
          rescuedAssignments.get(dNum).push(lockedAct);
          placed = true;
          break;
        }
      }
      if (!placed) {
        unplacedLockedCount += 1;
      }
    }
  }

  for (let dNum = 1; dNum <= daysCount; dNum++) {
    const curDay = currentDays.find((d) => d.day_number === dNum);
    const baseDay = baselineDays.find((d) => d.day_number === dNum);
    const templateDay = curDay || baseDay;

    const dayLocked = [
      ...(lockedOnKeptDays.get(dNum) || []),
      ...(rescuedAssignments.get(dNum) || [])
    ];

    // If user locked more stops on a single day than the new pace slot count, preserve all locked stops
    const effectiveSlots =
      dayLocked.length > targetSlots.length
        ? dayLocked.map((a, idx) => a.time_slot || targetSlots[idx] || `Slot ${idx + 1}`)
        : [...targetSlots];

    requestedSlots += effectiveSlots.length;
    const slotAssignments = new Array(effectiveSlots.length).fill(null);

    // Pin locked activities into their matching slot first, then nearest free slot
    const unplacedDayLocks = [];
    for (const lockAct of dayLocked) {
      const exactIdx = effectiveSlots.findIndex(
        (s, i) => slotAssignments[i] === null && slotScore(s, lockAct.time_slot) === 1
      );
      if (exactIdx !== -1) {
        slotAssignments[exactIdx] = cloneActivityForSlot(lockAct, effectiveSlots[exactIdx], true);
      } else {
        unplacedDayLocks.push(lockAct);
      }
    }
    for (const lockAct of unplacedDayLocks) {
      const freeIdx = slotAssignments.findIndex((x) => x === null);
      if (freeIdx !== -1) {
        slotAssignments[freeIdx] = cloneActivityForSlot(lockAct, effectiveSlots[freeIdx], true);
      }
    }

    // Fill unlocked slots from the day's own baseline/current activities first, then unique pool
    const dayOwnCandidates = [
      ...(curDay?.activities || []),
      ...(baseDay?.activities || [])
    ];

    for (let i = 0; i < effectiveSlots.length; i++) {
      if (slotAssignments[i] !== null) continue;
      const desiredSlot = effectiveSlots[i];

      // 1. Try matching slot from this day's own history
      let picked = dayOwnCandidates.find(
        (a) => !usedVenueKeys.has(venueKey(a)) && slotScore(a.time_slot, desiredSlot) === 1
      );
      if (!picked) {
        picked = dayOwnCandidates.find((a) => !usedVenueKeys.has(venueKey(a)));
      }
      if (picked) {
        const k = venueKey(picked);
        usedVenueKeys.add(k);
        // Also remove from existingPool if present
        const poolIdx = existingPool.findIndex((p) => venueKey(p) === k);
        if (poolIdx !== -1) existingPool.splice(poolIdx, 1);
        slotAssignments[i] = cloneActivityForSlot(picked, desiredSlot, false);
        continue;
      }

      // 2. Pop next unused unique landmark/venue from pool
      while (existingPool.length > 0 && usedVenueKeys.has(venueKey(existingPool[0]))) {
        existingPool.shift();
      }
      if (existingPool.length > 0) {
        const nextUnique = existingPool.shift();
        usedVenueKeys.add(venueKey(nextUnique));
        slotAssignments[i] = cloneActivityForSlot(nextUnique, desiredSlot, false);
      }
    }

    const finalActs = slotAssignments.filter(Boolean);
    const missingCount = effectiveSlots.length - finalActs.length;
    if (missingCount > 0) {
      catalogExhaustedDays += 1;
    }

    const theme = templateDay
      ? templateDay.theme
      : finalActs.length > 0
      ? `${finalActs[0].category || 'Local Exploration'} & ${finalActs[0].neighborhood || destination}`
      : `Open Leisure & Local Discovery in ${destination}`;

    let summary = templateDay
      ? templateDay.summary
      : finalActs.length > 0
      ? `Extended day exploring ${finalActs.map((a) => a.venue_name || a.title).join(', ')}.`
      : `All unique curated venues have already been scheduled; enjoy unhurried neighborhood exploration in ${destination}.`;

    if (missingCount > 0 && finalActs.length > 0 && !summary.includes('unique catalog')) {
      summary += ` (Unique landmark pool reached for ${destination}; remaining slot left open for leisure rather than repeating earlier stops.)`;
    }

    nextDays.push({
      day_number: dNum,
      date_label: templateDay?.date_label || `Day ${dNum}`,
      theme,
      summary,
      activities: finalActs,
      daily_estimated_cost: ''
    });
  }

  // 4. Reconcile activity slot costs strictly within totAct (sum <= totAct) & compute daily cost ranges
  const allActs = nextDays.flatMap((d) => d.activities);
  const actCount = allActs.length;

  if (actCount > 0) {
    const rawWeights = allActs.map((a) => Math.max(1, parseCurrencyNumeric(a.estimated_cost) || 1));
    const totalWeight = rawWeights.reduce((s, w) => s + w, 0);
    const step = activeCurrency === 'INR' || activeCurrency === 'JPY' ? 50 : 5;
    let slotCosts = rawWeights.map((w) => {
      const scaled = Math.floor((w * totAct) / totalWeight);
      return totAct >= actCount * step ? Math.floor(scaled / step) * step : scaled;
    });

    // If rounding made all zero while totAct > 0, distribute evenly
    if (slotCosts.every((c) => c === 0) && totAct > 0) {
      const even = Math.floor(totAct / actCount);
      slotCosts = allActs.map(() => even);
    }

    // Safety trim to guarantee sum <= totAct
    let sumCosts = slotCosts.reduce((s, c) => s + c, 0);
    let trimIdx = slotCosts.length - 1;
    while (sumCosts > totAct && trimIdx >= 0) {
      const excess = sumCosts - totAct;
      const deduct = Math.min(slotCosts[trimIdx], excess);
      slotCosts[trimIdx] -= deduct;
      sumCosts -= deduct;
      trimIdx -= 1;
    }

    let ptr = 0;
    const nonLodgingDaily = Math.max(0, totalBudget - totAcc) / daysCount;

    nextDays.forEach((day) => {
      let dayActSum = 0;
      day.activities = day.activities.map((act) => {
        const val = slotCosts[ptr] ?? 0;
        ptr += 1;
        dayActSum += val;
        return {
          ...act,
          estimated_cost: formatCurrencyValue(val, activeCurrency)
        };
      });

      const lowD = Math.max(dayActSum, Math.round(nonLodgingDaily * 0.85));
      const highD = Math.max(lowD, Math.round(nonLodgingDaily * 1.1));
      day.daily_estimated_cost = `${formatCurrencyValue(lowD, activeCurrency)} - ${formatCurrencyValue(highD, activeCurrency)}`;
    });
  } else {
    const nonLodgingDaily = Math.max(0, totalBudget - totAcc) / daysCount;
    const lowD = Math.round(nonLodgingDaily * 0.85);
    const highD = Math.max(lowD, Math.round(nonLodgingDaily * 1.1));
    nextDays.forEach((day) => {
      day.daily_estimated_cost = `${formatCurrencyValue(lowD, activeCurrency)} - ${formatCurrencyValue(highD, activeCurrency)}`;
    });
  }

  const baseTips = baselinePlan.budget_breakdown?.saving_tips || [];
  const updatedSavingTips = [
    `Live Simulation Active: Total cost (${formatCurrencyValue(totalBudget, activeCurrency)}) across ${daysCount} days (${activeTier.toUpperCase()} stay tier).`,
    ...baseTips.slice(1)
  ];

  const updatedBudgetBreakdown = {
    ...(baselinePlan.budget_breakdown || {}),
    accommodation: formatCurrencyValue(totAcc, activeCurrency),
    dining: formatCurrencyValue(totFood, activeCurrency),
    activities_and_tours: formatCurrencyValue(totAct, activeCurrency),
    local_transport: formatCurrencyValue(totTrans, activeCurrency),
    miscellaneous: formatCurrencyValue(totMisc, activeCurrency),
    total_estimated: formatCurrencyValue(totalBudget, activeCurrency),
    currency: activeCurrency,
    target_budget: totalBudget,
    saving_tips: updatedSavingTips
  };

  const nextPlan = {
    ...baselinePlan,
    duration_days: daysCount,
    itinerary: nextDays,
    accommodations: updatedAccommodations,
    budget_breakdown: updatedBudgetBreakdown
  };

  const liveAudit = computeLivePlanAudit(nextPlan);
  const shortfallCount = Math.max(0, requestedSlots - liveAudit.totalSlots);
  nextPlan.guardrail_report = {
    ...(baselinePlan.guardrail_report || {}),
    total_slots: liveAudit.totalSlots,
    requested_slots: requestedSlots,
    shortfall_count: shortfallCount,
    unique_venues: liveAudit.uniqueVenues,
    duplicate_count: liveAudit.duplicateCount,
    currency: liveAudit.currency,
    target_budget_amount: liveAudit.targetBudget,
    total_estimated_amount: liveAudit.totalEstimated,
    budget_drift: liveAudit.budgetDrift,
    activities_budget_amount: liveAudit.activitiesCap,
    activities_sum_amount: liveAudit.activitiesSum,
    activities_within_cap: liveAudit.activitiesWithinCap,
    valid_coords_count: liveAudit.validCoordsCount
  };

  return {
    plan: nextPlan,
    meta: {
      activeTier,
      perNight: Math.round(perNight),
      totalSlots: liveAudit.totalSlots,
      requestedSlots,
      isPoolShort: shortfallCount > 0,
      shortfallCount,
      uniqueVenues: liveAudit.uniqueVenues,
      catalogExhaustedDays,
      unplacedLockedCount,
      isCurated,
      budgetBreakdownNumeric: {
        accommodation: totAcc,
        dining: totFood,
        activities: totAct,
        transit: totTrans,
        misc: totMisc,
        total: totalBudget,
        perNight: Math.round(perNight)
      }
    }
  };
}

/**
 * Computes consistent What-If display metadata for an unmodified baseline plan
 * so WhatIfBar stay tier, nightly cost, and 5-category split always match BudgetCard.
 */
export function computeBaselineSimMeta(plan) {
  if (!plan) return null;
  const b = plan.budget_breakdown || {};
  const curr = (b.currency || 'INR').toUpperCase();
  const daysCount = Math.max(1, Number(plan.duration_days) || plan.itinerary?.length || 5);
  const nights = Math.max(1, daysCount - 1);
  const totAcc = parseCurrencyNumeric(b.accommodation);
  const totFood = parseCurrencyNumeric(b.dining);
  const totAct = parseCurrencyNumeric(b.activities_and_tours);
  const totTrans = parseCurrencyNumeric(b.local_transport);
  const totMisc = parseCurrencyNumeric(b.miscellaneous);
  const total = b.target_budget || parseCurrencyNumeric(b.total_estimated) || totAcc + totFood + totAct + totTrans + totMisc;
  const perNight = totAcc / nights;
  const activeTier = computeStayTier(totAcc, daysCount, curr);
  const audit = computeLivePlanAudit(plan);
  const totalSlots = audit?.totalSlots || 0;
  const requestedSlots = Number(plan.guardrail_report?.requested_slots) || totalSlots;
  const isCurated = Boolean(matchCuratedCityKey(plan.destination || '')) || Boolean(plan.is_cataloged_destination);

  return {
    activeTier,
    perNight: Math.round(perNight),
    totalSlots,
    requestedSlots,
    isPoolShort: totalSlots < requestedSlots,
    shortfallCount: Math.max(0, requestedSlots - totalSlots),
    uniqueVenues: audit?.uniqueVenues || 0,
    catalogExhaustedDays: 0,
    unplacedLockedCount: 0,
    isCurated,
    budgetBreakdownNumeric: {
      accommodation: Math.round(totAcc),
      dining: Math.round(totFood),
      activities: Math.round(totAct),
      transit: Math.round(totTrans),
      misc: Math.round(totMisc),
      total: Math.round(total),
      perNight: Math.round(perNight)
    }
  };
}
