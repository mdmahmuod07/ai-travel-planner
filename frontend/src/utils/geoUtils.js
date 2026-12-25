// Geographic coordinate validation, Haversine distance, route optimization & plan audit utilities

const GLOBAL_CITY_CENTERS = {
  istanbul: { lat: 41.0082, lng: 28.9784 },
  turkey: { lat: 41.0082, lng: 28.9784 },
  tokyo: { lat: 35.6812, lng: 139.7671 },
  japan: { lat: 35.6812, lng: 139.7671 },
  kyoto: { lat: 35.0116, lng: 135.7681 },
  osaka: { lat: 34.6937, lng: 135.5023 },
  paris: { lat: 48.8566, lng: 2.3522 },
  france: { lat: 48.8566, lng: 2.3522 },
  rome: { lat: 41.9028, lng: 12.4964 },
  italy: { lat: 41.9028, lng: 12.4964 },
  amalfi: { lat: 40.634, lng: 14.6027 },
  bali: { lat: -8.4095, lng: 115.1889 },
  indonesia: { lat: -8.4095, lng: 115.1889 },
  london: { lat: 51.5074, lng: -0.1278 },
  'united kingdom': { lat: 51.5074, lng: -0.1278 },
  'new york': { lat: 40.7128, lng: -74.006 },
  barcelona: { lat: 41.3851, lng: 2.1734 },
  dubai: { lat: 25.2048, lng: 55.2708 },
  singapore: { lat: 1.3521, lng: 103.8198 },
  sydney: { lat: -33.8688, lng: 151.2093 },
  bangkok: { lat: 13.7563, lng: 100.5018 },
  amsterdam: { lat: 52.3676, lng: 4.9041 },
  santorini: { lat: 36.3932, lng: 25.4615 },
  cairo: { lat: 30.0444, lng: 31.2357 },
  berlin: { lat: 52.52, lng: 13.405 },
  vienna: { lat: 48.2082, lng: 16.3738 },
  prague: { lat: 50.0755, lng: 14.4378 },
  athens: { lat: 37.9838, lng: 23.7275 },
  lisbon: { lat: 38.7223, lng: -9.1393 },
  seoul: { lat: 37.5665, lng: 126.978 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  delhi: { lat: 28.6139, lng: 77.209 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  toronto: { lat: 43.6532, lng: -79.3832 },
  ankara: { lat: 39.9334, lng: 32.8597 },
  antalya: { lat: 36.8969, lng: 30.7133 }
};

/**
 * Safely validates coordinates, rejecting null, undefined, NaN, booleans,
 * empty strings, [0, 0], and out-of-range latitude/longitude values.
 */
export function parseValidCoords(lat, lng) {
  if (typeof lat === 'boolean' || typeof lng === 'boolean') return null;
  if (lat === null || lat === undefined || lng === null || lng === undefined) return null;
  const latStr = String(lat).trim();
  const lngStr = String(lng).trim();
  if (!latStr || !lngStr) return null;

  const latNum = Number(latStr);
  const lngNum = Number(lngStr);

  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return null;
  if (latNum === 0 && lngNum === 0) return null;
  if (Math.abs(latNum) > 90 || Math.abs(lngNum) > 180) return null;

  return { lat: latNum, lng: lngNum };
}

/**
 * Resolves city center fallback coordinates for a plan from backend center_coords,
 * any valid stop/hotel/restaurant coordinates, or built-in global city lookup.
 */
export function resolveCityBaseCoords(plan) {
  if (Array.isArray(plan?.center_coords) && plan.center_coords.length === 2) {
    const c = parseValidCoords(plan.center_coords[0], plan.center_coords[1]);
    if (c) return c;
  }

  // Check across all itinerary days
  for (const day of plan?.itinerary || []) {
    for (const act of day?.activities || []) {
      const c = parseValidCoords(act?.lat, act?.lng);
      if (c) return c;
    }
  }

  // Check accommodations & dining
  for (const item of [...(plan?.accommodations || []), ...(plan?.dining || [])]) {
    const c = parseValidCoords(item?.lat, item?.lng);
    if (c) return c;
  }

  const destLower = (plan?.destination || '').toLowerCase();
  for (const [key, coords] of Object.entries(GLOBAL_CITY_CENTERS)) {
    if (destLower.includes(key)) return coords;
  }

  return { lat: 48.8566, lng: 2.3522 };
}

/**
 * Resolves finite coordinates for an activity, falling back cleanly to city base
 * coordinates with small deterministic offsets if missing/invalid.
 */
export function getStopCoords(act, cityBase, stopIdx = 0) {
  const valid = parseValidCoords(act?.lat, act?.lng);
  if (valid) {
    return { lat: valid.lat, lng: valid.lng, isFallback: false };
  }
  const base = cityBase || { lat: 48.8566, lng: 2.3522 };
  const angle = stopIdx * 1.1;
  const radius = stopIdx === 0 ? 0 : 0.004;
  return {
    lat: Number((base.lat + Math.cos(angle) * radius).toFixed(5)),
    lng: Number((base.lng + Math.sin(angle) * radius).toFixed(5)),
    isFallback: true
  };
}

/**
 * Great-circle Haversine distance in kilometers between two lat/lng points.
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Computes sequential leg-by-leg Haversine distance and travel time estimates for a day.
 */
export function computeDayRouteStats(activities, cityBase) {
  if (!activities || activities.length === 0) {
    return { legs: [], totalKm: 0, totalWalkMins: 0, totalTransitMins: 0 };
  }

  const coords = activities.map((act, idx) => getStopCoords(act, cityBase, idx));
  const legs = [];
  let totalKm = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    const legKm = haversineKm(coords[i].lat, coords[i].lng, coords[i + 1].lat, coords[i + 1].lng);
    totalKm += legKm;
    const walkMins = Math.max(2, Math.round((legKm / 4.5) * 60));
    const transitMins = Math.max(4, Math.round((legKm / 18.0) * 60 + 5));
    legs.push({
      fromIndex: i,
      toIndex: i + 1,
      km: Number(legKm.toFixed(2)),
      walkMins,
      transitMins
    });
  }

  const totalWalkMins = legs.reduce((acc, l) => acc + l.walkMins, 0);
  const totalTransitMins = legs.reduce((acc, l) => acc + l.transitMins, 0);

  return {
    legs,
    totalKm: Number(totalKm.toFixed(2)),
    totalWalkMins,
    totalTransitMins
  };
}

function sequenceTotalKm(coordsList) {
  let dist = 0;
  for (let i = 0; i < coordsList.length - 1; i++) {
    dist += haversineKm(coordsList[i].lat, coordsList[i].lng, coordsList[i + 1].lat, coordsList[i + 1].lng);
  }
  return dist;
}

/**
 * Runs nearest-neighbor reordering using real Haversine (lat, lng) distances while
 * pinning any locked stops (act.locked === true) in their exact time-slot indices.
 */
export function optimizeStopsNearestNeighbor(activities, cityBase) {
  if (!activities || activities.length < 2) {
    return {
      optimizedActivities: activities || [],
      originalKm: 0,
      optimizedKm: 0,
      distanceSavedKm: 0,
      changed: false
    };
  }

  const n = activities.length;
  const origCoords = activities.map((act, idx) => getStopCoords(act, cityBase, idx));
  const originalKm = Number(sequenceTotalKm(origCoords).toFixed(2));

  const unlockedSlotIndices = [];
  for (let i = 0; i < n; i++) {
    if (!activities[i]?.locked) {
      unlockedSlotIndices.push(i);
    }
  }

  if (unlockedSlotIndices.length < 2) {
    return {
      optimizedActivities: activities,
      originalKm,
      optimizedKm: originalKm,
      distanceSavedKm: 0,
      changed: false
    };
  }

  // Run nearest-neighbor starting from each allowed unlocked candidate (or fixed slot 0 if locked)
  let bestOrder = activities.map((_, i) => i);
  let bestKm = sequenceTotalKm(origCoords);

  const firstUnlockedPos = unlockedSlotIndices[0];
  const candidateFirstChoices =
    firstUnlockedPos === 0 ? unlockedSlotIndices : [null];

  const runGreedy = (forcedFirstItemIdx) => {
    const chosenOrder = new Array(n).fill(null);
    const usedItems = new Set();

    // Pin locked indices first
    for (let i = 0; i < n; i++) {
      if (activities[i]?.locked) {
        chosenOrder[i] = i;
        usedItems.add(i);
      }
    }

    for (let pos = 0; pos < n; pos++) {
      if (chosenOrder[pos] !== null) continue;

      if (pos === firstUnlockedPos && forcedFirstItemIdx !== null && !usedItems.has(forcedFirstItemIdx)) {
        chosenOrder[pos] = forcedFirstItemIdx;
        usedItems.add(forcedFirstItemIdx);
        continue;
      }

      const prevIdx = pos > 0 ? chosenOrder[pos - 1] : null;
      let nextLockedIdx = null;
      for (let k = pos + 1; k < n; k++) {
        if (activities[k]?.locked) {
          nextLockedIdx = k;
          break;
        }
      }

      let bestCand = null;
      let bestScore = Infinity;

      for (const cand of unlockedSlotIndices) {
        if (usedItems.has(cand)) continue;
        let score = 0;
        if (prevIdx !== null) {
          score += haversineKm(
            origCoords[prevIdx].lat,
            origCoords[prevIdx].lng,
            origCoords[cand].lat,
            origCoords[cand].lng
          );
        }
        if (nextLockedIdx !== null && kIsImmediateNext(pos, nextLockedIdx, chosenOrder)) {
          score += haversineKm(
            origCoords[cand].lat,
            origCoords[cand].lng,
            origCoords[nextLockedIdx].lat,
            origCoords[nextLockedIdx].lng
          );
        }
        if (score < bestScore) {
          bestScore = score;
          bestCand = cand;
        }
      }

      if (bestCand !== null) {
        chosenOrder[pos] = bestCand;
        usedItems.add(bestCand);
      }
    }

    return chosenOrder;
  };

  for (const seed of candidateFirstChoices) {
    const perm = runGreedy(seed);
    if (perm.some((idx) => idx === null)) continue;
    const permKm = sequenceTotalKm(perm.map((idx) => origCoords[idx]));
    if (permKm + 1e-6 < bestKm) {
      bestKm = permKm;
      bestOrder = perm;
    }
  }

  const changed = bestOrder.some((itemIdx, pos) => itemIdx !== pos);
  const slotLabels = activities.map((a) => a.time_slot);
  const optimizedActivities = changed
    ? bestOrder.map((origIdx, newPos) => ({
        ...activities[origIdx],
        time_slot: slotLabels[newPos]
      }))
    : activities;

  const finalKm = Number(bestKm.toFixed(2));
  const saved = Number(Math.max(0, originalKm - finalKm).toFixed(2));

  return {
    optimizedActivities,
    originalKm,
    optimizedKm: finalKm,
    distanceSavedKm: saved,
    changed
  };
}

function kIsImmediateNext(pos, nextLockedIdx, chosenOrder) {
  for (let p = pos + 1; p < nextLockedIdx; p++) {
    if (chosenOrder[p] === null) return false;
  }
  return true;
}

/**
 * Builds clean search URL for a single stop (prefers verified numeric <lat>,<lng>, else venue+city).
 */
export function buildStopGoogleMapsUrl(act, destination = '') {
  const valid = parseValidCoords(act?.lat, act?.lng);
  if (valid) {
    return `https://www.google.com/maps/search/?api=1&query=${valid.lat},${valid.lng}`;
  }
  const query = act?.search_query || `${act?.venue_name || act?.title || ''}${destination ? `, ${destination}` : ''}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
}

function stopRouteToken(act, destination, cityBase, idx) {
  const valid = parseValidCoords(act?.lat, act?.lng);
  if (valid) {
    return `${valid.lat},${valid.lng}`;
  }
  if (act?.search_query || act?.venue_name || act?.title) {
    return act?.search_query || `${act?.venue_name || act?.title}, ${destination || ''}`;
  }
  const fallback = getStopCoords(act, cityBase, idx);
  return `${fallback.lat},${fallback.lng}`;
}

/**
 * Builds full-day multi-stop route link using travelmode=walking so pipe-separated
 * waypoints are honored reliably across 1, 2, and 3+ stops (never emitting empty waypoints=).
 */
export function buildDayWalkingRouteUrl(activities, destination, cityBase) {
  if (!activities || activities.length === 0) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination || '')}`;
  }

  if (activities.length === 1) {
    return buildStopGoogleMapsUrl(activities[0], destination);
  }

  const tokens = activities.map((act, idx) => stopRouteToken(act, destination, cityBase, idx));
  const origin = encodeURIComponent(tokens[0]);
  const dest = encodeURIComponent(tokens[tokens.length - 1]);

  if (tokens.length === 2) {
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=walking`;
  }

  const middle = tokens.slice(1, -1).join('|');
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&waypoints=${encodeURIComponent(middle)}&travelmode=walking`;
}

/**
 * Builds a live transit route link from Stop 1 -> Stop 2 using travelmode=transit with NO waypoints,
 * because Google Maps drops/ignores waypoints when travelmode=transit is used.
 */
export function buildTransitNextStopUrl(activities, destination, cityBase, startIdx = 0) {
  if (!activities || activities.length < 2) {
    return null;
  }
  const iA = Math.min(startIdx, activities.length - 2);
  const iB = iA + 1;
  const origin = encodeURIComponent(stopRouteToken(activities[iA], destination, cityBase, iA));
  const dest = encodeURIComponent(stopRouteToken(activities[iB], destination, cityBase, iB));
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=transit`;
}

/**
 * Parses numeric amount from formatted currency strings (handles '₹1,00,000', '$50', 'Free', ranges).
 */
export function parseCurrencyNumeric(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (!val) return 0;
  const s = String(val).trim();
  if (['free', 'complimentary', 'n/a', 'none'].includes(s.toLowerCase())) return 0;
  const matches = s.match(/[\d,]+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return 0;
  const nums = matches.map((m) => parseFloat(m.replace(/,/g, ''))).filter((n) => Number.isFinite(n));
  if (nums.length === 0) return 0;
  return nums.length === 1 ? nums[0] : nums.reduce((a, b) => a + b, 0) / nums.length;
}

/**
 * Dynamically audits a TravelPlanResponse in the browser so guardrails are live & verifiable.
 */
export function computeLivePlanAudit(plan) {
  if (!plan) return null;

  const allActs = (plan.itinerary || []).flatMap((d) => d.activities || []);
  const totalSlots = allActs.length;
  const uniqueKeys = new Set(allActs.map((a) => (a.venue_name || a.title || '').trim().toLowerCase()).filter(Boolean));
  const uniqueVenues = uniqueKeys.size;
  const duplicateCount = Math.max(0, totalSlots - uniqueVenues);

  const b = plan.budget_breakdown || {};
  const sourceCurrency = (b.currency || 'INR').toUpperCase();
  const totalEstimated = parseCurrencyNumeric(b.total_estimated);
  const targetBudget = b.target_budget !== null && b.target_budget !== undefined ? Number(b.target_budget) : totalEstimated;
  const budgetDrift = Number(Math.abs(targetBudget - totalEstimated).toFixed(2));
  const activitiesCap = parseCurrencyNumeric(b.activities_and_tours);
  const activitiesSum = Number(allActs.reduce((sum, a) => sum + parseCurrencyNumeric(a.estimated_cost), 0).toFixed(2));
  const activitiesWithinCap = activitiesCap > 0 ? activitiesSum <= activitiesCap + 0.01 : true;

  const diningList = plan.dining || [];
  const NON_VEG = new Set(['non-vegetarian', 'meat', 'poultry', 'seafood']);
  const VEG = new Set(['vegetarian', 'vegetarian options', 'vegan', 'vegan options', 'plant-based']);
  let nonVegFlagged = 0;
  let dietaryConflicts = 0;

  diningList.forEach((r) => {
    const tags = new Set((r.dietary_friendly || []).map((t) => String(t).trim().toLowerCase()));
    const hasNonVeg = [...tags].some((t) => NON_VEG.has(t));
    const hasVeg = [...tags].some((t) => VEG.has(t));
    if (hasNonVeg) nonVegFlagged += 1;
    if (hasNonVeg && hasVeg) dietaryConflicts += 1;
  });

  const validCoordsCount = allActs.filter((a) => parseValidCoords(a.lat, a.lng) !== null).length;
  const requestedSlots = Number(plan.guardrail_report?.requested_slots) || totalSlots;

  return {
    executionMode: plan.execution_mode || 'Offline Deterministic Engine (0 LLM API calls)',
    totalSlots,
    requestedSlots,
    uniqueVenues,
    duplicateCount,
    currency: sourceCurrency,
    totalEstimated,
    targetBudget,
    budgetDrift,
    activitiesCap,
    activitiesSum,
    activitiesWithinCap,
    nonVegFlagged,
    dietaryConflicts,
    validCoordsCount
  };
}
