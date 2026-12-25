import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import Header from './components/Header';
import PresetBar from './components/PresetBar';
import TravelForm from './components/TravelForm';
import AgentProgress from './components/AgentProgress';
import WhatIfBar from './components/WhatIfBar';
import VerifiedPlanAudit from './components/VerifiedPlanAudit';
import ItineraryView from './components/ItineraryView';
import MapView from './components/MapView';
import BudgetCard from './components/BudgetCard';
import DiningSection from './components/DiningSection';
import PackingChecklist from './components/PackingChecklist';
import AgentTelemetryDrawer from './components/AgentTelemetryDrawer';
import SavedTripsDrawer, { saveTripToStorage } from './components/SavedTripsDrawer';
import QuickJumpBar from './components/QuickJumpBar';
import ToastNotification from './components/ToastNotification';
import { convertCurrencyNumeric } from './components/CurrencySelector';
import { fetchPresets, generatePlanStream, refinePlan, downloadMarkdown } from './services/api';
import {
  resolveCityBaseCoords,
  optimizeStopsNearestNeighbor,
  parseCurrencyNumeric,
  parseValidCoords
} from './utils/geoUtils';
import { fetchItineraryWeather } from './utils/weather';
import {
  applyWhatIfSimulation,
  computeBaselineSimMeta,
  getBudgetSliderConfig
} from './utils/whatIfEngine';
import { getCuratedLandmarks, buildTemplateReservePool } from './utils/destinationCatalog';
import {
  Download,
  Sparkles,
  Calendar,
  Compass,
  Printer,
  Bot,
  MapPin,
  Coins,
  Share2,
  RotateCcw
} from 'lucide-react';

function companionsToTravelers(companions) {
  const c = (companions || '').toLowerCase();
  if (c.includes('solo')) return 1;
  if (c.includes('couple')) return 2;
  if (c.includes('family') || c.includes('group') || c.includes('friends')) return 4;
  return 2;
}

export default function App() {
  const [presets, setPresets] = useState([]);
  const [selectedPreset, setSelectedPreset] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [agentLogs, setAgentLogs] = useState([]);
  const [baselinePlan, setBaselinePlan] = useState(null);
  const [editedPlan, setEditedPlan] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isTelemetryOpen, setIsTelemetryOpen] = useState(false);
  const [currency, setCurrency] = useState('INR');
  const [activeDay, setActiveDay] = useState(1);
  const [focusedStop, setFocusedStop] = useState(null);
  const [originalDayOrders, setOriginalDayOrders] = useState({});
  const [dayOptimizationInfo, setDayOptimizationInfo] = useState({});

  const [whatIfParams, setWhatIfParams] = useState({
    budget: 50000,
    currency: 'INR',
    durationDays: 5,
    pace: 'balanced'
  });

  const [weatherData, setWeatherData] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [heroImageUrl, setHeroImageUrl] = useState(null);
  const [toast, setToast] = useState(null);
  const [defaultTravelers, setDefaultTravelers] = useState(2);
  const [isRefining, setIsRefining] = useState(false);
  const [lastSubmittedForm, setLastSubmittedForm] = useState(null);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('ai_travel_theme') || 'dark';
    } catch {
      return 'dark';
    }
  });
  const toastTimerRef = useRef(null);
  const streamAbortRef = useRef(null);

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', theme === 'light');
    try {
      localStorage.setItem('ai_travel_theme', theme);
    } catch {
      // Ignore storage failures safely
    }
  }, [theme]);

  const showToast = useCallback((message, tone = 'success', actionLabel = null, onAction = null) => {
    if (!message) return;
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone, actionLabel, onAction });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, actionLabel ? 4200 : 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (streamAbortRef.current) streamAbortRef.current.abort();
    };
  }, []);

  useEffect(() => {
    fetchPresets().then((data) => setPresets(data));
  }, []);

  const initializePlanSession = (plan, shouldPersist = false) => {
    if (!plan) return;
    const planCurr = (plan.budget_breakdown?.currency || 'INR').toUpperCase();
    const rawTarget =
      plan.budget_breakdown?.target_budget ||
      parseCurrencyNumeric(plan.budget_breakdown?.total_estimated) ||
      50000;
    const dur = plan.duration_days || plan.itinerary?.length || 5;

    setBaselinePlan(plan);
    setEditedPlan(plan);
    setCurrency(planCurr);
    setWhatIfParams({
      budget: Math.round(Number(rawTarget)),
      currency: planCurr,
      durationDays: dur,
      pace: 'balanced'
    });
    setActiveDay(1);
    setFocusedStop(null);
    setOriginalDayOrders({});
    setDayOptimizationInfo({});

    if (shouldPersist) {
      saveTripToStorage(plan);
    }
  };

  const baselineCurrency = (baselinePlan?.budget_breakdown?.currency || 'INR').toUpperCase();
  const baselineBudgetAmount = Math.round(
    baselinePlan?.budget_breakdown?.target_budget ||
      parseCurrencyNumeric(baselinePlan?.budget_breakdown?.total_estimated) ||
      50000
  );
  const baselineDuration = baselinePlan?.duration_days || baselinePlan?.itinerary?.length || 5;

  const isWhatIfModified = Boolean(
    baselinePlan &&
      (whatIfParams.budget !== baselineBudgetAmount ||
        whatIfParams.durationDays !== baselineDuration ||
        whatIfParams.pace !== 'balanced' ||
        whatIfParams.currency !== baselineCurrency)
  );

  // Single authoritative derived plan feeding every dashboard widget & export
  const displayState = useMemo(() => {
    if (!baselinePlan || !editedPlan) {
      return { plan: null, meta: null };
    }
    if (!isWhatIfModified) {
      return {
        plan: editedPlan,
        meta: computeBaselineSimMeta(editedPlan)
      };
    }
    return applyWhatIfSimulation({
      baselinePlan,
      currentPlan: editedPlan,
      targetBudget: whatIfParams.budget,
      currency: whatIfParams.currency,
      durationDays: whatIfParams.durationDays,
      pace: whatIfParams.pace
    });
  }, [baselinePlan, editedPlan, whatIfParams, isWhatIfModified]);

  const displayPlan = displayState.plan;
  const simMeta = displayState.meta;

  useEffect(() => {
    const count = displayPlan?.itinerary?.length || 0;
    if (count > 0 && activeDay > count) {
      setActiveDay(count);
    }
  }, [displayPlan?.itinerary?.length, activeDay]);

  // Resolve real destination coordinates for Open-Meteo weather (skipping unresolved fallback)
  const weatherTargetCoords = useMemo(() => {
    if (!baselinePlan || baselinePlan.geo_source === 'unresolved') return null;
    if (Array.isArray(baselinePlan.center_coords) && baselinePlan.center_coords.length === 2) {
      const valid = parseValidCoords(baselinePlan.center_coords[0], baselinePlan.center_coords[1]);
      if (valid) return valid;
    }
    for (const day of baselinePlan.itinerary || []) {
      for (const act of day.activities || []) {
        const valid = parseValidCoords(act.lat, act.lng);
        if (valid) return valid;
      }
    }
    return null;
  }, [baselinePlan]);

  // Fetch Open-Meteo Live Forecast (<= 16 days) or Historical Archive (> 16 days)
  useEffect(() => {
    if (!baselinePlan) {
      setWeatherData(null);
      setWeatherLoading(false);
      return;
    }
    if (!weatherTargetCoords) {
      setWeatherData({
        status: 'unavailable',
        daysByNumber: {},
        error: 'Weather forecast unavailable offline or without valid destination coordinates'
      });
      setWeatherLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setWeatherLoading(true);

    fetchItineraryWeather({
      lat: weatherTargetCoords.lat,
      lng: weatherTargetCoords.lng,
      startDate: baselinePlan.start_date || null,
      durationDays: displayPlan?.duration_days || baselinePlan.duration_days || baselinePlan.itinerary?.length || 5,
      signal: controller.signal
    })
      .then((result) => {
        if (active) {
          setWeatherData(result);
          setWeatherLoading(false);
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError' && active) {
          setWeatherData({
            status: 'offline',
            daysByNumber: {},
            error: 'Weather forecast unavailable offline'
          });
          setWeatherLoading(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [weatherTargetCoords, baselinePlan?.trip_id, baselinePlan?.start_date, displayPlan?.duration_days, baselinePlan]);

  // Fetch subtle destination header photo from keyless Wikipedia PageImages API (graceful gradient fallback)
  useEffect(() => {
    const dest = baselinePlan?.destination;
    if (!dest || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      setHeroImageUrl(null);
      return;
    }

    const shortCity = dest.split(',')[0].trim();
    const candidates =
      shortCity && shortCity.toLowerCase() !== dest.trim().toLowerCase()
        ? [shortCity, dest.trim()]
        : [shortCity || dest.trim()];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    let active = true;
    setHeroImageUrl(null);

    (async () => {
      for (const title of candidates) {
        if (!title) continue;
        try {
          const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
            title
          )}&prop=pageimages&piprop=thumbnail&pithumbsize=1200&redirects=1&format=json&origin=*`;
          const res = await fetch(url, { signal: controller.signal });
          if (!res.ok) continue;
          const data = await res.json();
          const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
          const img = pages.find((p) => p?.thumbnail?.source)?.thumbnail?.source || null;
          if (img && active) {
            setHeroImageUrl(img);
            clearTimeout(timer);
            return;
          }
        } catch {
          // Silently fall back to styled gradient hero
        }
      }
      clearTimeout(timer);
    })();

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [baselinePlan?.trip_id, baselinePlan?.destination]);

  const handlePresetSelect = (preset) => {
    setSelectedPreset(preset);
    if (preset.currency) setCurrency(preset.currency);
    if (preset.companions) setDefaultTravelers(companionsToTravelers(preset.companions));
    setErrorMsg(null);
  };

  const handleCancelGeneration = () => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    setIsLoading(false);
    showToast('Trip generation canceled', 'info');
  };

  const handleFormSubmit = (formData) => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
    }
    const controller = new AbortController();
    streamAbortRef.current = controller;

    setLastSubmittedForm(formData);
    setDefaultTravelers(companionsToTravelers(formData.companions));
    setIsLoading(true);
    setAgentLogs([]);
    setBaselinePlan(null);
    setEditedPlan(null);
    setErrorMsg(null);
    setWeatherData(null);
    setActiveDay(1);
    setFocusedStop(null);
    setOriginalDayOrders({});
    setDayOptimizationInfo({});
    if (formData.currency) {
      setCurrency(formData.currency);
    }

    generatePlanStream(
      formData,
      (logEntry) => {
        setAgentLogs((prev) => [...prev, logEntry]);
      },
      (finalResult) => {
        streamAbortRef.current = null;
        initializePlanSession(finalResult, true);
        setIsLoading(false);
      },
      (errMessage) => {
        streamAbortRef.current = null;
        setErrorMsg(errMessage);
        setIsLoading(false);
      },
      controller.signal
    );
  };

  const handleRefinePlan = async (instruction) => {
    if (!displayPlan || !instruction || isRefining) return;
    setIsRefining(true);
    try {
      const updated = await refinePlan(displayPlan, instruction);
      const updatedCurr = (updated.budget_breakdown?.currency || whatIfParams.currency || 'INR').toUpperCase();
      const updatedBudget = Math.round(
        Number(
          updated.budget_breakdown?.target_budget ||
            parseCurrencyNumeric(updated.budget_breakdown?.total_estimated) ||
            whatIfParams.budget
        )
      );
      const updatedDur = updated.duration_days || updated.itinerary?.length || whatIfParams.durationDays;
      const firstLen = updated.itinerary?.[0]?.activities?.length || 3;
      const updatedPace = firstLen <= 2 ? 'relaxed' : firstLen >= 4 ? 'packed' : 'balanced';

      setBaselinePlan(updated);
      setEditedPlan(updated);
      setCurrency(updatedCurr);
      setWhatIfParams({
        budget: updatedBudget,
        currency: updatedCurr,
        durationDays: updatedDur,
        pace: updatedPace
      });
      setOriginalDayOrders({});
      setDayOptimizationInfo({});
      saveTripToStorage(updated);
      showToast('Updated itinerary with AI tweak');
    } catch {
      showToast('Could not reach planner server to apply tweak', 'info');
    } finally {
      setIsRefining(false);
    }
  };

  const handleCopySummary = async () => {
    if (!displayPlan) return;
    const stayLines = (displayPlan.accommodations || [])
      .slice(0, 2)
      .map((h) => `- ${h.name} (${h.price_per_night})`)
      .join('\n');
    const dayLines = (displayPlan.itinerary || [])
      .map((d) => {
        const stops = (d.activities || []).map((a) => a.venue_name || a.title).join(' -> ');
        return `Day ${d.day_number}: ${stops}`;
      })
      .join('\n');
    const summaryText = [
      `${displayPlan.destination} (${displayPlan.duration_days} Days • Est. ${displayPlan.budget_breakdown?.total_estimated || ''})`,
      '',
      dayLines,
      stayLines ? `\nRecommended Stays:\n${stayLines}` : ''
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(summaryText);
      showToast('Copied trip summary for sharing!');
    } catch {
      showToast('Clipboard copy unavailable in this browser', 'info');
    }
  };

  const runSimulationUpdate = (nextParams, resetRouteSnapshots = false) => {
    if (!baselinePlan) return;
    setWhatIfParams(nextParams);
    if (nextParams.durationDays && activeDay > nextParams.durationDays) {
      setActiveDay(nextParams.durationDays);
    }
    if (resetRouteSnapshots) {
      setOriginalDayOrders({});
      setDayOptimizationInfo({});
    }
  };

  const handleHeaderCurrencyChange = (nextCurrency) => {
    const code = (nextCurrency || 'INR').toUpperCase();
    setCurrency(code);

    if (baselinePlan) {
      const converted = convertCurrencyNumeric(whatIfParams.budget, whatIfParams.currency, code);
      const baseConverted = convertCurrencyNumeric(baselineBudgetAmount, baselineCurrency, code);
      const cfg = getBudgetSliderConfig(code, converted, baseConverted);
      const snapped = Math.max(cfg.min, Math.round(converted / cfg.step) * cfg.step);
      runSimulationUpdate({
        ...whatIfParams,
        currency: code,
        budget: snapped
      });
    }
  };

  const handleWhatIfReset = () => {
    if (!baselinePlan) return;
    initializePlanSession(baselinePlan, false);
    showToast('Plan reset to generated baseline', 'info');
  };

  const handleViewOnMap = (dayNumber, stopIndex) => {
    setActiveDay(dayNumber);
    setFocusedStop({ dayNumber, stopIndex, nonce: Date.now() });
    const mapEl = document.getElementById('map-section');
    if (mapEl) {
      mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleToggleLock = (dayNumber, activityIndex) => {
    if (!displayPlan) return;
    const updatedPlan = JSON.parse(JSON.stringify(displayPlan));
    const dayObj = updatedPlan.itinerary.find((d) => d.day_number === dayNumber);
    if (!dayObj || !dayObj.activities[activityIndex]) return;

    const targetAct = dayObj.activities[activityIndex];
    const nextLocked = !Boolean(targetAct.locked);
    targetAct.locked = nextLocked;

    // Keep original order snapshot lock status in sync if route was optimized
    if (originalDayOrders[dayNumber]) {
      const targetKey = (targetAct.venue_name || targetAct.title || '').trim().toLowerCase();
      setOriginalDayOrders((prev) => ({
        ...prev,
        [dayNumber]: prev[dayNumber].map((item) =>
          (item.venue_name || item.title || '').trim().toLowerCase() === targetKey
            ? { ...item, locked: nextLocked }
            : item
        )
      }));
    }

    setEditedPlan(updatedPlan);
    saveTripToStorage(updatedPlan);
    showToast(nextLocked ? 'Stop locked against swaps & edits' : 'Stop unlocked', 'info');
  };

  const handleOptimizeDayRoute = (dayNumber) => {
    if (!displayPlan) return;
    const updatedPlan = JSON.parse(JSON.stringify(displayPlan));
    const dayObj = updatedPlan.itinerary.find((d) => d.day_number === dayNumber);
    if (!dayObj || !dayObj.activities || dayObj.activities.length < 2) return;

    const cityBase = resolveCityBaseCoords(displayPlan);
    const snapshotBefore = originalDayOrders[dayNumber] || JSON.parse(JSON.stringify(dayObj.activities));
    const result = optimizeStopsNearestNeighbor(dayObj.activities, cityBase);

    setDayOptimizationInfo((prev) => ({
      ...prev,
      [dayNumber]: {
        originalKm: result.originalKm,
        optimizedKm: result.optimizedKm,
        distanceSavedKm: result.distanceSavedKm
      }
    }));

    if (result.changed) {
      const prevEditedSnapshot = editedPlan;
      const prevOrigSnapshot = originalDayOrders;
      const prevOptInfoSnapshot = dayOptimizationInfo;
      if (!originalDayOrders[dayNumber]) {
        setOriginalDayOrders((prev) => ({
          ...prev,
          [dayNumber]: snapshotBefore
        }));
      }
      dayObj.activities = result.optimizedActivities;
      setEditedPlan(updatedPlan);
      saveTripToStorage(updatedPlan);
      const savedMsg = result.distanceSavedKm > 0.05 ? ` — saved ${result.distanceSavedKm.toFixed(1)} km` : '';
      showToast(`Route optimized${savedMsg}`, 'success', 'Undo', () => {
        setEditedPlan(prevEditedSnapshot);
        setOriginalDayOrders(prevOrigSnapshot);
        setDayOptimizationInfo(prevOptInfoSnapshot);
        if (prevEditedSnapshot) saveTripToStorage(prevEditedSnapshot);
        showToast('Restored previous stop order', 'info');
      });
    } else {
      showToast(`Day ${dayNumber} route is already shortest (${result.originalKm.toFixed(1)} km)`, 'info');
    }
  };

  const handleResetDayRoute = (dayNumber) => {
    if (!displayPlan || !originalDayOrders[dayNumber]) return;
    const updatedPlan = JSON.parse(JSON.stringify(displayPlan));
    const dayObj = updatedPlan.itinerary.find((d) => d.day_number === dayNumber);
    if (!dayObj) return;

    const lockMap = {};
    dayObj.activities.forEach((act) => {
      const k = (act.venue_name || act.title || '').trim().toLowerCase();
      if (k) lockMap[k] = Boolean(act.locked);
    });

    dayObj.activities = originalDayOrders[dayNumber].map((act) => {
      const k = (act.venue_name || act.title || '').trim().toLowerCase();
      return {
        ...act,
        locked: k && lockMap[k] !== undefined ? lockMap[k] : Boolean(act.locked)
      };
    });

    setOriginalDayOrders((prev) => {
      const copy = { ...prev };
      delete copy[dayNumber];
      return copy;
    });
    setDayOptimizationInfo((prev) => {
      const copy = { ...prev };
      delete copy[dayNumber];
      return copy;
    });

    setEditedPlan(updatedPlan);
    saveTripToStorage(updatedPlan);
    showToast(`Restored original Day ${dayNumber} stop order`, 'info');
  };

  const handleSwapActivity = (dayNumber, activityIndex) => {
    if (!displayPlan) return;
    const targetDayCheck = displayPlan.itinerary.find((d) => d.day_number === dayNumber);
    const currentAct = targetDayCheck?.activities?.[activityIndex];
    if (!currentAct || currentAct.locked) return;

    const curatedPool = getCuratedLandmarks(displayPlan.destination);
    const extraPois = Array.isArray(baselinePlan?.extra_landmarks) ? baselinePlan.extra_landmarks : [];
    const pool =
      curatedPool.length > 0
        ? curatedPool
        : [
            ...extraPois,
            ...buildTemplateReservePool(displayPlan.destination, resolveCityBaseCoords(displayPlan))
          ];

    const usedVenues = new Set(
      displayPlan.itinerary.flatMap((d) =>
        d.activities.map((a) => (a.venue_name || a.title || '').trim().toLowerCase())
      )
    );
    const unusedAlts = pool.filter(
      (alt) => !usedVenues.has((alt.venue_name || alt.title || '').trim().toLowerCase())
    );
    if (unusedAlts.length === 0) {
      showToast('All unique places for this destination are already scheduled', 'info');
      return;
    }

    const chosenAlt = unusedAlts[Math.floor(Math.random() * unusedAlts.length)];
    const prevEditedSnapshot = editedPlan;
    const prevOrigSnapshot = originalDayOrders;
    const prevOptInfoSnapshot = dayOptimizationInfo;
    const updatedPlan = JSON.parse(JSON.stringify(displayPlan));
    const dayObj = updatedPlan.itinerary.find((d) => d.day_number === dayNumber);
    if (dayObj && dayObj.activities[activityIndex]) {
      const origSlot = dayObj.activities[activityIndex].time_slot;
      const origCost = dayObj.activities[activityIndex].estimated_cost;
      dayObj.activities[activityIndex] = {
        ...chosenAlt,
        time_slot: origSlot,
        estimated_cost: origCost,
        locked: false
      };

      if (originalDayOrders[dayNumber]) {
        setOriginalDayOrders((prev) => {
          const copy = { ...prev };
          delete copy[dayNumber];
          return copy;
        });
      }
      setDayOptimizationInfo((prev) => {
        const copy = { ...prev };
        delete copy[dayNumber];
        return copy;
      });

      setEditedPlan(updatedPlan);
      saveTripToStorage(updatedPlan);
      showToast(`Swapped to ${chosenAlt.venue_name || chosenAlt.title}`, 'success', 'Undo', () => {
        setEditedPlan(prevEditedSnapshot);
        setOriginalDayOrders(prevOrigSnapshot);
        setDayOptimizationInfo(prevOptInfoSnapshot);
        if (prevEditedSnapshot) saveTripToStorage(prevEditedSnapshot);
        showToast('Restored previous activity', 'info');
      });
    }
  };

  const handleReset = () => {
    setBaselinePlan(null);
    setEditedPlan(null);
    setHeroImageUrl(null);
    setWeatherData(null);
    setAgentLogs([]);
    setErrorMsg(null);
    setActiveDay(1);
    setFocusedStop(null);
    setOriginalDayOrders({});
    setDayOptimizationInfo({});
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-900 text-slate-100 flex flex-col selection:bg-sky-500 selection:text-white print:bg-white print:text-slate-900">
      <Header
        onReset={handleReset}
        hasPlan={!!displayPlan}
        onOpenDrawer={() => setIsDrawerOpen(true)}
        currentCurrency={currency}
        onCurrencyChange={handleHeaderCurrencyChange}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />

      <SavedTripsDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onLoadTrip={(trip) => {
          initializePlanSession(trip, false);
        }}
      />

      {/* Collapsible Multi-Agent Orchestration Log Drawer */}
      <AgentTelemetryDrawer
        isOpen={isTelemetryOpen}
        onClose={() => setIsTelemetryOpen(false)}
        logs={agentLogs.length > 0 ? agentLogs : displayPlan?.agent_logs || []}
        tripId={displayPlan?.trip_id}
        destination={displayPlan?.destination}
      />

      <main className="grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 print:p-0 print:max-w-none">
        {!displayPlan ? (
          <div className="max-w-4xl mx-auto">
            {!isLoading && (
              <PresetBar presets={presets} onSelect={handlePresetSelect} />
            )}

            <TravelForm
              onSubmit={handleFormSubmit}
              initialValues={selectedPreset}
              isLoading={isLoading}
              onCurrencyChange={setCurrency}
              externalCurrency={currency}
            />

            {isLoading && <AgentProgress logs={agentLogs} onCancel={handleCancelGeneration} />}

            {errorMsg && (
              <div className="mt-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-200 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span><strong>Notice:</strong> {errorMsg}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {lastSubmittedForm && (
                    <button
                      type="button"
                      onClick={() => handleFormSubmit(lastSubmittedForm)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white px-3 py-1.5 rounded-lg transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Try Again
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="text-xs bg-rose-500/20 hover:bg-rose-500/30 px-2.5 py-1.5 rounded-lg text-rose-200 transition"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div>
            {/* Trip Header Banner (Glassmorphism + Optional Destination Hero Thumbnail with Safe Fallback) */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="hero-keep-dark bg-gradient-to-br from-slate-900/95 via-indigo-950/60 to-slate-900/95 backdrop-blur-xl border border-white/10 rounded-2xl p-6 sm:p-8 mb-5 shadow-2xl relative overflow-hidden print:bg-white print:border-slate-300 print:text-slate-900 print:shadow-none print:p-4"
            >
              {heroImageUrl && (
                <img
                  src={heroImageUrl}
                  alt=""
                  aria-hidden="true"
                  onError={() => setHeroImageUrl(null)}
                  className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none select-none print:hidden"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/80 to-indigo-950/85 pointer-events-none print:hidden" />
              <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none print:hidden" />

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-sky-300 print:text-sky-700 uppercase tracking-widest mb-2">
                    <Sparkles className="w-4 h-4" /> Multi-Agent Verified Itinerary
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-extrabold text-white print:text-slate-900 tracking-tight">
                    {displayPlan.destination}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2.5 mt-3 text-xs text-slate-200 print:text-slate-700">
                    <span className="flex items-center gap-1.5 bg-slate-800/85 print:bg-slate-100 px-3 py-1 rounded-lg border border-white/10 print:border-slate-300 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-sky-400 print:text-sky-600" /> {displayPlan.duration_days} Days
                    </span>
                    <span className="flex items-center gap-1.5 bg-slate-800/85 print:bg-slate-100 px-3 py-1 rounded-lg border border-white/10 print:border-slate-300 font-medium">
                      <Coins className="w-3.5 h-3.5 text-emerald-400 print:text-emerald-600" /> {currency}
                    </span>
                    <span className="flex items-center gap-1.5 bg-slate-800/85 print:bg-slate-100 px-3 py-1 rounded-lg border border-white/10 print:border-slate-300">
                      <Compass className="w-3.5 h-3.5 text-indigo-400 print:text-indigo-600" />
                      {displayPlan.is_cataloged_destination === false ? displayPlan.best_time_to_visit : `Best: ${displayPlan.best_time_to_visit}`}
                    </span>

                    {displayPlan.is_cataloged_destination === false && (
                      <span className="inline-flex items-center gap-1 bg-slate-800/75 print:bg-slate-100 px-2.5 py-1 rounded-lg border border-white/10 text-slate-300 print:text-slate-600 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-slate-300" />
                        {displayPlan.geo_source === 'unresolved' || displayPlan.geo_source === 'global_city_fallback'
                          ? 'Offline template'
                          : 'Auto-grounded places'}
                      </span>
                    )}

                    {/* Collapsible Telemetry Drawer Trigger */}
                    <button
                      type="button"
                      onClick={() => setIsTelemetryOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border border-sky-400/35 font-bold transition print:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                      title="Inspect multi-agent collaboration trace & logs"
                    >
                      <Bot className="w-3.5 h-3.5" /> Agent Telemetry (5/5 Active)
                    </button>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2.5 flex-wrap print:hidden">
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    title="Copy a quick trip overview to paste into WhatsApp or notes"
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 text-xs font-semibold border border-white/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <Share2 className="w-4 h-4 text-emerald-400" /> Copy Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadMarkdown(displayPlan)}
                    title="Download formatted trip itinerary as Markdown (.md)"
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-md shadow-sky-600/30 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <Download className="w-4 h-4" /> Export Markdown
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    title="Open clean print / PDF export view"
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 text-xs font-semibold border border-white/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <Printer className="w-4 h-4" /> Print / PDF
                  </button>
                </div>
              </div>

              <div className="relative z-10 mt-6 pt-5 border-t border-white/10 print:border-slate-300">
                <h4 className="text-xs font-semibold text-slate-300 print:text-slate-600 uppercase tracking-wider mb-1">Destination Overview</h4>
                <p className="text-slate-100 print:text-slate-800 text-sm leading-relaxed">{displayPlan.overview}</p>
              </div>
            </motion.div>

            {/* Sticky Quick-Jump Section Bar & Floating Back-to-Top */}
            <QuickJumpBar />

            {/* Real-Time Client-Side What-If Budget, Duration & Pace Simulator */}
            <WhatIfBar
              budget={whatIfParams.budget}
              baselineBudget={
                whatIfParams.currency === baselineCurrency
                  ? baselineBudgetAmount
                  : Math.round(convertCurrencyNumeric(baselineBudgetAmount, baselineCurrency, whatIfParams.currency))
              }
              currency={whatIfParams.currency}
              durationDays={whatIfParams.durationDays}
              baselineDuration={baselineDuration}
              pace={whatIfParams.pace}
              isModified={isWhatIfModified}
              simMeta={simMeta}
              onBudgetChange={(nextBudget) =>
                runSimulationUpdate({ ...whatIfParams, budget: nextBudget })
              }
              onDurationChange={(nextDuration) =>
                runSimulationUpdate({ ...whatIfParams, durationDays: nextDuration }, true)
              }
              onPaceChange={(nextPace) =>
                runSimulationUpdate({ ...whatIfParams, pace: nextPace }, true)
              }
              onReset={handleWhatIfReset}
            />

            {/* Deterministic Guardrail & Execution Audit Banner */}
            <VerifiedPlanAudit plan={displayPlan} />

            {/* Interactive Leaflet Map View with Haversine Route & Google Maps Links */}
            <MapView
              plan={displayPlan}
              activeDay={activeDay}
              onSelectDay={setActiveDay}
              focusedStop={focusedStop}
              onOptimizeDayRoute={handleOptimizeDayRoute}
              onResetDayRoute={handleResetDayRoute}
              dayOptimizationInfo={dayOptimizationInfo[activeDay]}
              canResetOrder={Boolean(originalDayOrders[activeDay])}
              weatherData={weatherData}
            />

            {/* Multi-Day Master Timetable (All days print sequentially) */}
            <ItineraryView
              itinerary={displayPlan.itinerary}
              currency={currency}
              activeDay={activeDay}
              onDayChange={setActiveDay}
              onSwapActivity={handleSwapActivity}
              onToggleLock={handleToggleLock}
              onViewOnMap={handleViewOnMap}
              onRefinePlan={handleRefinePlan}
              isRefining={isRefining}
              centerCoords={displayPlan.center_coords}
              onNotify={showToast}
              destination={displayPlan.destination}
              weatherData={weatherData}
              weatherLoading={weatherLoading}
            />

            {/* Budget & Hotel Section */}
            <BudgetCard
              budget={displayPlan.budget_breakdown}
              accommodations={displayPlan.accommodations}
              currency={currency}
              destination={displayPlan.destination}
              defaultTravelers={defaultTravelers}
            />

            {/* Dining Highlights */}
            <DiningSection dining={displayPlan.dining} destination={displayPlan.destination} />

            {/* Packing List, Visa Guidance & Embassy Essentials */}
            <PackingChecklist
              packingList={displayPlan.packing_checklist}
              travelTips={displayPlan.travel_tips}
              onNotify={showToast}
            />
          </div>
        )}
      </main>

      <ToastNotification toast={toast} onDismiss={() => setToast(null)} />

      <footer className="border-t border-slate-800 py-6 bg-slate-950/80 text-center text-xs text-slate-400 print:hidden">
        <p>AI Travel Planner • Multi-Agent Autonomous System • Powered by FastAPI &amp; React</p>
      </footer>
    </div>
  );
}
